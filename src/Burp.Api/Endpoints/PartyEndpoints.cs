using Burp.Api.Data;
using Burp.Api.Hubs;
using Burp.Api.Models;
using Burp.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Burp.Api.Endpoints;

public static class PartyEndpoints
{
    public static void MapPartyEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api");

        // ---------- petrecere ----------

        api.MapPost("/parties", async (CreatePartyRequest req, BurpDbContext db, CancellationToken ct) =>
        {
            var name = req.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
                return Results.BadRequest(new { error = "Petrecerea are nevoie de un nume." });

            var party = new Party
            {
                Name = name,
                Code = await GenerateUniqueCodeAsync(db, ct),
                GuaranteedPicks = Math.Clamp(req.GuaranteedPicks ?? 3, 1, 20),
                EliminationGramsPerHour = ClampElimination(req.EliminationGramsPerHour),
            };
            party.Drinks.AddRange(DrinkCatalog.Defaults(party.Id));

            db.Parties.Add(party);
            await db.SaveChangesAsync(ct);
            return Results.Ok(await LoadPartyDtoAsync(db, party.Id, ct));
        });

        api.MapGet("/parties/{code}", async (string code, BurpDbContext db, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            return party is null
                ? Results.NotFound(new { error = "Nu există nicio petrecere cu codul ăsta." })
                : Results.Ok(await LoadPartyDtoAsync(db, party.Id, ct));
        });

        api.MapPatch("/parties/{code}", async (
            string code, CreatePartyRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct, tracked: true);
            if (party is null) return Results.NotFound();

            if (!string.IsNullOrWhiteSpace(req.Name)) party.Name = req.Name.Trim();
            if (req.GuaranteedPicks is int picks) party.GuaranteedPicks = Math.Clamp(picks, 1, 20);
            if (req.EliminationGramsPerHour is not null)
                party.EliminationGramsPerHour = ClampElimination(req.EliminationGramsPerHour);

            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);
            return Results.Ok(await LoadPartyDtoAsync(db, party.Id, ct));
        });

        api.MapPost("/parties/{code}/join", async (
            string code, JoinPartyRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound(new { error = "Cod invalid." });

            var name = req.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
                return Results.BadRequest(new { error = "Zi-ne cum te cheamă." });
            if (name.Length > 40) name = name[..40];

            // Join-ul e idempotent după nume: dacă intri de pe alt telefon sau dai refresh
            // după ce ți s-a șters localStorage, nimerești tot pe participantul tău.
            var existing = await db.Participants
                .FirstOrDefaultAsync(p => p.PartyId == party.Id && p.Name == name, ct);
            if (existing is not null)
                return Results.Ok(new ParticipantDto(existing.Id, existing.Name, existing.JoinedAt,
                    await db.BallotEntries.AnyAsync(b => b.ParticipantId == existing.Id, ct)));

            var participant = new Participant { PartyId = party.Id, Name = name };
            db.Participants.Add(participant);
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);

            return Results.Ok(new ParticipantDto(participant.Id, participant.Name, participant.JoinedAt, false));
        });

        // ---------- catalogul de băuturi ----------

        api.MapGet("/parties/{code}/drinks", async (string code, BurpDbContext db, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();
            return Results.Ok(await LoadDrinksAsync(db, party.Id, ct));
        });

        api.MapPost("/parties/{code}/drinks", async (
            string code, CreateDrinkRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var name = req.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
                return Results.BadRequest(new { error = "Băutura are nevoie de un nume." });

            if (await db.Drinks.AnyAsync(d => d.PartyId == party.Id && d.Name == name, ct))
                return Results.Conflict(new { error = $"„{name}” e deja în listă." });

            var drink = new Drink
            {
                PartyId = party.Id,
                Name = name,
                Category = req.Category,
                AbvPercent = Math.Clamp(req.AbvPercent, 0, 100),
                DefaultServingMl = Math.Clamp(
                    req.DefaultServingMl ?? DrinkCatalog.DefaultServingFor(req.Category), 1, 5000),
            };
            db.Drinks.Add(drink);
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.DrinksChanged);

            return Results.Ok(ToDto(drink));
        });

        api.MapPut("/parties/{code}/drinks/{drinkId:guid}", async (
            string code, Guid drinkId, UpdateDrinkRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var drink = await db.Drinks.FirstOrDefaultAsync(d => d.Id == drinkId && d.PartyId == party.Id, ct);
            if (drink is null) return Results.NotFound();

            var name = req.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
                return Results.BadRequest(new { error = "Băutura are nevoie de un nume." });

            drink.Name = name;
            drink.Category = req.Category;
            drink.AbvPercent = Math.Clamp(req.AbvPercent, 0, 100);
            drink.DefaultServingMl = Math.Clamp(req.DefaultServingMl, 1, 5000);

            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.DrinksChanged);
            return Results.Ok(ToDto(drink));
        });

        api.MapDelete("/parties/{code}/drinks/{drinkId:guid}", async (
            string code, Guid drinkId, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var drink = await db.Drinks.FirstOrDefaultAsync(d => d.Id == drinkId && d.PartyId == party.Id, ct);
            if (drink is null) return Results.NotFound();

            db.Drinks.Remove(drink);
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.DrinksChanged);
            await hub.BroadcastAsync(party.Code, BurpEvents.BallotsChanged);
            await hub.BroadcastAsync(party.Code, BurpEvents.LogsChanged);
            return Results.NoContent();
        });

        // ---------- topuri / vot ----------

        api.MapGet("/parties/{code}/ballot/{participantId:guid}", async (
            string code, Guid participantId, BurpDbContext db, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var ids = await db.BallotEntries.AsNoTracking()
                .Where(e => e.ParticipantId == participantId)
                .OrderBy(e => e.Rank)
                .Select(e => e.DrinkId)
                .ToListAsync(ct);

            return Results.Ok(new SubmitBallotRequest(ids));
        });

        api.MapPut("/parties/{code}/ballot/{participantId:guid}", async (
            string code, Guid participantId, SubmitBallotRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var participant = await db.Participants
                .FirstOrDefaultAsync(p => p.Id == participantId && p.PartyId == party.Id, ct);
            if (participant is null) return Results.NotFound(new { error = "Participant necunoscut." });

            var validIds = await db.Drinks.Where(d => d.PartyId == party.Id).Select(d => d.Id).ToListAsync(ct);
            var ordered = (req.DrinkIds ?? [])
                .Where(validIds.Contains)
                .Distinct()
                .ToList();

            var old = await db.BallotEntries.Where(e => e.ParticipantId == participantId).ToListAsync(ct);
            db.BallotEntries.RemoveRange(old);
            // Rescriem topul din zero: e mai simplu decât un diff și listele sunt mici.
            await db.SaveChangesAsync(ct);

            db.BallotEntries.AddRange(ordered.Select((id, i) => new BallotEntry
            {
                ParticipantId = participantId,
                DrinkId = id,
                Rank = i + 1,
            }));
            await db.SaveChangesAsync(ct);

            await hub.BroadcastAsync(party.Code, BurpEvents.BallotsChanged);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);
            return Results.Ok(new SubmitBallotRequest(ordered));
        });

        api.MapGet("/parties/{code}/ranking", async (
            string code, BurpDbContext db, RankingService ranking, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();
            return Results.Ok(await ranking.GetRankingAsync(party.Id, ct));
        });

        // ---------- consumații ----------

        api.MapGet("/parties/{code}/logs", async (
            string code, BurpDbContext db, [FromQuery] int? limit, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var logs = await db.DrinkLogs.AsNoTracking()
                .Where(l => l.Participant!.PartyId == party.Id)
                .OrderByDescending(l => l.LoggedAt)
                .Take(Math.Clamp(limit ?? 100, 1, 1000))
                .Select(l => new LogDto(
                    l.Id, l.ParticipantId, l.Participant!.Name,
                    l.DrinkId, l.Drink!.Name, l.Category,
                    l.Servings, l.ServingMl, l.AbvPercent,
                    l.Servings * (double)l.ServingMl * (l.AbvPercent / 100.0) * 0.789,
                    l.LoggedAt))
                .ToListAsync(ct);

            return Results.Ok(logs);
        });

        api.MapPost("/parties/{code}/logs", async (
            string code, LogDrinkRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var participant = await db.Participants
                .FirstOrDefaultAsync(p => p.Id == req.ParticipantId && p.PartyId == party.Id, ct);
            if (participant is null) return Results.NotFound(new { error = "Participant necunoscut." });

            var drink = await db.Drinks.FirstOrDefaultAsync(d => d.Id == req.DrinkId && d.PartyId == party.Id, ct);
            if (drink is null) return Results.NotFound(new { error = "Băutură necunoscută." });

            // Prima consumație a teambuilding-ului deschide singură prima seară — nimeni nu
            // trebuie să-și amintească să apese „începe seara” înainte să bea.
            var session = await EnsureOpenSessionAsync(db, party, ct);

            var log = new DrinkLog
            {
                ParticipantId = participant.Id,
                DrinkId = drink.Id,
                SessionId = session.Id,
                Servings = Math.Clamp(req.Servings ?? 1, 1, 50),
                // Snapshot: dacă cineva schimbă ABV-ul în catalog mâine, ce s-a băut azi rămâne corect.
                ServingMl = Math.Clamp(req.ServingMl ?? drink.DefaultServingMl, 1, 5000),
                AbvPercent = drink.AbvPercent,
                Category = drink.Category,
            };
            db.DrinkLogs.Add(log);
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.LogsChanged);

            return Results.Ok(new LogDto(
                log.Id, participant.Id, participant.Name, drink.Id, drink.Name, log.Category,
                log.Servings, log.ServingMl, log.AbvPercent, log.AlcoholGrams, log.LoggedAt));
        });

        api.MapDelete("/parties/{code}/logs/{logId:guid}", async (
            string code, Guid logId, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var log = await db.DrinkLogs
                .FirstOrDefaultAsync(l => l.Id == logId && l.Participant!.PartyId == party.Id, ct);
            if (log is null) return Results.NotFound();

            db.DrinkLogs.Remove(log);
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.LogsChanged);
            return Results.NoContent();
        });

        api.MapGet("/parties/{code}/leaderboard", async (
            string code, BurpDbContext db, RankingService ranking,
            [FromQuery] Guid? sessionId, [FromQuery] bool? allTime, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();
            return Results.Ok(await ranking.GetLeaderboardAsync(party.Id, sessionId, allTime ?? false, ct));
        });

        // Profilul e public în interiorul petrecerii: oricine are codul îl vede pe al oricui.
        api.MapGet("/parties/{code}/participants/{participantId:guid}/profile", async (
            string code, Guid participantId, BurpDbContext db, RankingService ranking,
            [FromQuery] Guid? sessionId, [FromQuery] bool? allTime, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var profile = await ranking.GetProfileAsync(
                party.Id, participantId, sessionId, allTime ?? false, ct);
            return profile is null
                ? Results.NotFound(new { error = "Participantul nu e în petrecerea asta." })
                : Results.Ok(profile);
        });

        api.MapGet("/parties/{code}/retrospective", async (
            string code, BurpDbContext db, RankingService ranking, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();
            return Results.Ok(await ranking.GetRetrospectiveAsync(party.Id, ct));
        });

        // ---------- seri ----------

        api.MapPost("/parties/{code}/sessions", async (
            string code, StartSessionRequest? req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct, tracked: true);
            if (party is null) return Results.NotFound();

            // O petrecere are cel mult o seară deschisă: pornirea uneia noi o închide pe cea veche.
            var now = DateTimeOffset.UtcNow;
            var open = await db.Sessions
                .Where(s => s.PartyId == party.Id && s.EndedAt == null)
                .ToListAsync(ct);
            foreach (var s in open) s.EndedAt = now;

            var count = await db.Sessions.CountAsync(s => s.PartyId == party.Id, ct);
            var session = new Session
            {
                PartyId = party.Id,
                Name = string.IsNullOrWhiteSpace(req?.Name) ? $"Seara {count + 1}" : req.Name.Trim(),
                StartedAt = now,
            };
            db.Sessions.Add(session);

            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);
            await hub.BroadcastAsync(party.Code, BurpEvents.LogsChanged);
            return Results.Ok(ToDto(session, 0));
        });

        api.MapPost("/parties/{code}/sessions/{sessionId:guid}/close", async (
            string code, Guid sessionId, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var session = await db.Sessions
                .FirstOrDefaultAsync(s => s.Id == sessionId && s.PartyId == party.Id, ct);
            if (session is null) return Results.NotFound(new { error = "Seara nu există." });

            // Închiderea îngheață rezultatul: de aici încolo seara se evaluează la ora asta.
            session.EndedAt ??= DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);
            await hub.BroadcastAsync(party.Code, BurpEvents.LogsChanged);

            var logCount = await db.DrinkLogs.CountAsync(l => l.SessionId == session.Id, ct);
            return Results.Ok(ToDto(session, logCount));
        });

        api.MapPatch("/parties/{code}/sessions/{sessionId:guid}", async (
            string code, Guid sessionId, RenameSessionRequest req, BurpDbContext db,
            IHubContext<BurpHub> hub, CancellationToken ct) =>
        {
            var party = await FindPartyAsync(db, code, ct);
            if (party is null) return Results.NotFound();

            var session = await db.Sessions
                .FirstOrDefaultAsync(s => s.Id == sessionId && s.PartyId == party.Id, ct);
            if (session is null) return Results.NotFound();

            if (!string.IsNullOrWhiteSpace(req.Name)) session.Name = req.Name.Trim()[..Math.Min(60, req.Name.Trim().Length)];
            await db.SaveChangesAsync(ct);
            await hub.BroadcastAsync(party.Code, BurpEvents.PartyChanged);

            var logCount = await db.DrinkLogs.CountAsync(l => l.SessionId == session.Id, ct);
            return Results.Ok(ToDto(session, logCount));
        });
    }

    /// <summary>Seara deschisă a petrecerii; o creează dacă nu există niciuna.</summary>
    private static async Task<Session> EnsureOpenSessionAsync(
        BurpDbContext db, Party party, CancellationToken ct)
    {
        var open = await db.Sessions
            .FirstOrDefaultAsync(s => s.PartyId == party.Id && s.EndedAt == null, ct);
        if (open is not null) return open;

        var count = await db.Sessions.CountAsync(s => s.PartyId == party.Id, ct);
        var session = new Session { PartyId = party.Id, Name = $"Seara {count + 1}" };
        db.Sessions.Add(session);
        return session;
    }

    private static SessionDto ToDto(Session s, int logCount) =>
        new(s.Id, s.Name, s.StartedAt, s.EndedAt, s.EndedAt is null, logCount);

    // ---------- helperi ----------

    /// <summary>Între 3 și 15 g/h — dincolo de asta nu mai e ficat, e literatură.</summary>
    private static double ClampElimination(double? value) =>
        value is null or <= 0
            ? AlcoholModel.DefaultEliminationGramsPerHour
            : Math.Clamp(value.Value, 3.0, 15.0);

    private static Task<Party?> FindPartyAsync(
        BurpDbContext db, string code, CancellationToken ct, bool tracked = false)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var q = tracked ? db.Parties : db.Parties.AsNoTracking();
        return q.FirstOrDefaultAsync(p => p.Code == normalized, ct);
    }

    private static async Task<PartyDto> LoadPartyDtoAsync(BurpDbContext db, Guid partyId, CancellationToken ct)
    {
        var party = await db.Parties.AsNoTracking().FirstAsync(p => p.Id == partyId, ct);

        var participants = await db.Participants.AsNoTracking()
            .Where(p => p.PartyId == partyId)
            .OrderBy(p => p.JoinedAt)
            .Select(p => new ParticipantDto(p.Id, p.Name, p.JoinedAt, p.Ballot.Any()))
            .ToListAsync(ct);

        var sessions = await db.Sessions.AsNoTracking()
            .Where(s => s.PartyId == partyId)
            .OrderByDescending(s => s.StartedAt)
            .Select(s => new SessionDto(
                s.Id, s.Name, s.StartedAt, s.EndedAt, s.EndedAt == null,
                s.Logs.Count))
            .ToListAsync(ct);

        return new PartyDto(
            party.Id, party.Code, party.Name, party.GuaranteedPicks,
            party.EliminationGramsPerHour, party.CreatedAt,
            participants, await LoadDrinksAsync(db, partyId, ct),
            sessions.FirstOrDefault(s => s.IsOpen), sessions);
    }

    private static Task<List<DrinkDto>> LoadDrinksAsync(BurpDbContext db, Guid partyId, CancellationToken ct) =>
        db.Drinks.AsNoTracking()
            .Where(d => d.PartyId == partyId)
            .OrderBy(d => d.Category).ThenBy(d => d.Name)
            .Select(d => new DrinkDto(d.Id, d.Name, d.Category, d.AbvPercent, d.DefaultServingMl))
            .ToListAsync(ct);

    private static DrinkDto ToDto(Drink d) =>
        new(d.Id, d.Name, d.Category, d.AbvPercent, d.DefaultServingMl);

    // Fără I/O/0/1 ca să nu existe confuzii când cineva dictează codul cu gura.
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static async Task<string> GenerateUniqueCodeAsync(BurpDbContext db, CancellationToken ct)
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var code = string.Concat(Enumerable.Range(0, 5)
                .Select(_ => CodeAlphabet[Random.Shared.Next(CodeAlphabet.Length)]));
            if (!await db.Parties.AnyAsync(p => p.Code == code, ct))
                return code;
        }
        // Practic imposibil la volumele astea, dar mai bine un cod lung decât o excepție.
        return Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
    }
}
