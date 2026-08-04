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

    public async Task<LeaderboardDto> GetLeaderboardAsync(Guid partyId, CancellationToken ct = default)
    {
        var participants = await db.Participants.AsNoTracking()
            .Where(p => p.PartyId == partyId)
            .ToListAsync(ct);

        var participantIds = participants.Select(p => p.Id).ToList();
        var logs = await db.DrinkLogs.AsNoTracking()
            .Where(l => participantIds.Contains(l.ParticipantId))
            .ToListAsync(ct);

        var byParticipant = logs.ToLookup(l => l.ParticipantId);

        var rows = participants
            .Select(p =>
            {
                var mine = byParticipant[p.Id].ToList();
                var grams = mine.Sum(l => l.AlcoholGrams);
                return new LeaderboardRow(
                    p.Id,
                    p.Name,
                    mine.Sum(l => l.Servings),
                    mine.GroupBy(l => l.Category)
                        .ToDictionary(g => g.Key, g => g.Sum(l => l.Servings)),
                    Math.Round(mine.Sum(l => l.TotalMl), 1),
                    Math.Round(grams, 1),
                    Math.Round(grams / StandardUnitGrams, 2),
                    mine.Count == 0 ? null : mine.Max(l => l.LoggedAt));
            })
            .OrderByDescending(r => r.AlcoholGrams)
            .ThenByDescending(r => r.TotalDrinks)
            .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return new LeaderboardDto(
            rows,
            Math.Round(rows.Sum(r => r.AlcoholGrams), 1),
            rows.Sum(r => r.TotalDrinks));
    }
}
