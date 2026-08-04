using Burp.Api.Models;

namespace Burp.Api.Services;

/// <summary>
/// Catalogul cu care pornește o petrecere nouă, ca să se poată vota din prima secundă.
/// Totul e editabil/ștergibil din UI — ABV-urile sunt valori tipice, nu bătute în cuie.
/// </summary>
public static class DrinkCatalog
{
    public static int DefaultServingFor(DrinkCategory category) => category switch
    {
        DrinkCategory.Beer => 500,
        DrinkCategory.Shot => 50,
        DrinkCategory.Spirit => 50,
        DrinkCategory.Wine => 150,
        DrinkCategory.Cocktail => 250,
        DrinkCategory.Cider => 330,
        _ => 250,
    };

    private static readonly (string Name, DrinkCategory Category, double Abv, int Ml)[] Seed =
    [
        ("Bere blondă",      DrinkCategory.Beer,     5.0,  500),
        ("Bere IPA",         DrinkCategory.Beer,     6.5,  330),
        ("Cidru",            DrinkCategory.Cider,    4.5,  330),
        ("Vodcă",            DrinkCategory.Shot,    40.0,   50),
        ("Tequila",          DrinkCategory.Shot,    38.0,   50),
        ("Jägermeister",     DrinkCategory.Shot,    35.0,   40),
        ("Țuică / Pălincă",  DrinkCategory.Shot,    50.0,   50),
        ("Whisky",           DrinkCategory.Spirit,  40.0,   50),
        ("Gin",              DrinkCategory.Spirit,  37.5,   50),
        ("Rom",              DrinkCategory.Spirit,  40.0,   50),
        ("Vin roșu",         DrinkCategory.Wine,    13.5,  150),
        ("Vin alb",          DrinkCategory.Wine,    12.0,  150),
        ("Prosecco",         DrinkCategory.Wine,    11.0,  120),
        ("Aperol Spritz",    DrinkCategory.Cocktail, 8.0,  250),
        ("Gin tonic",        DrinkCategory.Cocktail, 9.0,  250),
        ("Mojito",           DrinkCategory.Cocktail,10.0,  250),
    ];

    public static IEnumerable<Drink> Defaults(Guid partyId) =>
        Seed.Select(s => new Drink
        {
            PartyId = partyId,
            Name = s.Name,
            Category = s.Category,
            AbvPercent = s.Abv,
            DefaultServingMl = s.Ml,
        });
}
