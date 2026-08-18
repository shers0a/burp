namespace Burp.Api.Models;

/// <summary>Categoria de băutură — determină porția implicită și cum se numără în leaderboard.</summary>
public enum DrinkCategory
{
    Beer = 0,
    Shot = 1,
    Spirit = 2,
    Wine = 3,
    Cocktail = 4,
    Cider = 5,
    Other = 6,
}

/// <summary>Un teambuilding / o petrecere. Totul e izolat pe petrecere, identificat prin Code.</summary>
public class Party
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    /// <summary>Câte băuturi se cumpără sigur din topul final. Implicit 3.</summary>
    public int GuaranteedPicks { get; set; } = 3;

    /// <summary>
    /// Cu ce debit presupunem că ficatul arde alcoolul, g/h. Uniform pentru toți din
    /// petrecere, ca diferențele din clasament să vină din băut, nu din greutate.
    /// </summary>
    public double EliminationGramsPerHour { get; set; } = Services.AlcoholModel.DefaultEliminationGramsPerHour;

    public List<Participant> Participants { get; set; } = [];
    public List<Drink> Drinks { get; set; } = [];
    public List<Session> Sessions { get; set; } = [];
}

/// <summary>
/// O seară din teambuilding. Clasamentele se calculează pe seara curentă, altfel „cine e
/// cel mai făcut acum” n-ar avea niciodată un câștigător: dimineața s-au trezit toți și
/// cifrele ajung la zero. La închiderea serii scorul rămâne înghețat, iar retrospectiva
/// adună serile.
/// </summary>
public class Session
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PartyId { get; set; }
    public Party? Party { get; set; }

    public string Name { get; set; } = "";
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;

    /// <summary>null = seara e în desfășurare. O petrecere are cel mult una deschisă.</summary>
    public DateTimeOffset? EndedAt { get; set; }

    public List<DrinkLog> Logs { get; set; } = [];
}

public class Participant
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PartyId { get; set; }
    public Party? Party { get; set; }

    public string Name { get; set; } = "";
    public DateTimeOffset JoinedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<BallotEntry> Ballot { get; set; } = [];
    public List<DrinkLog> Logs { get; set; } = [];
}

/// <summary>O băutură din catalogul petrecerii: se votează și se consumă.</summary>
public class Drink
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PartyId { get; set; }
    public Party? Party { get; set; }

    public string Name { get; set; } = "";
    public DrinkCategory Category { get; set; } = DrinkCategory.Other;

    /// <summary>Procentaj alcool (ABV), ex. 5.0 pentru bere, 40.0 pentru vodcă.</summary>
    public double AbvPercent { get; set; }

    /// <summary>Porția implicită în ml: o halbă = 500, un shot = 50 etc.</summary>
    public int DefaultServingMl { get; set; } = 500;

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>O poziție din topul unui participant. Rank 1 = preferata lui.</summary>
public class BallotEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ParticipantId { get; set; }
    public Participant? Participant { get; set; }

    public Guid DrinkId { get; set; }
    public Drink? Drink { get; set; }

    public int Rank { get; set; }
}

/// <summary>O consumație înregistrată. ABV și volumul sunt copiate la momentul logării,
/// ca editarea ulterioară a catalogului să nu rescrie istoricul.</summary>
public class DrinkLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ParticipantId { get; set; }
    public Participant? Participant { get; set; }

    public Guid DrinkId { get; set; }
    public Drink? Drink { get; set; }

    /// <summary>În ce seară s-a băut. Consumațiile dinainte de a exista serile n-au niciuna.</summary>
    public Guid? SessionId { get; set; }
    public Session? Session { get; set; }

    /// <summary>Câte porții s-au băut deodată (de obicei 1).</summary>
    public int Servings { get; set; } = 1;

    public int ServingMl { get; set; }
    public double AbvPercent { get; set; }
    public DrinkCategory Category { get; set; }

    public DateTimeOffset LoggedAt { get; set; } = DateTimeOffset.UtcNow;

    public double TotalMl => Servings * (double)ServingMl;

    /// <summary>Grame de alcool pur. Densitatea etanolului = 0.789 g/ml.</summary>
    public double AlcoholGrams => TotalMl * (AbvPercent / 100.0) * 0.789;
}
