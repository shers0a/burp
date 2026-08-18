import { useCallback, useEffect, useState } from 'react'
import { clearIdentity, loadIdentity, saveIdentity } from './api'
import { Home } from './components/Home'
import { PartyView } from './components/PartyView'
import { applyTheme, loadTheme, nextTheme } from './theme'
import type { Theme } from './theme'
import type { Identity } from './types'

/** Codul dintr-un link de invitație: /p/ABC12 */
function codeFromUrl(): string | undefined {
  const match = location.pathname.match(/^\/p\/([A-Za-z0-9]{4,10})\/?$/)
  return match?.[1].toUpperCase()
}

export default function App() {
  const [identity, setIdentity] = useState<Identity | null>(() => {
    const stored = loadIdentity()
    const linkCode = codeFromUrl()
    // Un link către altă petrecere are prioritate față de sesiunea salvată.
    if (stored && linkCode && stored.partyCode !== linkCode) return null
    return stored
  })

  const [theme, setTheme] = useState<Theme>(loadTheme)
  useEffect(() => { applyTheme(theme) }, [theme])
  const cycleTheme = useCallback(() => setTheme(t => nextTheme(t)), [])

  // URL-ul urmează petrecerea curentă, ca butonul „înapoi” și share-ul să aibă sens.
  useEffect(() => {
    const target = identity ? `/p/${identity.partyCode}` : '/'
    if (location.pathname !== target) history.replaceState(null, '', target)
  }, [identity])

  const enter = useCallback((partyCode: string, participantId: string, participantName: string) => {
    const next = { partyCode, participantId, participantName }
    saveIdentity(next)
    setIdentity(next)
  }, [])

  const leave = useCallback(() => {
    clearIdentity()
    setIdentity(null)
  }, [])

  return identity
    ? <PartyView identity={identity} onLeave={leave} theme={theme} onCycleTheme={cycleTheme} />
    : <Home initialCode={codeFromUrl()} onReady={enter} theme={theme} onCycleTheme={cycleTheme} />
}
