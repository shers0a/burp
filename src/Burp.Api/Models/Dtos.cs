namespace Burp.Api.Models;

// ---- request-uri ----

public record CreatePartyRequest(string Name, int? GuaranteedPicks, double? EliminationGramsPerHour = null);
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
    double EliminationGramsPerHour,
    DateTimeOffset CreatedAt,
    List<ParticipantDto> Participants,
    List<DrinkDto> Drinks,
    /// <summary>Seara în desfășurare. null dacă nu s-a deschis niciuna încă.</summary>
    SessionDto? ActiveSession,
    List<SessionDto> Sessions);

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

/// <summary>
/// Totalurile unui participant, pentru clasamente. Sunt trei metrici independente aici,
/// pentru că răspund la trei întrebări diferite:
///   <see cref="AlcoholGrams"/>        – cât a băut peste tot ("cine a tras cel mai mult")
///   <see cref="CurrentAlcoholGrams"/> – cât are în corp acum ("cine e cel mai făcut")
///   <see cref="BurpScore"/>           – combinația celor două ("cine e campionul serii")
/// </summary>
public record LeaderboardRow(
    Guid ParticipantId,
    string Name,
    int TotalDrinks,
    Dictionary<DrinkCategory, int> CountByCategory,
    double TotalMl,
    double AlcoholGrams,
    double StandardUnits,
    DateTimeOffset? LastDrinkAt,

    // ---- starea corpului acum, din AlcoholModel ----
    /// <summary>Alcool absorbit, aflat acum în sânge.</summary>
    double CurrentAlcoholGrams,
    /// <summary>Băut, dar încă în stomac — urmează să lovească.</summary>
    double PendingAlcoholGrams,
    double PeakAlcoholGrams,
    DateTimeOffset? PeakAt,
    /// <summary>Integrala alcoolului din sânge pe timp, g·h.</summary>
    double ExposureGramHours,
    /// <summary>Ritmul mediu de la prima consumație încoace, g/h.</summary>
    double PaceGramsPerHour,
    int? MinutesToSober,

    /// <summary>Câte băuturi diferite a încercat.</summary>
    int DistinctDrinks,
    /// <summary>Cât a băut raportat la cât l-a lovit — „ține la băutură”.</summary>
    double StaminaRatio,

    // ---- scorul combinat ----
    /// <summary>Fiecare categorie, normalizată 0..1 față de liderul ei. Cheile din <c>ScoreModel</c>.</summary>
    Dictionary<string, double> Indices,
    /// <summary>Media geometrică ponderată a indicilor, 0..100.</summary>
    double Score);

/// <summary>Ce a băut cineva dintr-o anumită băutură, cumulat — pentru profil.</summary>
public record ProfileDrinkRow(
    Guid DrinkId,
    string Name,
    DrinkCategory Category,
    int Servings,
    double AlcoholGrams);

/// <summary>
/// Profilul unui participant. E public: oricine are codul petrecerii îl poate deschide
/// pe al oricui, inclusiv topul votat. Nu există nimic privat în aplicația asta.
/// </summary>
public record ParticipantProfileDto(
    Guid ParticipantId,
    string Name,
    DateTimeOffset JoinedAt,
    /// <summary>Toate metricile, aceleași ca în clasament.</summary>
    LeaderboardRow Stats,
    int ParticipantCount,
    int RankByTotal,
    int RankByCurrent,
    int RankByScore,
    DateTimeOffset? FirstDrinkAt,
    double EliminationGramsPerHour,
    DateTimeOffset AsOf,
    /// <summary>Băuturile lui preferate, după alcool consumat din fiecare.</summary>
    List<ProfileDrinkRow> Favourites,
    /// <summary>Alcoolemia lui de-a lungul serii, eșantionată — pentru graficul din profil.</summary>
    IReadOnlyList<Services.AlcoholSample> Curve,
    List<LogDto> RecentLogs,
    /// <summary>Topul lui de la vot, în ordine. Gol dacă n-a votat.</summary>
    List<string> BallotTop);

public record LeaderboardDto(
    List<LeaderboardRow> Rows,
    double PartyAlcoholGrams,
    int PartyTotalDrinks,
    /// <summary>Cât alcool are grupul în corp, însumat, chiar acum.</summary>
    double PartyCurrentAlcoholGrams,
    double EliminationGramsPerHour,
    /// <summary>Momentul pentru care s-a calculat starea corpului — se învechește singur.</summary>
    DateTimeOffset AsOf,
    /// <summary>Seara pentru care s-a calculat. null = pe tot teambuilding-ul.</summary>
    SessionDto? Session,
    /// <summary>Toate serile petrecerii, ca UI-ul să poată comuta între ele.</summary>
    List<SessionDto> Sessions);

// ---- seri ----

public record SessionDto(
    Guid Id,
    string Name,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    bool IsOpen,
    int LogCount);

public record StartSessionRequest(string? Name);
public record RenameSessionRequest(string Name);

/// <summary>Cine a câștigat o categorie într-o seară.</summary>
public record CategoryWinner(
    string Category, Guid ParticipantId, string Name, double Value, string? SessionName);

/// <summary>Rezultatul unei seri: scorul fiecăruia plus campionii pe categorii.</summary>
public record SessionResult(
    SessionDto Session,
    List<SessionStanding> Standings,
    List<CategoryWinner> Winners);

public record SessionStanding(
    Guid ParticipantId,
    string Name,
    int Position,
    double Score,
    double AlcoholGrams,
    int TotalDrinks);

/// <summary>Linia din clasamentul final: punctele adunate din toate serile.</summary>
public record RetrospectiveRow(
    Guid ParticipantId,
    string Name,
    /// <summary>Suma scorurilor din serile la care a băut.</summary>
    double TotalPoints,
    int SessionsAttended,
    double BestSessionScore,
    /// <summary>Câte categorii a câștigat, per total.</summary>
    int CategoryWins,
    double AlcoholGrams,
    int TotalDrinks,
    /// <summary>Scorul din fiecare seară, în ordine cronologică. null = n-a băut în seara aia.</summary>
    Dictionary<Guid, double> ScoreBySession);

/// <summary>Retrospectiva întregului teambuilding.</summary>
public record RetrospectiveDto(
    List<SessionResult> Sessions,
    List<RetrospectiveRow> Rows,
    /// <summary>Campionii pe categorii peste toate serile la un loc.</summary>
    List<CategoryWinner> OverallWinners,
    double PartyAlcoholGrams,
    int PartyTotalDrinks);
