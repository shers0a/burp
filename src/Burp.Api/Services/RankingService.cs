using Burp.Api.Data;
using Burp.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Burp.Api.Services;

/// <summary>
/// Agregă topurile individuale într-un clasament al petrecerii, în două moduri:
///
///   Borda    – locul contează. Fiecare vot dă (M - loc + 1) puncte, unde M este cel mai
///              lung top depus din petrecere. Astfel locul 1 al oricui valorează la fel (M puncte),
///              indiferent dacă a votat 3 sau 10 băuturi. Când toți votează exact 3, iese 3/2/1.
///   Frecvență – contează doar de câți oameni a fost inclusă băutura, indiferent de poziție.
///
/// Ambele clasamente se calculează întotdeauna; UI-ul comută între ele.
/// </summary>
public class RankingService(BurpDbContext db)
{
    /// <summary>Un "standard drink" = 10 g alcool pur (convenția OMS / UE).</summary>
    public const double StandardUnitGrams = 10.0;

    public async Task<RankingDto> GetRankingAsync(Guid partyId, CancellationToken ct = default)
    {
        var party = await db.Parties.AsNoTracking().FirstAsync(p => p.Id == partyId, ct);
        var drinks = await db.Drinks.AsNoTracking().Where(d => d.PartyId == partyId).ToListAsync(ct);
        var participantIds = await db.Participants.AsNoTracking()
            .Where(p => p.PartyId == partyId).Select(p => p.Id).ToListAsync(ct);

        var entries = await db.BallotEntries.AsNoTracking()
            .Where(e => participantIds.Contains(e.ParticipantId))
            .ToListAsync(ct);

        var ballots = entries.GroupBy(e => e.ParticipantId).ToList();
        // M = cel mai lung top depus. Cu 0 topuri nu avem scală, dar nici puncte de dat.
        var maxBallotLength = ballots.Count == 0 ? 0 : ballots.Max(b => b.Count());

        var stats = drinks.ToDictionary(
            d => d.Id,
            _ => (Points: 0, Votes: 0, RankSum: 0));

        foreach (var entry in entries)
        {
            if (!stats.TryGetValue(entry.DrinkId, out var s)) continue; // băutură ștearsă între timp
            stats[entry.DrinkId] = (
                s.Points + Math.Max(0, maxBallotLength - entry.Rank + 1),
                s.Votes + 1,
                s.RankSum + entry.Rank);
        }

        // Două sortări independente. Fiecare are tie-break-ul celeilalte metrici, apoi numele.
        var byBorda = drinks
            .OrderByDescending(d => stats[d.Id].Points)
            .ThenByDescending(d => stats[d.Id].Votes)
            .ThenBy(d => d.Name, StringComparer.OrdinalIgnoreCase)
            .Select((d, i) => (d.Id, Position: i + 1))
            .ToDictionary(x => x.Id, x => x.Position);

        var byFrequency = drinks
            .OrderByDescending(d => stats[d.Id].Votes)
            .ThenByDescending(d => stats[d.Id].Points)
            .ThenBy(d => d.Name, StringComparer.OrdinalIgnoreCase)
            .Select((d, i) => (d.Id, Position: i + 1))
            .ToDictionary(x => x.Id, x => x.Position);

        var rows = drinks
            .Select(d =>
            {
                var s = stats[d.Id];
                // O băutură fără niciun vot nu se "garantează" chiar dacă e prima pe o listă goală.
                var eligible = s.Votes > 0;
                return new RankingRow(
                    d.Id, d.Name, d.Category, d.AbvPercent,
                    s.Points, s.Votes,
                    s.Votes == 0 ? null : Math.Round((double)s.RankSum / s.Votes, 2),
                    byBorda[d.Id], byFrequency[d.Id],
                    eligible && byBorda[d.Id] <= party.GuaranteedPicks,
                    eligible && byFrequency[d.Id] <= party.GuaranteedPicks);
            })
            .OrderBy(r => r.PositionByBorda)
            .ToList();

        return new RankingDto(
            party.GuaranteedPicks,
            ballots.Count,
            participantIds.Count,
            maxBallotLength,
            rows);
    }

    /// <summary>
    /// Clasamentul oamenilor, calculat pe o seară.
    ///
    /// Scopul contează mult mai mult decât pare: „cine e cel mai făcut” evaluat pe tot
    /// teambuilding-ul n-ar avea niciodată câștigător, pentru că dimineața s-au trezit toți
    /// și cifra ajunge la zero. De asta implicitul e seara în desfășurare, iar serile
    /// închise se evaluează la ora închiderii, nu acum.
    /// </summary>
    /// <param name="sessionId">O seară anume. null împreună cu allTime=false înseamnă seara curentă.</param>
    /// <param name="allTime">Peste toate serile, ignorând împărțirea.</param>
    public async Task<LeaderboardDto> GetLeaderboardAsync(
        Guid partyId, Guid? sessionId = null, bool allTime = false, CancellationToken ct = default)
    {
        var party = await db.Parties.AsNoTracking().FirstAsync(p => p.Id == partyId, ct);
        var sessions = await LoadSessionsAsync(partyId, ct);

        var session = allTime
            ? null
            : sessionId is Guid id
                ? sessions.FirstOrDefault(s => s.Id == id)
                : sessions.FirstOrDefault(s => s.IsOpen);

        var participants = await db.Participants.AsNoTracking()
            .Where(p => p.PartyId == partyId)
            .ToListAsync(ct);

        var logs = await LoadLogsAsync(partyId, session?.Id, allTime || session is null, ct);

        // O seară închisă se îngheață la ora închiderii; altfel toate cifrele „acum” ar fi 0.
        var asOf = session?.EndedAt ?? DateTimeOffset.UtcNow;
        var rows = BuildRows(participants, logs, asOf, party.EliminationGramsPerHour);

        return new LeaderboardDto(
            rows.OrderByDescending(r => r.Score)
                .ThenByDescending(r => r.AlcoholGrams)
                .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
                .ToList(),
            Math.Round(rows.Sum(r => r.AlcoholGrams), 1),
            rows.Sum(r => r.TotalDrinks),
            Math.Round(rows.Sum(r => r.CurrentAlcoholGrams), 1),
            party.EliminationGramsPerHour,
            asOf,
            session,
            sessions);
    }

    /// <summary>
    /// Calculează toate categoriile pentru fiecare participant și le strânge în scor.
    /// Aceeași funcție servește clasamentul live, profilul și fiecare seară din retrospectivă
    /// — dacă ar exista două implementări, cifrele ar putea diverge între ecrane.
    /// </summary>
    private static List<LeaderboardRow> BuildRows(
        List<Participant> participants,
        List<DrinkLog> logs,
        DateTimeOffset asOf,
        double eliminationGramsPerHour)
    {
        var byParticipant = logs.ToLookup(l => l.ParticipantId);

        var draft = participants.Select(p =>
        {
            var mine = byParticipant[p.Id].ToList();
            var grams = mine.Sum(l => l.AlcoholGrams);

            var body = AlcoholModel.Simulate(
                mine.Select(l => (l.LoggedAt, l.AlcoholGrams)).ToList(),
                asOf,
                eliminationGramsPerHour);

            // Ritmul se raportează la ora întreagă, chiar dacă seara e mai tânără: patru beri
            // în 40 de minute înseamnă „78 g/h”, nu „114 g/h”. A doua cifră e corectă
            // aritmetic, dar extrapolează un ritm dintr-o fereastră prea scurtă.
            var elapsedHours = mine.Count == 0
                ? 0
                : Math.Max(1.0, (asOf - mine.Min(l => l.LoggedAt)).TotalHours);

            var distinct = mine.Select(l => l.DrinkId).Distinct().Count();
            var stamina = ScoreModel.StaminaOf(grams, body.PeakGrams, body.BloodGrams + body.PendingGrams);

            var row = new LeaderboardRow(
                p.Id,
                p.Name,
                mine.Sum(l => l.Servings),
                mine.GroupBy(l => l.Category).ToDictionary(g => g.Key, g => g.Sum(l => l.Servings)),
                Math.Round(mine.Sum(l => l.TotalMl), 1),
                Math.Round(grams, 1),
                Math.Round(grams / StandardUnitGrams, 2),
                mine.Count == 0 ? null : mine.Max(l => l.LoggedAt),
                body.BloodGrams,
                body.PendingGrams,
                body.PeakGrams,
                body.PeakAt,
                body.ExposureGramHours,
                elapsedHours == 0 ? 0 : Math.Round(grams / elapsedHours, 1),
                body.MinutesToSober,
                distinct,
                stamina,
                [],   // indicii au nevoie de liderii tuturor, deci se completează după
                0);

            // Rândul poartă raportul întreg (ăla se afișează), scorul punctează doar partea
            // de deasupra lui 1 — altfel categoria n-ar despărți pe nimeni. Vezi ScoreModel.
            return (Row: row, Values: new CategoryValues(
                row.AlcoholGrams, row.CurrentAlcoholGrams, row.TotalDrinks,
                row.ExposureGramHours, ScoreModel.StaminaExcess(stamina), distinct));
        }).ToList();

        var maxima = ScoreModel.Maxima(draft.Select(d => d.Values));

        return draft.Select(d =>
        {
            var indices = ScoreModel.Indices(d.Values, maxima);
            return d.Row with { Indices = indices, Score = ScoreModel.Score(indices) };
        }).ToList();
    }

    private async Task<List<SessionDto>> LoadSessionsAsync(Guid partyId, CancellationToken ct)
    {
        var sessions = await db.Sessions.AsNoTracking()
            .Where(s => s.PartyId == partyId)
            .OrderByDescending(s => s.StartedAt)
            .ToListAsync(ct);

        var counts = await db.DrinkLogs.AsNoTracking()
            .Where(l => l.SessionId != null && sessions.Select(s => s.Id).Contains(l.SessionId.Value))
            .GroupBy(l => l.SessionId!.Value)
            .Select(g => new { SessionId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.SessionId, x => x.Count, ct);

        return sessions
            .Select(s => new SessionDto(
                s.Id, s.Name, s.StartedAt, s.EndedAt, s.EndedAt is null,
                counts.GetValueOrDefault(s.Id)))
            .ToList();
    }

    private Task<List<DrinkLog>> LoadLogsAsync(
        Guid partyId, Guid? sessionId, bool everything, CancellationToken ct)
    {
        var query = db.DrinkLogs.AsNoTracking()
            .Where(l => l.Participant!.PartyId == partyId);

        if (!everything && sessionId is Guid id)
            query = query.Where(l => l.SessionId == id);

        return query.ToListAsync(ct);
    }

    /// <summary>
    /// Profilul public al unui participant: aceleași metrici ca în clasament, plus locul pe
    /// fiecare dintre ele, ce bea de obicei și ce a votat. Se calculează peste clasamentul
    /// întreg, ca cifrele de pe profil și cele din clasament să nu poată diverge.
    /// </summary>
    public async Task<ParticipantProfileDto?> GetProfileAsync(
        Guid partyId, Guid participantId, Guid? sessionId = null, bool allTime = false,
        CancellationToken ct = default)
    {
        var participant = await db.Participants.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == participantId && p.PartyId == partyId, ct);
        if (participant is null) return null;

        var board = await GetLeaderboardAsync(partyId, sessionId, allTime, ct);
        var stats = board.Rows.First(r => r.ParticipantId == participantId);

        var drinkNames = await db.Drinks.AsNoTracking()
            .Where(d => d.PartyId == partyId)
            .ToDictionaryAsync(d => d.Id, d => d.Name, ct);

        // Profilul arată exact seara pe care o arată și clasamentul din spatele lui.
        var scopeId = board.Session?.Id;
        var logs = await db.DrinkLogs.AsNoTracking()
            .Where(l => l.ParticipantId == participantId)
            .Where(l => scopeId == null || l.SessionId == scopeId)
            .OrderByDescending(l => l.LoggedAt)
            .ToListAsync(ct);

        var favourites = logs
            .GroupBy(l => l.DrinkId)
            .Select(g => new ProfileDrinkRow(
                g.Key,
                drinkNames.GetValueOrDefault(g.Key, "(ștearsă)"),
                g.First().Category,
                g.Sum(l => l.Servings),
                Math.Round(g.Sum(l => l.AlcoholGrams), 1)))
            .OrderByDescending(f => f.AlcoholGrams)
            .ToList();

        var ballot = await db.BallotEntries.AsNoTracking()
            .Where(e => e.ParticipantId == participantId)
            .OrderBy(e => e.Rank)
            .Select(e => e.DrinkId)
            .ToListAsync(ct);

        return new ParticipantProfileDto(
            participant.Id,
            participant.Name,
            participant.JoinedAt,
            stats,
            board.Rows.Count,
            RankOf(board.Rows.OrderByDescending(r => r.AlcoholGrams), participantId),
            RankOf(board.Rows.OrderByDescending(r => r.CurrentAlcoholGrams), participantId),
            RankOf(board.Rows.OrderByDescending(r => r.Score), participantId),
            logs.Count == 0 ? null : logs.Min(l => l.LoggedAt),
            board.EliminationGramsPerHour,
            board.AsOf,
            favourites,
            AlcoholModel.Simulate(
                logs.Select(l => (l.LoggedAt, l.AlcoholGrams)).ToList(),
                board.AsOf,
                board.EliminationGramsPerHour,
                withCurve: true).Curve,
            logs.Take(30).Select(l => new LogDto(
                l.Id, participant.Id, participant.Name, l.DrinkId,
                drinkNames.GetValueOrDefault(l.DrinkId, "(ștearsă)"),
                l.Category, l.Servings, l.ServingMl, l.AbvPercent,
                Math.Round(l.AlcoholGrams, 1), l.LoggedAt)).ToList(),
            ballot.Select(id => drinkNames.GetValueOrDefault(id, "(ștearsă)")).ToList());
    }

    private static int RankOf(IEnumerable<LeaderboardRow> ordered, Guid participantId) =>
        ordered.Select((r, i) => (r.ParticipantId, Position: i + 1))
            .First(x => x.ParticipantId == participantId).Position;

    /// <summary>
    /// Retrospectiva teambuilding-ului: fiecare seară se punctează separat, apoi se adună.
    ///
    /// Se adună serile, nu se recalculează totul la un loc, tocmai pentru că metricile „de
    /// moment” (cât are în sânge, vârful, rezistența) au sens doar înăuntrul unei seri. Fiecare
    /// seară închisă se evaluează la ora la care s-a închis, deci rezultatul ei nu se mai
    /// schimbă după aceea, oricât ar trece.
    ///
    /// Scorul unei seri e cel din clasamentul obișnuit, 0–100 față de liderul serii. Cine n-a
    /// băut într-o seară nu primește puncte din ea, dar nici nu e penalizat la celelalte.
    /// </summary>
    public async Task<RetrospectiveDto> GetRetrospectiveAsync(Guid partyId, CancellationToken ct = default)
    {
        var party = await db.Parties.AsNoTracking().FirstAsync(p => p.Id == partyId, ct);
        var participants = await db.Participants.AsNoTracking()
            .Where(p => p.PartyId == partyId).ToListAsync(ct);

        var sessions = (await LoadSessionsAsync(partyId, ct))
            .OrderBy(s => s.StartedAt)
            .ToList();

        var allLogs = await LoadLogsAsync(partyId, null, everything: true, ct);
        var logsBySession = allLogs.Where(l => l.SessionId is not null).ToLookup(l => l.SessionId!.Value);

        var results = new List<SessionResult>();
        var records = new List<CategoryWinner>();

        foreach (var session in sessions)
        {
            var logs = logsBySession[session.Id].ToList();
            var asOf = session.EndedAt ?? DateTimeOffset.UtcNow;
            var rows = BuildRows(participants, logs, asOf, party.EliminationGramsPerHour);

            var ordered = rows
                .Where(r => r.TotalDrinks > 0)
                .OrderByDescending(r => r.Score)
                .ThenByDescending(r => r.AlcoholGrams)
                .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var winners = WinnersOf(rows, session.Name);
            records.AddRange(winners);

            results.Add(new SessionResult(
                session,
                ordered.Select((r, i) => new SessionStanding(
                    r.ParticipantId, r.Name, i + 1, r.Score, r.AlcoholGrams, r.TotalDrinks)).ToList(),
                winners));
        }

        var scoreLookup = results.ToDictionary(
            r => r.Session.Id,
            r => r.Standings.ToDictionary(s => s.ParticipantId, s => s.Score));

        var winCounts = records
            .GroupBy(w => w.ParticipantId)
            .ToDictionary(g => g.Key, g => g.Count());

        var rowsOut = participants.Select(p =>
        {
            var perSession = scoreLookup
                .Where(kv => kv.Value.ContainsKey(p.Id))
                .ToDictionary(kv => kv.Key, kv => kv.Value[p.Id]);

            var mine = allLogs.Where(l => l.ParticipantId == p.Id).ToList();

            return new RetrospectiveRow(
                p.Id,
                p.Name,
                Math.Round(perSession.Values.Sum(), 1),
                perSession.Count,
                perSession.Count == 0 ? 0 : Math.Round(perSession.Values.Max(), 1),
                winCounts.GetValueOrDefault(p.Id),
                Math.Round(mine.Sum(l => l.AlcoholGrams), 1),
                mine.Sum(l => l.Servings),
                perSession);
        })
        .OrderByDescending(r => r.TotalPoints)
        .ThenByDescending(r => r.AlcoholGrams)
        .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
        .ToList();

        // Recordul fiecărei categorii peste tot teambuilding-ul: cea mai bună seară a cuiva.
        var overall = records
            .GroupBy(w => w.Category)
            .Select(g => g.OrderByDescending(w => w.Value).First())
            .OrderBy(w => ScoreModel.All.ToList().IndexOf(w.Category))
            .ToList();

        return new RetrospectiveDto(
            results,
            rowsOut,
            overall,
            Math.Round(allLogs.Sum(l => l.AlcoholGrams), 1),
            allLogs.Sum(l => l.Servings));
    }

    /// <summary>Cine a luat fiecare categorie. Categoriile la care n-a făcut nimeni nimic se sar.</summary>
    private static List<CategoryWinner> WinnersOf(List<LeaderboardRow> rows, string? sessionName)
    {
        var winners = new List<CategoryWinner>();
        if (rows.Count == 0) return winners;

        foreach (var category in ScoreModel.All)
        {
            var best = rows
                .Select(r => (Row: r, Value: ValueFor(r, category)))
                .Where(x => x.Value > 0)
                .OrderByDescending(x => x.Value)
                .ThenBy(x => x.Row.Name, StringComparer.OrdinalIgnoreCase)
                .FirstOrDefault();

            if (best.Row is not null)
                winners.Add(new CategoryWinner(
                    category, best.Row.ParticipantId, best.Row.Name,
                    Math.Round(best.Value, 1), sessionName));
        }
        return winners;
    }

    private static double ValueFor(LeaderboardRow r, string category) => category switch
    {
        ScoreModel.Alcohol => r.AlcoholGrams,
        ScoreModel.Current => r.CurrentAlcoholGrams,
        ScoreModel.Drinks => r.TotalDrinks,
        ScoreModel.Exposure => r.ExposureGramHours,
        ScoreModel.Stamina => r.StaminaRatio,
        ScoreModel.Variety => r.DistinctDrinks,
        _ => 0,
    };
}
