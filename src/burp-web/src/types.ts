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
  createdAt: string
  participants: Participant[]
  drinks: Drink[]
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
  alcoholGrams: number
  standardUnits: number
  lastDrinkAt: string | null
}

export interface Leaderboard {
  rows: LeaderboardRow[]
  partyAlcoholGrams: number
  partyTotalDrinks: number
}

/** Cine sunt eu, în ce petrecere — ținut în localStorage ca să nu reintru la fiecare refresh. */
export interface Identity {
  partyCode: string
  participantId: string
  participantName: string
}
