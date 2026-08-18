namespace Burp.Api.Services;

/// <summary>Un punct de pe curba alcoolemiei, pentru graficul din profil.</summary>
public readonly record struct AlcoholSample(DateTimeOffset At, double Grams);

/// <summary>Starea corpului cuiva la un moment dat, rezultată din simulare.</summary>
/// <param name="BloodGrams">Alcool absorbit, aflat acum în circulație. Ăsta e „cât e de făcut”.</param>
/// <param name="PendingGrams">Alcool încă în stomac — băut, dar care nu l-a lovit încă.</param>
/// <param name="PeakGrams">Cel mai mult alcool avut în sânge în tot intervalul simulat.</param>
/// <param name="PeakAt">Când a fost vârful.</param>
/// <param name="ExposureGramHours">Integrala alcoolului din sânge pe timp (g·h) — „cât de beat, cât timp”.</param>
/// <param name="MinutesToSober">În câte minute ajunge sub pragul de trezire. null dacă e deja treaz sau dacă durează peste o zi.</param>
/// <param name="Curve">Alcoolemia eșantionată în timp. Goală dacă nu s-a cerut.</param>
public readonly record struct AlcoholTimeline(
    double BloodGrams,
    double PendingGrams,
    double PeakGrams,
    DateTimeOffset? PeakAt,
    double ExposureGramHours,
    int? MinutesToSober,
    IReadOnlyList<AlcoholSample> Curve)
{
    public static readonly AlcoholTimeline Empty = new(0, 0, 0, null, 0, null, []);
}

/// <summary>
/// Cât alcool are cineva în corp <em>acum</em>, nu doar cât a băut peste noapte.
///
/// Model cu două compartimente, cel uzual din farmacocinetica etanolului:
///
///   stomac → sânge   absorbție de ordinul I, timp de înjumătățire ~15 min
///   sânge  → afară   eliminare de ordin ZERO: ficatul lucrează cu debit constant
///                    (~7 g/h la un adult mediu), indiferent cât ai băut
///
/// Eliminarea fiind de ordin zero, alcoolul rămas <b>nu</b> se poate calcula pe fiecare
/// consumație separat și aduna la final — ficatul e unul singur și îl împart între ele.
/// De aceea simulăm tot intervalul minut cu minut, în ordinea consumațiilor.
///
/// Rata e uniformă pentru toată lumea, deliberat: e un clasament între prieteni, așa că
/// diferențele trebuie să vină din cât au băut, nu din cât cântăresc. Cine vrea altă rată
/// o schimbă pe petrecere (<see cref="Models.Party.EliminationGramsPerHour"/>).
///
/// Rămâne o estimare de petrecere, nu o măsurătoare: mâncarea, obișnuința și genetica mută
/// rezultatul serios. Nu-l folosiți ca să decideți cine conduce.
/// </summary>
public static class AlcoholModel
{
    /// <summary>Un „standard drink” = 10 g alcool pur (convenția OMS / UE).</summary>
    public const double StandardUnitGrams = 10.0;

    /// <summary>Debitul implicit al ficatului, g/h. ~0.1 g/kg/h la ~70 kg.</summary>
    public const double DefaultEliminationGramsPerHour = 7.0;

    private const double AbsorptionHalfLifeMinutes = 15.0;

    /// <summary>Sub atât considerăm pe cineva treaz (sub o zecime de halbă rămasă).</summary>
    private const double SoberThresholdGrams = 0.5;

    private const int MaxForecastMinutes = 24 * 60;

    /// <summary>Cât istoric simulăm. Orice e mai vechi e demult metabolizat.</summary>
    private static readonly TimeSpan MaxWindow = TimeSpan.FromDays(3);

    /// <summary>Câte puncte vrem pe graficul din profil, oricât ar dura petrecerea.</summary>
    private const int CurvePoints = 72;

    /// <param name="withCurve">Dacă da, întoarce și alcoolemia eșantionată, pentru grafic.</param>
    public static AlcoholTimeline Simulate(
        IReadOnlyList<(DateTimeOffset At, double Grams)> intakes,
        DateTimeOffset now,
        double eliminationGramsPerHour,
        bool withCurve = false)
    {
        var ordered = intakes
            .Where(i => i.Grams > 0 && i.At >= now - MaxWindow)
            .OrderBy(i => i.At)
            .ToList();

        if (ordered.Count == 0) return AlcoholTimeline.Empty;

        // Pe minut, ca să nu depindem de cât de des a apăsat lumea butonul.
        var eliminationPerMinute = Math.Max(0.5, eliminationGramsPerHour) / 60.0;
        var absorbedFraction = 1.0 - Math.Pow(0.5, 1.0 / AbsorptionHalfLifeMinutes);

        double stomach = 0, blood = 0, peak = 0, exposure = 0;
        DateTimeOffset? peakAt = null;
        var next = 0;

        var cursor = ordered[0].At;
        // Dacă ceasul unui telefon o ia înainte, nu simulăm în trecut la infinit.
        var end = now > cursor ? now : cursor;

        // Eșantionăm rar sau des cât să iasă mereu cam același număr de puncte pe grafic.
        var totalMinutes = Math.Max(1, (int)(end - cursor).TotalMinutes);
        var sampleEvery = Math.Max(1, totalMinutes / CurvePoints);
        var curve = withCurve ? new List<AlcoholSample>(CurvePoints + 2) : null;
        curve?.Add(new AlcoholSample(cursor, 0));

        var minute = 0;
        while (cursor < end)
        {
            while (next < ordered.Count && ordered[next].At <= cursor)
                stomach += ordered[next++].Grams;

            Step(ref stomach, ref blood, ref exposure, absorbedFraction, eliminationPerMinute);
            cursor = cursor.AddMinutes(1);
            minute++;

            if (blood > peak) { peak = blood; peakAt = cursor; }
            if (curve is not null && minute % sampleEvery == 0)
                curve.Add(new AlcoholSample(cursor, Math.Round(blood, 2)));
        }

        // Ultimul punct e mereu „acum”, ca graficul să se termine pe cifra afișată alături.
        if (curve is not null && (curve.Count == 0 || curve[^1].At < cursor))
            curve.Add(new AlcoholSample(cursor, Math.Round(blood, 2)));

        // Ce s-a băut în ultimul minut (sau ce e datat în viitor) e băut, doar că încă în stomac.
        while (next < ordered.Count)
            stomach += ordered[next++].Grams;

        return new AlcoholTimeline(
            Math.Round(blood, 2),
            Math.Round(stomach, 2),
            Math.Round(peak, 2),
            peakAt,
            Math.Round(exposure, 2),
            MinutesUntilSober(stomach, blood, absorbedFraction, eliminationPerMinute),
            curve ?? (IReadOnlyList<AlcoholSample>)[]);
    }

    private static void Step(
        ref double stomach, ref double blood, ref double exposure,
        double absorbedFraction, double eliminationPerMinute)
    {
        var absorbed = stomach * absorbedFraction;
        stomach -= absorbed;
        blood += absorbed;
        // Ficatul nu poate scoate mai mult decât există.
        blood = Math.Max(0, blood - eliminationPerMinute);
        exposure += blood / 60.0;
    }

    /// <summary>Rulează simularea mai departe, fără consumații noi, până scade sub prag.</summary>
    private static int? MinutesUntilSober(
        double stomach, double blood, double absorbedFraction, double eliminationPerMinute)
    {
        if (stomach + blood <= SoberThresholdGrams) return null;

        double s = stomach, b = blood, ignored = 0;
        for (var minute = 1; minute <= MaxForecastMinutes; minute++)
        {
            Step(ref s, ref b, ref ignored, absorbedFraction, eliminationPerMinute);
            if (s + b <= SoberThresholdGrams) return minute;
        }
        return null;
    }
}
