import { useState } from 'react'
import { api } from '../api'
import { THEME_ICON, THEME_LABEL } from '../theme'
import type { Theme } from '../theme'

interface Props {
  /** Codul din URL, dacă cineva a intrat pe un link de invitație. */
  initialCode?: string
  onReady: (code: string, participantId: string, name: string) => void
  theme: Theme
  onCycleTheme: () => void
}

export function Home({ initialCode, onReady, theme, onCycleTheme }: Props) {
  const [mode, setMode] = useState<'join' | 'create'>(initialCode ? 'join' : 'join')
  const [code, setCode] = useState(initialCode ?? '')
  const [name, setName] = useState('')
  const [partyName, setPartyName] = useState('')
  const [picks, setPicks] = useState(3)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setError(null)
    if (!name.trim()) return setError('Scrie-ți numele.')

    setBusy(true)
    try {
      let partyCode = code.trim().toUpperCase()

      if (mode === 'create') {
        if (!partyName.trim()) { setBusy(false); return setError('Dă un nume petrecerii.') }
        partyCode = (await api.createParty(partyName.trim(), picks)).code
      } else if (!partyCode) {
        setBusy(false)
        return setError('Scrie codul petrecerii.')
      }

      const me = await api.join(partyCode, name.trim())
      onReady(partyCode, me.id, me.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ceva n-a mers.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <div className="screen">
        <div className="row spread" style={{ paddingTop: 10 }}>
          <span />
          <button className="icon-btn" onClick={onCycleTheme} aria-label={THEME_LABEL[theme]}
            title={THEME_LABEL[theme]}>
            {THEME_ICON[theme]}
          </button>
        </div>

        <div className="hero">
          <div className="logo">🍻</div>
          <h1>Burp</h1>
          <p>Votați ce se cumpără și țineți scorul<br />băuturilor. În timp real, de pe orice telefon.</p>
        </div>

        {error && <div className="banner error">{error}</div>}

        <div className="card">
          <div className="segmented" style={{ marginBottom: 14 }}>
            <button data-active={mode === 'join'} onClick={() => setMode('join')}>Intru la o petrecere</button>
            <button data-active={mode === 'create'} onClick={() => setMode('create')}>Fac una nouă</button>
          </div>

          {mode === 'join' ? (
            <label className="field">
              <span>Codul petrecerii</span>
              <input
                className="code-input"
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                maxLength={8}
                placeholder="•••••"
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
              />
            </label>
          ) : (
            <>
              <label className="field">
                <span>Numele petrecerii</span>
                <input
                  type="text"
                  placeholder="Teambuilding Brașov"
                  value={partyName}
                  onChange={e => setPartyName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Câte băuturi se cumpără sigur din top</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={picks}
                  onChange={e => setPicks(Number(e.target.value))}
                />
              </label>
            </>
          )}

          <div className="divider">și</div>

          <label className="field">
            <span>Cum te cheamă</span>
            <input
              type="text"
              placeholder="Andrei"
              maxLength={40}
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submit()}
            />
          </label>

          <button className="btn primary block" disabled={busy} onClick={submit}>
            {busy ? 'O secundă…' : mode === 'create' ? 'Creează petrecerea' : 'Intru'}
          </button>
        </div>

        <p className="hint" style={{ textAlign: 'center' }}>
          Intri cu același nume de pe alt telefon și îți regăsești contul.
        </p>
      </div>
    </div>
  )
}
