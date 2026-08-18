import { useCallback, useEffect, useRef, useState } from 'react'
import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr'
import { api } from './api'
import type { Scope } from './api'
import type { Leaderboard, LogEntry, Party, Ranking } from './types'

type ConnectionState = 'connecting' | 'live' | 'offline'

/**
 * Ține datele petrecerii sincronizate: le încarcă o dată, apoi reîncarcă exact bucata
 * anunțată de SignalR. Dacă websocket-ul pică (net prost la munte), trecem pe polling la
 * 10s ca aplicația să rămână utilizabilă, și revenim pe push când conexiunea se întoarce.
 */
export function useLiveParty(code: string | null, scope?: Scope) {
  // Obiectul scope se reconstruiește la fiecare render; cheia asta e ce ne interesează.
  const scopeKey = `${scope?.allTime ? 'all' : ''}|${scope?.sessionId ?? ''}`
  const [party, setParty] = useState<Party | null>(null)
  const [ranking, setRanking] = useState<Ranking | null>(null)
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [connection, setConnection] = useState<ConnectionState>('connecting')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshParty = useCallback(async () => {
    if (!code) return
    try {
      setParty(await api.getParty(code))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut încărca petrecerea.')
    }
  }, [code])

  const refreshRanking = useCallback(async () => {
    if (!code) return
    try { setRanking(await api.getRanking(code)) } catch { /* reîncercăm la următorul refresh */ }
  }, [code])

  const refreshConsumption = useCallback(async () => {
    if (!code) return
    const [allTime, sessionId] = scopeKey.split('|')
    try {
      const [lb, l] = await Promise.all([
        api.getLeaderboard(code, { allTime: allTime === 'all', sessionId: sessionId || null }),
        api.getLogs(code),
      ])
      setLeaderboard(lb)
      setLogs(l)
    } catch { /* reîncercăm la următorul refresh */ }
  }, [code, scopeKey])

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshParty(), refreshRanking(), refreshConsumption()])
  }, [refreshParty, refreshRanking, refreshConsumption])

  // Încărcarea inițială.
  useEffect(() => {
    if (!code) return
    setLoading(true)
    refreshAll().finally(() => setLoading(false))
  }, [code, refreshAll])

  // Refs ca handler-ele SignalR să vadă mereu ultimele funcții fără să reconstruim conexiunea.
  const handlers = useRef({ refreshParty, refreshRanking, refreshConsumption })
  handlers.current = { refreshParty, refreshRanking, refreshConsumption }

  useEffect(() => {
    if (!code) return

    const conn = new HubConnectionBuilder()
      .withUrl('/hub')
      .withAutomaticReconnect([0, 2000, 5000, 10000, 15000])
      .configureLogging(LogLevel.Warning)
      .build()

    conn.on('partyChanged', () => handlers.current.refreshParty())
    conn.on('drinksChanged', () => {
      handlers.current.refreshParty()
      handlers.current.refreshRanking()
    })
    conn.on('ballotsChanged', () => {
      handlers.current.refreshRanking()
      handlers.current.refreshParty()
    })
    conn.on('logsChanged', () => handlers.current.refreshConsumption())

    conn.onreconnecting(() => setConnection('connecting'))
    conn.onreconnected(async () => {
      setConnection('live')
      await conn.invoke('JoinParty', code)
      // Am putut pierde evenimente cât am fost deconectați.
      await Promise.all([
        handlers.current.refreshParty(),
        handlers.current.refreshRanking(),
        handlers.current.refreshConsumption(),
      ])
    })
    conn.onclose(() => setConnection('offline'))

    let cancelled = false
    conn.start()
      .then(() => conn.invoke('JoinParty', code))
      .then(() => { if (!cancelled) setConnection('live') })
      .catch(() => { if (!cancelled) setConnection('offline') })

    return () => {
      cancelled = true
      if (conn.state !== HubConnectionState.Disconnected) conn.stop()
    }
  }, [code])

  // Plasă de siguranță: cât timp nu suntem pe push, tragem datele periodic.
  useEffect(() => {
    if (!code || connection === 'live') return
    const id = setInterval(() => { refreshAll() }, 10_000)
    return () => clearInterval(id)
  }, [code, connection, refreshAll])

  // Alcoolul din sânge scade de la sine, fără ca nimeni să apese nimic — deci pentru
  // clasamentul „acum” nu există eveniment de așteptat. Îl reîmprospătăm pe ceas.
  useEffect(() => {
    if (!code) return
    const id = setInterval(() => { refreshConsumption() }, 60_000)
    return () => clearInterval(id)
  }, [code, refreshConsumption])

  return {
    party, ranking, leaderboard, logs,
    connection, error, loading,
    refreshAll, refreshParty, refreshRanking, refreshConsumption,
  }
}
