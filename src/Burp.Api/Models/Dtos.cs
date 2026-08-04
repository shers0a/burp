namespace Burp.Api.Models;

// ---- request-uri ----

public record CreatePartyRequest(string Name, int? GuaranteedPicks);
public record JoinPartyRequest(string Name);
public record CreateDrinkRequest(string Name, DrinkCategory Category, double AbvPercent, int? DefaultServingMl);
public record UpdateDrinkRequest(string Name, DrinkCategory Category, double AbvPercent, int DefaultServingMl);

/// <summary>Topul unui participant: lista de DrinkId în ordinea preferinței (primul = locul 1).</summary>
public record SubmitBallotRequest(List<Guid> DrinkIds);

public record LogDrinkRequest(Guid ParticipantId, Guid DrinkId, int? Servings, int? ServingMl);

// ---- răspunsuri ----

public record PartyDto(
    Guid Id,
    string Code,
    string Name,
    int GuaranteedPicks,
    DateTimeOffset CreatedAt,
    List<ParticipantDto> Participants,
    List<DrinkDto> Drinks);

public record ParticipantDto(Guid Id, string Name, DateTimeOffset JoinedAt, bool HasVoted);

public record DrinkDto(Guid Id, string Name, DrinkCategory Category, double AbvPercent, int DefaultServingMl);

/// <summary>O linie din clasamentul băuturilor.</summary>
public record RankingRow(
    Guid DrinkId,
    string Name,
    DrinkCategory Category,
    double AbvPercent,
    int BordaPoints,
    int VoteCount,
    // Pe ce loc l-au pus, în medie, cei care l-au votat. null dacă n-a votat nimeni.
    double? AverageRank,
    int PositionByBorda,
    int PositionByFrequency,
    bool GuaranteedByBorda,
    bool GuaranteedByFrequency);

public record RankingDto(
    int GuaranteedPicks,
    int BallotsSubmitted,
    int ParticipantCount,
    int MaxBallotLength,
    List<RankingRow> Rows);

public record LogDto(
    Guid Id,
    Guid ParticipantId,
    string ParticipantName,
    Guid DrinkId,
    string DrinkName,
    DrinkCategory Category,
    int Servings,
    int ServingMl,
    double AbvPercent,
    double AlcoholGrams,
    DateTimeOffset LoggedAt);

/// <summary>Totalurile unui participant, pentru leaderboard.</summary>
public record LeaderboardRow(
    Guid ParticipantId,
    string Name,
    int TotalDrinks,
    Dictionary<DrinkCategory, int> CountByCategory,
    double TotalMl,
    double AlcoholGrams,
    double StandardUnits,
    DateTimeOffset? LastDrinkAt);

public record LeaderboardDto(
    List<LeaderboardRow> Rows,
    double PartyAlcoholGrams,
    int PartyTotalDrinks);
