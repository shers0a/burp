import { useState } from 'react'
import { api } from '../api'
import { CATEGORY_EMOJI } from '../types'
import type { Drink, Identity, LogEntry, Party } from '../types'

interface Props {
  identity: Identity
  party: Party
  logs: LogEntry[]
  onLogged: () => void
  onToast: (message: string) => void
  onOpenProfile: (participantId: string) => void
}

/** Un pahar = un tap. Ce am băut eu se poate șterge dacă am dat greșit. */
export function TrackTab({ identity, party, logs, onLogged, onToast, onOpenProfile }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [customFor, setCustomFor] = useState<Drink | null>(null)
  const [customMl, setCustomMl] = useState(0)
  const [customServings, setCustomServings] = useState(1)

  async function log(drink: Drink, servings = 1, ml?: number) {
    setBusyId(drink.id)
    setError(null)
    try {
      await api.logDrink(identity.partyCode, identity.participantId, drink.id, servings, ml)
      const grams = servings * (ml ?? drink.defaultServingMl) * (drink.abvPercent / 100) * 0.789
      onToast(`${CATEGORY_EMOJI[drink.category]} ${drink.name} · +${grams.toFixed(1)} g alcool`)
      onLogged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut înregistra.')
    } finally {
      setBusyId(null)
    }
  }

  async function remove(id: string) {
    try {
      await api.deleteLog(identity.partyCode, id)
      onLogged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut șterge.')
    }
  }

  const myLogs = logs.filter(l => l.participantId === identity.participantId)
  const myGrams = myLogs.reduce((s, l) => s + l.alcoholGrams, 0)
  const myDrinks = myLogs.reduce((s, l) => s + l.servings, 0)

  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="value">{myDrinks}</div>
          <div className="label">băuturi</div>
        </div>
        <div className="stat">
          <div className="value">{myGrams.toFixed(0)} g</div>
          <div className="label">alcool pur</div>
        </div>
        <div className="stat">
          <div className="value">{(myGrams / 10).toFixed(1)}</div>
          <div className="label">unități</div>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="card">
        <h2>Am băut acum</h2>
        <p className="hint">
          Un tap = o porție, cu volumul standard al băuturii.
          Pentru altă cantitate, folosește „Alt volum” mai jos.
        </p>
        <div className="quick-grid">
          {party.drinks.map(d => (
            <button
              key={d.id}
              className="quick"
              disabled={busyId === d.id}
              onClick={() => log(d)}
            >
              <span className="emoji">{CATEGORY_EMOJI[d.category]}</span>
              <span className="label">{d.name}</span>
              <span className="sub">{d.defaultServingMl} ml · {d.abvPercent}%</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Alt volum</h2>
        <p className="hint">Pentru când halba e de 400 ml, nu de 500, sau când dai trei shoturi deodată.</p>
        <label className="field">
          <span>Băutura</span>
          <select
            value={customFor?.id ?? ''}
            onChange={e => {
              const d = party.drinks.find(x => x.id === e.target.value) ?? null
              setCustomFor(d)
              setCustomMl(d?.defaultServingMl ?? 0)
              setCustomServings(1)
            }}
          >
            <option value="">— alege —</option>
            {party.drinks.map(d => (
              <option key={d.id} value={d.id}>{d.name} ({d.abvPercent}%)</option>
            ))}
          </select>
        </label>

        {customFor && (
          <>
            <div className="row">
              <label className="field grow">
                <span>ml per porție</span>
                <input
                  type="number" min={1} max={5000}
                  value={customMl}
                  onChange={e => setCustomMl(Number(e.target.value))}
                />
              </label>
              <label className="field grow">
                <span>câte porții</span>
                <input
                  type="number" min={1} max={50}
                  value={customServings}
                  onChange={e => setCustomServings(Number(e.target.value))}
                />
              </label>
            </div>
            <button
              className="btn primary block"
              disabled={busyId === customFor.id || customMl < 1 || customServings < 1}
              onClick={() => log(customFor, customServings, customMl)}
            >
              Adaugă · {(customServings * customMl * (customFor.abvPercent / 100) * 0.789).toFixed(1)} g alcool
            </button>
          </>
        )}
      </div>

      <div className="card">
        <h2>Ce am băut eu</h2>
        {myLogs.length === 0 ? (
          <p className="hint" style={{ margin: 0 }}>Încă nimic. Sănătate!</p>
        ) : (
          <div className="list">
            {myLogs.slice(0, 20).map(l => (
              <div key={l.id} className="item">
                <div className="grow">
                  <div className="name">
                    {CATEGORY_EMOJI[l.category]} {l.drinkName}
                    {l.servings > 1 && ` ×${l.servings}`}
                  </div>
                  <div className="meta">
                    {l.servings * l.servingMl} ml · {l.abvPercent}% · {l.alcoholGrams.toFixed(1)} g ·{' '}
                    {new Date(l.loggedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <button className="icon-btn" onClick={() => remove(l.id)} aria-label="Șterge">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Toată lumea, live</h2>
        {logs.length === 0 ? (
          <p className="hint" style={{ margin: 0 }}>Nimeni n-a băut nimic încă.</p>
        ) : (
          <div className="list">
            {logs.slice(0, 15).map(l => (
              <button
                key={l.id}
                className="item tappable"
                onClick={() => onOpenProfile(l.participantId)}
              >
                <div className="grow">
                  <div className="name">
                    <strong>{l.participantName}</strong> — {CATEGORY_EMOJI[l.category]} {l.drinkName}
                    {l.servings > 1 && ` ×${l.servings}`}
                  </div>
                  <div className="meta">
                    {new Date(l.loggedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                    {' · '}{l.alcoholGrams.toFixed(1)} g
                  </div>
                </div>
                <span className="chev">›</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
