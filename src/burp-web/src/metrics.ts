import type { LeaderboardRow } from './types'

/**
 * Cele șase categorii, plus scorul care le strânge pe toate. Nu sunt șase feluri de a
 * afișa același lucru — răspund la întrebări diferite și scot în general oameni diferiți
 * pe primul loc.
 *
 * Cheile trebuie să rămână identice cu cele din `ScoreModel.cs`; ele vin în `row.indices`.
 *
 * ORDINEA DE AICI E ȘI ORDINEA CULORILOR din bara de chips-uri, iar culorile alăturate sunt
 * validate să se distingă între ele (inclusiv pentru daltonism). Dacă rearanjezi categoriile,
 * revalidează paleta din `index.css` — altfel două chips-uri vecine pot ajunge greu de
 * deosebit. De asta „Diversitate” stă înaintea „Rezistenței”: verde lângă verde-albăstrui
 * pica testul.
 */
export type MetricId =
  | 'score' | 'current' | 'alcohol' | 'drinks' | 'exposure' | 'stamina' | 'variety'

export interface MetricDef {
  id: MetricId
  tab: string
  icon: string
  title: string
  hint: string
  value: (r: LeaderboardRow) => number
  format: (r: LeaderboardRow) => string
}

/**
 * Ponderile din scor — cât de impresionantă e fiecare categorie. Sunt aici doar ca să le
 * poată explica UI-ul; calculul se face pe server, în `ScoreModel.cs`, ca să existe o
 * singură sursă de adevăr.
 */
export const WEIGHTS: Record<string, number> = {
  alcohol: 1.0,
  current: 0.9,
  exposure: 0.8,
  stamina: 0.6,
  drinks: 0.5,
  variety: 0.4,
}

export const METRICS: MetricDef[] = [
  {
    id: 'score',
    tab: 'Scor',
    icon: '👑',
    title: 'Campionul serii',
    hint: 'Toate categoriile de mai jos, strânse într-un punctaj. Ponderat: cât de impresionantă e fiecare.',
    value: r => r.score,
    format: r => `${r.score.toFixed(0)} pct`,
  },
  {
    id: 'current',
    tab: 'Acum',
    icon: '🥴',
    title: 'Cine e cel mai făcut acum',
    hint: 'Alcool aflat în sânge chiar în momentul ăsta: cât ai băut, minus cât a ars ficatul între timp.',
    value: r => r.currentAlcoholGrams,
    format: r => `${r.currentAlcoholGrams.toFixed(1)} g în sânge`,
  },
  {
    id: 'alcohol',
    tab: 'Alcool',
    icon: '🍾',
    title: 'Cine a băut cel mai mult',
    hint: 'Alcool pur băut în seara asta. Nu scade niciodată.',
    value: r => r.alcoholGrams,
    format: r => `${r.alcoholGrams.toFixed(1)} g · ${r.standardUnits.toFixed(1)} u`,
  },
  {
    id: 'drinks',
    tab: 'Pahare',
    icon: '🍻',
    title: 'Cine a dat cele mai multe pahare',
    hint: 'Numărul de porții, indiferent de tărie. O bere = un shot aici.',
    value: r => r.totalDrinks,
    format: r => `${r.totalDrinks} ${r.totalDrinks === 1 ? 'băutură' : 'băuturi'}`,
  },
  {
    id: 'exposure',
    tab: 'Expunere',
    icon: '⏳',
    title: 'Cât de beat, cât timp',
    hint: 'Alcoolemia integrată pe toată seara (g·h). Cine s-a ținut încărcat ore în șir bate pe cine a avut un vârf scurt.',
    value: r => r.exposureGramHours,
    format: r => `${r.exposureGramHours.toFixed(0)} g·h`,
  },
  {
    id: 'variety',
    tab: 'Diversitate',
    icon: '🎨',
    title: 'Cine a încercat cele mai multe',
    hint: 'Câte băuturi diferite a bifat din catalog. Nu contează cantitatea, doar câte feluri.',
    value: r => r.distinctDrinks,
    format: r => `${r.distinctDrinks} ${r.distinctDrinks === 1 ? 'băutură' : 'feluri'}`,
  },
  {
    id: 'stamina',
    tab: 'Rezistență',
    icon: '🗿',
    title: 'Cine ține cel mai bine la băutură',
    hint: 'Cât a băut raportat la cât l-a lovit. Urcă dacă duci mult fără să te încarce — nu dacă tocmai ai tras trei shoturi.',
    value: r => r.staminaRatio,
    format: r => `×${r.staminaRatio.toFixed(1)}`,
  },
]

export const metricById = (id: MetricId): MetricDef =>
  METRICS.find(m => m.id === id) ?? METRICS[0]

export function sortRows(rows: LeaderboardRow[], metric: MetricDef): LeaderboardRow[] {
  return [...rows].sort(
    (a, b) =>
      metric.value(b) - metric.value(a) ||
      b.alcoholGrams - a.alcoholGrams ||
      a.name.localeCompare(b.name, 'ro'),
  )
}

/** Eticheta scurtă a unei categorii, pentru medalii și retrospectivă. */
export function categoryLabel(id: string): string {
  const m = METRICS.find(x => x.id === id)
  return m ? `${m.icon} ${m.tab}` : id
}

export function formatCategoryValue(id: string, value: number): string {
  switch (id) {
    case 'current': return `${value.toFixed(1)} g`
    case 'alcohol': return `${value.toFixed(0)} g`
    case 'drinks': return `${value.toFixed(0)}`
    case 'exposure': return `${value.toFixed(0)} g·h`
    case 'stamina': return `×${value.toFixed(1)}`
    case 'variety': return `${value.toFixed(0)}`
    default: return value.toFixed(1)
  }
}

// ---- formatări ----

/** „1 h 20 min”, „45 min”. */
export function formatDuration(minutes: number): string {
  if (minutes < 1) return 'sub un minut'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** „acum 12 min”, „acum 2 h”. */
export function formatAgo(iso: string | null): string | null {
  if (!iso) return null
  const minutes = (Date.now() - new Date(iso).getTime()) / 60000
  if (minutes < 1) return 'chiar acum'
  return `acum ${formatDuration(minutes)}`
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })
}
