import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { CATEGORY_EMOJI, CATEGORY_LABEL } from '../types'
import type { Drink, Identity, Party } from '../types'

interface Props {
  identity: Identity
  party: Party
  onSaved: () => void
}

/**
 * Topul personal. Fără drag & drop: pe telefon, cu mâna nesigură, săgețile sus/jos
 * sunt mult mai fiabile decât să tragi de rânduri.
 */
export function VoteTab({ identity, party, onSaved }: Props) {
  const [picked, setPicked] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const drinksById = useMemo(
    () => new Map(party.drinks.map(d => [d.id, d])),
    [party.drinks],
  )

  useEffect(() => {
    api.getBallot(identity.partyCode, identity.participantId)
      .then(b => setPicked(b.drinkIds))
      .catch(() => { /* topul rămâne gol, îl poate reface */ })
      .finally(() => setLoaded(true))
  }, [identity.partyCode, identity.participantId])

  // O băutură ștearsă din catalog de altcineva nu trebuie să rămână agățată în topul meu.
  useEffect(() => {
    setPicked(prev => {
      const cleaned = prev.filter(id => drinksById.has(id))
      return cleaned.length === prev.length ? prev : cleaned
    })
  }, [drinksById])

  const available = party.drinks.filter(d => !picked.includes(d.id))

  function add(drink: Drink) {
    setPicked(p => [...p, drink.id])
    setDirty(true)
  }

  function remove(id: string) {
    setPicked(p => p.filter(x => x !== id))
    setDirty(true)
  }

  function move(index: number, delta: number) {
    setPicked(p => {
      const next = [...p]
      const target = index + delta
      if (target < 0 || target >= next.length) return p
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setDirty(true)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await api.saveBallot(identity.partyCode, identity.participantId, picked)
      setDirty(false)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut salva topul.')
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) return <div className="empty">Se încarcă topul tău…</div>

  const voted = party.participants.filter(p => p.hasVoted).length

  return (
    <>
      <div className="card">
        <h2>Topul tău</h2>
        <p className="hint">
          Pune băuturile în ordinea în care le vrei — prima e preferata ta.
          Din toate topurile iese lista finală de cumpărături.
        </p>
        <div className="row spread">
          <span className="pill">{voted} din {party.participants.length} au votat</span>
          <button className="btn primary sm" disabled={!dirty || saving} onClick={save}>
            {saving ? 'Salvez…' : dirty ? 'Salvează topul' : 'Salvat ✓'}
          </button>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      {picked.length === 0 ? (
        <div className="empty">Topul tău e gol. Alege de mai jos.</div>
      ) : (
        <div className="list" style={{ marginBottom: 18 }}>
          {picked.map((id, i) => {
            const d = drinksById.get(id)
            if (!d) return null
            return (
              <div key={id} className={`item ${i < party.guaranteedPicks ? 'highlight' : ''}`}>
                <div className={`rank-num ${i < party.guaranteedPicks ? 'top' : ''}`}>{i + 1}</div>
                <div className="grow">
                  <div className="name">{CATEGORY_EMOJI[d.category]} {d.name}</div>
                  <div className="meta">{CATEGORY_LABEL[d.category]} · {d.abvPercent}%</div>
                </div>
                <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Mai sus">↑</button>
                <button className="icon-btn" disabled={i === picked.length - 1} onClick={() => move(i, 1)} aria-label="Mai jos">↓</button>
                <button className="icon-btn" onClick={() => remove(id)} aria-label="Scoate">✕</button>
              </div>
            )
          })}
        </div>
      )}

      {available.length > 0 && (
        <div className="card">
          <h2>Adaugă în top</h2>
          <p className="hint">Ce nu pui în top nu primește niciun punct.</p>
          <div className="quick-grid">
            {available.map(d => (
              <button key={d.id} className="quick" onClick={() => add(d)}>
                <span className="emoji">{CATEGORY_EMOJI[d.category]}</span>
                <span className="label">{d.name}</span>
                <span className="sub">{d.abvPercent}%</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {dirty && (
        <button className="btn primary block" disabled={saving} onClick={save}>
          {saving ? 'Salvez…' : 'Salvează topul'}
        </button>
      )}
    </>
  )
}
