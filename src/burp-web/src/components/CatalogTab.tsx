import { useState } from 'react'
import { api } from '../api'
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, DEFAULT_SERVING_ML } from '../types'
import type { DrinkCategory, Identity, Party } from '../types'

interface Props {
  identity: Identity
  party: Party
  onChanged: () => void
  onLeave: () => void
}

/** Catalogul petrecerii + setări. De aici se corectează procentajele reale de pe sticle. */
export function CatalogTab({ identity, party, onChanged, onLeave }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<DrinkCategory>('Beer')
  const [abv, setAbv] = useState(5)
  const [ml, setMl] = useState(DEFAULT_SERVING_ML.Beer)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [picks, setPicks] = useState(party.guaranteedPicks)

  function pickCategory(c: DrinkCategory) {
    setCategory(c)
    setMl(DEFAULT_SERVING_ML[c])
  }

  async function add() {
    if (!name.trim()) return setError('Scrie numele băuturii.')
    setBusy(true)
    setError(null)
    try {
      await api.addDrink(identity.partyCode, {
        name: name.trim(), category, abvPercent: abv, defaultServingMl: ml,
      })
      setName('')
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut adăuga băutura.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string, drinkName: string) {
    if (!confirm(`Ștergi „${drinkName}”? Dispare din topuri și din consumațiile înregistrate.`)) return
    try {
      await api.deleteDrink(identity.partyCode, id)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nu am putut șterge.')
    }
  }

  async function savePicks(value: number) {
    setPicks(value)
    try {
      await api.setGuaranteedPicks(identity.partyCode, value)
      onChanged()
    } catch { /* rămâne valoarea veche pe server, se vede la următorul refresh */ }
  }

  async function shareLink() {
    const url = `${location.origin}/p/${party.code}`
    try {
      if (navigator.share) await navigator.share({ title: `Burp — ${party.name}`, url })
      else await navigator.clipboard.writeText(url)
    } catch { /* utilizatorul a anulat share-ul */ }
  }

  return (
    <>
      <div className="card">
        <h2>{party.name}</h2>
        <p className="hint">
          Cod: <strong>{party.code}</strong> · {party.participants.length}{' '}
          {party.participants.length === 1 ? 'participant' : 'participanți'}
        </p>
        <div className="row">
          <button className="btn grow" onClick={shareLink}>Trimite linkul</button>
          <button className="btn ghost danger" onClick={onLeave}>Ies</button>
        </div>
      </div>

      <div className="card">
        <h2>Câte se cumpără sigur</h2>
        <p className="hint">Primele atâtea din clasamentul final intră automat pe lista de cumpărături.</p>
        <input
          type="number" min={1} max={20}
          value={picks}
          onChange={e => savePicks(Math.min(20, Math.max(1, Number(e.target.value))))}
        />
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="card">
        <h2>Adaugă o băutură</h2>
        <p className="hint">Procentajul se ia de pe sticlă — din el se calculează tot clasamentul de alcool.</p>

        <label className="field">
          <span>Nume</span>
          <input
            type="text" maxLength={60} placeholder="Ciuc Radler"
            value={name} onChange={e => setName(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Categorie</span>
          <select value={category} onChange={e => pickCategory(e.target.value as DrinkCategory)}>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{CATEGORY_EMOJI[c]} {CATEGORY_LABEL[c]}</option>
            ))}
          </select>
        </label>

        <div className="row">
          <label className="field grow">
            <span>Alcool %</span>
            <input
              type="number" min={0} max={100} step={0.1}
              value={abv} onChange={e => setAbv(Number(e.target.value))}
            />
          </label>
          <label className="field grow">
            <span>Porție (ml)</span>
            <input
              type="number" min={1} max={5000}
              value={ml} onChange={e => setMl(Number(e.target.value))}
            />
          </label>
        </div>

        <button className="btn primary block" disabled={busy} onClick={add}>
          {busy ? 'Adaug…' : 'Adaugă în catalog'}
        </button>
      </div>

      <div className="card">
        <h2>Catalogul ({party.drinks.length})</h2>
        <p className="hint">Apasă pe o băutură ca să-i corectezi procentajul sau porția.</p>
        <div className="list">
          {party.drinks.map(d => (
            <div key={d.id}>
              <div className="item">
                <div
                  className="grow"
                  onClick={() => setEditingId(editingId === d.id ? null : d.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="name">{CATEGORY_EMOJI[d.category]} {d.name}</div>
                  <div className="meta">
                    {CATEGORY_LABEL[d.category]} · {d.abvPercent}% · {d.defaultServingMl} ml
                  </div>
                </div>
                <button className="icon-btn" onClick={() => remove(d.id, d.name)} aria-label="Șterge">✕</button>
              </div>
              {editingId === d.id && (
                <EditDrink
                  code={identity.partyCode}
                  drink={d}
                  onDone={() => { setEditingId(null); onChanged() }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Cine e în petrecere</h2>
        <div className="list">
          {party.participants.map(p => (
            <div key={p.id} className="item">
              <div className="grow">
                <div className="name">
                  {p.name}{p.id === identity.participantId && ' (tu)'}
                </div>
              </div>
              <span className={`pill ${p.hasVoted ? 'win' : ''}`}>
                {p.hasVoted ? 'a votat' : 'n-a votat'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function EditDrink({ code, drink, onDone }: {
  code: string
  drink: Party['drinks'][number]
  onDone: () => void
}) {
  const [abv, setAbv] = useState(drink.abvPercent)
  const [ml, setMl] = useState(drink.defaultServingMl)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await api.updateDrink(code, drink.id, {
        name: drink.name, category: drink.category, abvPercent: abv, defaultServingMl: ml,
      })
      onDone()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card" style={{ margin: '8px 0 0' }}>
      <div className="row">
        <label className="field grow">
          <span>Alcool %</span>
          <input type="number" min={0} max={100} step={0.1}
            value={abv} onChange={e => setAbv(Number(e.target.value))} />
        </label>
        <label className="field grow">
          <span>Porție (ml)</span>
          <input type="number" min={1} max={5000}
            value={ml} onChange={e => setMl(Number(e.target.value))} />
        </label>
      </div>
      <p className="hint" style={{ marginBottom: 10 }}>
        Consumațiile deja înregistrate rămân cu valorile vechi — se schimbă doar de acum înainte.
      </p>
      <button className="btn primary block sm" disabled={saving} onClick={save}>
        {saving ? 'Salvez…' : 'Salvează'}
      </button>
    </div>
  )
}
