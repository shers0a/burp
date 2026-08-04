import type {
  DrinkCategory, Drink, Identity, Leaderboard, LogEntry, Party, Ranking,
} from './types'

class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!res.ok) {
    // Backend-ul trimite { error } pe cazurile așteptate; altfel arătăm ceva generic.
    let message = `Eroare ${res.status}`
    try {
      const payload = await res.json()
      if (payload?.error) message = payload.error
    } catch {
      /* răspuns fără corp JSON */
    }
    throw new ApiError(res.status, message)
  }

  return res.status === 204 ? (undefined as T) : res.json()
}

export const api = {
  createParty: (name: string, guaranteedPicks: number) =>
    request<Party>('POST', '/parties', { name, guaranteedPicks }),

  getParty: (code: string) => request<Party>('GET', `/parties/${code}`),

  setGuaranteedPicks: (code: string, guaranteedPicks: number) =>
    request<Party>('PATCH', `/parties/${code}`, { name: null, guaranteedPicks }),

  join: (code: string, name: string) =>
    request<{ id: string; name: string }>('POST', `/parties/${code}/join`, { name }),

  addDrink: (code: string, d: {
    name: string; category: DrinkCategory; abvPercent: number; defaultServingMl: number
  }) => request<Drink>('POST', `/parties/${code}/drinks`, d),

  updateDrink: (code: string, id: string, d: {
    name: string; category: DrinkCategory; abvPercent: number; defaultServingMl: number
  }) => request<Drink>('PUT', `/parties/${code}/drinks/${id}`, d),

  deleteDrink: (code: string, id: string) =>
    request<void>('DELETE', `/parties/${code}/drinks/${id}`),

  getBallot: (code: string, participantId: string) =>
    request<{ drinkIds: string[] }>('GET', `/parties/${code}/ballot/${participantId}`),

  saveBallot: (code: string, participantId: string, drinkIds: string[]) =>
    request<{ drinkIds: string[] }>('PUT', `/parties/${code}/ballot/${participantId}`, { drinkIds }),

  getRanking: (code: string) => request<Ranking>('GET', `/parties/${code}/ranking`),

  getLogs: (code: string, limit = 60) =>
    request<LogEntry[]>('GET', `/parties/${code}/logs?limit=${limit}`),

  logDrink: (code: string, participantId: string, drinkId: string, servings: number, servingMl?: number) =>
    request<LogEntry>('POST', `/parties/${code}/logs`, { participantId, drinkId, servings, servingMl }),

  deleteLog: (code: string, id: string) =>
    request<void>('DELETE', `/parties/${code}/logs/${id}`),

  getLeaderboard: (code: string) => request<Leaderboard>('GET', `/parties/${code}/leaderboard`),
}

// ---- identitate locală ----

const STORAGE_KEY = 'burp.identity'

export function loadIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Identity) : null
  } catch {
    return null
  }
}

export function saveIdentity(identity: Identity) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(identity))
}

export function clearIdentity() {
  localStorage.removeItem(STORAGE_KEY)
}

export { ApiError }
