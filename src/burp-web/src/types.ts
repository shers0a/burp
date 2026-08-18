export type DrinkCategory =
  | 'Beer' | 'Shot' | 'Spirit' | 'Wine' | 'Cocktail' | 'Cider' | 'Other'

export const CATEGORIES: DrinkCategory[] = [
  'Beer', 'Shot', 'Spirit', 'Wine', 'Cocktail', 'Cider', 'Other',
]

export const CATEGORY_LABEL: Record<DrinkCategory, string> = {
  Beer: 'Bere',
  Shot: 'Shot',
  Spirit: 'Tărie',
  Wine: 'Vin',
  Cocktail: 'Cocktail',
  Cider: 'Cidru',
  Other: 'Altele',
}

export const CATEGORY_EMOJI: Record<DrinkCategory, string> = {
  Beer: '🍺',
  Shot: '🥃',
  Spirit: '🥃',
  Wine: '🍷',
  Cocktail: '🍹',
  Cider: '🍎',
  Other: '🥤',
}

/** Porția implicită în ml — ține pas cu DrinkCatalog.DefaultServingFor din backend. */
export const DEFAULT_SERVING_ML: Record<DrinkCategory, number> = {
  Beer: 500, Shot: 50, Spirit: 50, Wine: 150, Cocktail: 250, Cider: 330, Other: 250,
}

export interface Drink {
  id: string
  name: string
  category: DrinkCategory
  abvPercent: number
  defaultServingMl: number
}

export interface Participant {
  id: string
  name: string
  joinedAt: string
  hasVoted: boolean
}

export interface Party {
  id: string
  code: string
  name: string
  guaranteedPicks: number
  /** Cu ce debit presupunem că ficatul arde alcoolul, g/h. Uniform pentru toată petrecerea. */
  eliminationGramsPerHour: number
  createdAt: string
  participants: Participant[]
  drinks: Drink[]
  /** Seara în desfășurare. null dacă nu s-a băut încă nimic. */
  activeSession: Session | null
  sessions: Session[]
}

export interface RankingRow {
  drinkId: string
  name: string
  category: DrinkCategory
  abvPercent: number
  bordaPoints: number
  voteCount: number
  averageRank: number | null
  positionByBorda: number
  positionByFrequency: number
  guaranteedByBorda: boolean
  guaranteedByFrequency: boolean
}

export interface Ranking {
  guaranteedPicks: number
  ballotsSubmitted: number
  participantCount: number
  maxBallotLength: number
  rows: RankingRow[]
}

export interface LogEntry {
  id: string
  participantId: string
  participantName: string
  drinkId: string
  drinkName: string
  category: DrinkCategory
  servings: number
  servingMl: number
  abvPercent: number
  alcoholGrams: number
  loggedAt: string
}

export interface LeaderboardRow {
  participantId: string
  name: string
  totalDrinks: number
  countByCategory: Partial<Record<DrinkCategory, number>>
  totalMl: number
  /** Cât a băut, cumulat, de la începutul petrecerii. */
  alcoholGrams: number
  standardUnits: number
  lastDrinkAt: string | null
  /** Cât are în sânge chiar acum, după absorbție și metabolizare. */
  currentAlcoholGrams: number
  /** Băut, dar încă în stomac — urmează să lovească. */
  pendingAlcoholGrams: number
  peakAlcoholGrams: number
  peakAt: string | null
  exposureGramHours: number
  paceGramsPerHour: number
  minutesToSober: number | null
  /** Câte băuturi diferite a încercat. */
  distinctDrinks: number
  /** Cât a băut raportat la cât l-a lovit — „ține la băutură”. */
  staminaRatio: number
  /** Fiecare categorie, 0..1 față de liderul ei. Cheile din CATEGORY_IDS. */
  indices: Record<string, number>
  /** Media geometrică ponderată a indicilor, 0..100. */
  score: number
}

export interface Session {
  id: string
  name: string
  startedAt: string
  endedAt: string | null
  isOpen: boolean
  logCount: number
}

export interface Leaderboard {
  rows: LeaderboardRow[]
  partyAlcoholGrams: number
  partyTotalDrinks: number
  partyCurrentAlcoholGrams: number
  eliminationGramsPerHour: number
  /** Pentru ce moment s-au calculat cifrele din corp — se învechesc singure. */
  asOf: string
  /** Seara afișată. null = pe tot teambuilding-ul. */
  session: Session | null
  sessions: Session[]
}

export interface CategoryWinner {
  category: string
  participantId: string
  name: string
  value: number
  sessionName: string | null
}

export interface SessionStanding {
  participantId: string
  name: string
  position: number
  score: number
  alcoholGrams: number
  totalDrinks: number
}

export interface SessionResult {
  session: Session
  standings: SessionStanding[]
  winners: CategoryWinner[]
}

export interface RetrospectiveRow {
  participantId: string
  name: string
  totalPoints: number
  sessionsAttended: number
  bestSessionScore: number
  categoryWins: number
  alcoholGrams: number
  totalDrinks: number
  scoreBySession: Record<string, number>
}

export interface Retrospective {
  sessions: SessionResult[]
  rows: RetrospectiveRow[]
  overallWinners: CategoryWinner[]
  partyAlcoholGrams: number
  partyTotalDrinks: number
}

export interface ProfileDrinkRow {
  drinkId: string
  name: string
  category: DrinkCategory
  servings: number
  alcoholGrams: number
}

/** Un punct de pe curba alcoolemiei. */
export interface AlcoholSample {
  at: string
  grams: number
}

export interface ParticipantProfile {
  participantId: string
  name: string
  joinedAt: string
  stats: LeaderboardRow
  participantCount: number
  rankByTotal: number
  rankByCurrent: number
  rankByScore: number
  firstDrinkAt: string | null
  eliminationGramsPerHour: number
  asOf: string
  favourites: ProfileDrinkRow[]
  curve: AlcoholSample[]
  recentLogs: LogEntry[]
  ballotTop: string[]
}

/** Cine sunt eu, în ce petrecere — ținut în localStorage ca să nu reintru la fiecare refresh. */
export interface Identity {
  partyCode: string
  participantId: string
  participantName: string
}
