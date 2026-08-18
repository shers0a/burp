namespace Burp.Api.Services;

/// <summary>Ce măsoară o categorie pentru un participant, în cifre brute.</summary>
/// <param name="Alcohol">Alcool pur băut, g.</param>
/// <param name="Current">Alcool aflat acum în sânge, g.</param>
/// <param name="Drinks">Număr de porții.</param>
/// <param name="Exposure">Integrala alcoolemiei pe timp, g·h.</param>
/// <param name="Stamina">
/// Cât a dus <b>peste</b> cât l-a lovit. E raportul minus 1, nu raportul: raportul pornește
/// mereu de la 1 (tot ce ai băut e încă în tine), așa că normalizat i-ar ieși tuturor 0.9–1.0
/// și categoria n-ar mai despărți pe nimeni de nimeni. Ce se punctează e partea de deasupra
/// lui 1 — adică exact cât ai reușit să bei peste ce ținea ficatul pasul să ardă.
/// </param>
/// <param name="Variety">Câte băuturi diferite a încercat.</param>
public readonly record struct CategoryValues(
    double Alcohol,
    double Current,
    double Drinks,
    double Exposure,
    double Stamina,
    double Variety);

/// <summary>
/// Cele șase categorii și cum se strâng într-un singur scor.
///
/// Fiecare categorie se normalizează la liderul ei din seara respectivă (liderul ia 1),
/// apoi se face media <b>geometrică ponderată</b> a indicilor:
///
///     scor = 100 · Π index(c)^(w(c) / Σw)
///
/// Geometrică, nu aritmetică, pentru că întrebarea e „cine e campionul”, nu „cine are suma
/// cea mai mare”: cu media geometrică nu poți compensa o categorie slabă dominând-o pe alta,
/// deci ca să conduci trebuie să stai bine peste tot. Ponderile spun cât de impresionantă e
/// fiecare categorie — o seară în care ai băut mult contează mai mult decât una în care ai
/// gustat din multe.
///
/// Indicii trec întâi printr-un prag (<see cref="Floor"/>): fără el, o categorie goală ar
/// trage tot produsul la zero, iar la finalul serii, când s-au trezit toți, ar avea toată
/// lumea 0 puncte și clasamentul ar rămâne fără ordine.
/// </summary>
public static class ScoreModel
{
    public const string Alcohol = "alcohol";
    public const string Current = "current";
    public const string Drinks = "drinks";
    public const string Exposure = "exposure";
    public const string Stamina = "stamina";
    public const string Variety = "variety";

    private const double Floor = 0.1;

    /// <summary>
    /// Cât de impresionantă e fiecare categorie. Aici se reglează „ce contează” — e singurul
    /// loc din backend, iar frontend-ul doar afișează scorul calculat aici.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, double> Weights = new Dictionary<string, double>
    {
        [Alcohol] = 1.0,   // cât alcool pur a băut — miezul
        [Current] = 0.9,   // cât mai are în el chiar acum
        [Exposure] = 0.8,  // cât de beat, cât timp
        [Stamina] = 0.6,   // cât a dus fără să-l doboare
        [Drinks] = 0.5,    // număr de pahare; se suprapune mult cu alcoolul
        [Variety] = 0.4,   // câte feluri a încercat — simpatic, dar cel mai ușor de bifat
    };

    public static readonly IReadOnlyList<string> All =
        [Alcohol, Current, Drinks, Exposure, Stamina, Variety];

    public static double ValueOf(CategoryValues v, string category) => category switch
    {
        Alcohol => v.Alcohol,
        Current => v.Current,
        Drinks => v.Drinks,
        Exposure => v.Exposure,
        Stamina => v.Stamina,
        Variety => v.Variety,
        _ => 0,
    };

    /// <summary>Normalizează fiecare categorie la liderul ei. Fără nimeni cu valoare &gt; 0, indicele e 0.</summary>
    public static Dictionary<string, double> Indices(CategoryValues mine, CategoryValues maxima)
    {
        var result = new Dictionary<string, double>(All.Count);
        foreach (var category in All)
        {
            var max = ValueOf(maxima, category);
            result[category] = max <= 0 ? 0 : Math.Round(Math.Clamp(ValueOf(mine, category) / max, 0, 1), 4);
        }
        return result;
    }

    public static double Score(IReadOnlyDictionary<string, double> indices)
    {
        var totalWeight = Weights.Values.Sum();
        var product = 1.0;
        foreach (var category in All)
        {
            var index = indices.TryGetValue(category, out var v) ? v : 0;
            product *= Math.Pow(Soften(index), Weights[category] / totalWeight);
        }
        return Math.Round(100 * product, 1);
    }

    private static double Soften(double index) =>
        (Math.Clamp(index, 0, 1) + Floor) / (1 + Floor);

    /// <summary>Maximul pe fiecare categorie, adică reperul la care se normalizează toți.</summary>
    public static CategoryValues Maxima(IEnumerable<CategoryValues> all)
    {
        var list = all.ToList();
        if (list.Count == 0) return default;
        return new CategoryValues(
            list.Max(v => v.Alcohol),
            list.Max(v => v.Current),
            list.Max(v => v.Drinks),
            list.Max(v => v.Exposure),
            list.Max(v => v.Stamina),
            list.Max(v => v.Variety));
    }

    /// <summary>
    /// Rezistența: cât a băut raportat la cât de tare l-a lovit.
    ///
    /// Numitorul nu e doar vârful, ci și cât are chiar acum în corp (sânge + stomac), pentru
    /// că altfel cine tocmai a dat trei shoturi ar conduce instantaneu: alcoolul e băut, dar
    /// vârful nu s-a format încă. Așa, nu poți fi rezistent la ce încă nu te-a lovit.
    /// </summary>
    public static double StaminaOf(double totalGrams, double peakGrams, double inBodyNow) =>
        totalGrams <= 0 ? 0 : Math.Round(totalGrams / Math.Max(Math.Max(peakGrams, inBodyNow), 10.0), 2);

    /// <summary>Partea punctabilă a rezistenței. Vezi <see cref="CategoryValues.Stamina"/>.</summary>
    public static double StaminaExcess(double staminaRatio) => Math.Max(0, staminaRatio - 1);
}
