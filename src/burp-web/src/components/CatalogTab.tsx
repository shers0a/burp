import { useState } from 'react'
import { api } from '../api'
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, DEFAULT_SERVING_ML } from '../types'
import type { DrinkCategory, Identity, Party } from '../types'
import { STORES, productsByStore } from '../storeCatalog'
import type { Store } from '../storeCatalog'
import { formatClock, formatDay } from '../metrics'

interface Props {
  identity: Identity
  party: Party
  onChanged: () => void
  onLeave: () => void
  onOpenProfile: (participantId: string) => void
}

/** Catalogul petrecerii + setări. De aici se corectează procentajele reale de pe sticle. */
export function CatalogTab({ identity, party, onChanged, onLeave, onOpenProfile }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<DrinkCategory>('Beer')
  const [abv, setAbv] = useState(5)
  const [ml, setMl] = useState(DEFAULT_SERVING_ML.Beer)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [picks, setPicks] = useState(party.guaranteedPicks)
  const [burnRate, setBurnRate] = useState(party.eliminationGramsPerHour)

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

  async function saveBurnRate(value: number) {
    setBurnRate(value)
    try {
      await api.setEliminationRate(identity.partyCode, value)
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

      <div className="card">
        <h2>Cât de repede vă treziți</h2>
        <p className="hint">
          Cu ce debit presupunem că arde ficatul alcoolul, în g/h. Din asta iese clasamentul
          „cine e cel mai făcut acum”. Implicit 7 g/h — cam un adult de 70 kg. Se aplică la
          fel pentru toată lumea, ca diferențele să vină din băut, nu din greutate.
        </p>
        <input
          type="number" min={3} max={15} step={0.5}
          value={burnRate}
          onChange={e => saveBurnRate(Math.min(15, Math.max(3, Number(e.target.value))))}
        />
      </div>

      {error && <div className="banner error">{error}</div>}

      <SessionCard identity={identity} party={party} onChanged={onChanged} />

      <StorePicker
        identity={identity}
        existing={new Set(party.drinks.map(d => d.name.toLowerCase()))}
        onChanged={onChanged}
      />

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
        <p className="hint">Apasă pe cineva ca să-i vezi profilul — sunt publice, toate.</p>
        <div className="list">
          {party.participants.map(p => (
            <button key={p.id} className="item tappable" onClick={() => onOpenProfile(p.id)}>
              <div className="grow">
                <div className="name">
                  {p.name}{p.id === identity.participantId && ' (tu)'}
                </div>
              </div>
              <span className={`pill ${p.hasVoted ? 'win' : ''}`}>
                {p.hasVoted ? 'a votat' : 'n-a votat'}
              </span>
              <span className="chev">›</span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

/**
 * Serile. „Închide seara” e butonul care decide câștigătorul serii: din momentul ăla
 * cifrele rămân înghețate la ora închiderii, altfel s-ar duce toate spre zero până
 * dimineață și n-ar mai câștiga nimeni nimic.
 */
function SessionCard({ identity, party, onChanged }: {
  identity: Identity
  party: Party
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const active = party.activeSession

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    try { await action(); onChanged() } finally { setBusy(false) }
  }

  return (
    <div className="card">
      <h2>Serile</h2>
      <p className="hint">
        Clasamentele se dau pe seară. La final se închide seara, scorul rămâne înghețat, iar
        tab-ul <strong>Final</strong> adună toate serile într-un clasament al teambuilding-ului.
      </p>

      {active ? (
        <>
          <div className="row spread thin">
            <span>🔴 <strong>{active.name}</strong> — în desfășurare</span>
            <span className="pill">
              din {formatDay(active.startedAt)}, {formatClock(active.startedAt)}
            </span>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button
              className="btn primary grow"
              disabled={busy}
              onClick={() => {
                if (confirm(`Închizi „${active.name}”? Scorul rămâne înghețat la ora asta.`))
                  run(() => api.closeSession(identity.partyCode, active.id))
              }}
            >
              🔒 Închide seara
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="hint tight">
            {party.sessions.length === 0
              ? 'Prima seară pornește singură la prima consumație.'
              : 'Nicio seară deschisă acum.'}
          </p>
          <button
            className="btn primary block"
            style={{ marginTop: 10 }}
            disabled={busy}
            onClick={() => run(() => api.startSession(identity.partyCode))}
          >
            🔴 Începe o seară nouă
          </button>
        </>
      )}

      {party.sessions.length > 0 && (
        <div className="list flush" style={{ marginTop: 12 }}>
          {party.sessions.map(s => (
            <div key={s.id} className="row spread thin">
              <span>
                {s.isOpen ? '🔴' : '🔒'} {s.name}
                <span className="meta"> {formatDay(s.startedAt)} · {s.logCount} consumații</span>
              </span>
              <button
                className="btn ghost sm"
                onClick={async () => {
                  const name = prompt('Cum se numește seara?', s.name)
                  if (name?.trim()) await run(() => api.renameSession(identity.partyCode, s.id, name.trim()))
                }}
              >
                Redenumește
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Produse reale din sortimentul lanțurilor mari, ca să nu tastați 40 de procentaje de pe
 * sticle. Nu e stoc live — vezi comentariul din storeCatalog.ts.
 */
function StorePicker({ identity, existing, onChanged }: {
  identity: Identity
  existing: Set<string>
  onChanged: () => void
}) {
  const [store, setStore] = useState<Store>('Toate')
  const [busy, setBusy] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const products = productsByStore(store)

  async function add(name: string, category: DrinkCategory, abv: number, ml: number) {
    setBusy(name)
    try {
      await api.addDrink(identity.partyCode, {
        name, category, abvPercent: abv, defaultServingMl: ml,
      })
      onChanged()
    } catch { /* există deja sau a picat rețeaua; se vede la refresh */ } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card">
      <div className="row spread">
        <h2>Din magazin</h2>
        <button className="btn ghost sm" onClick={() => setOpen(o => !o)}>
          {open ? 'Ascunde' : 'Arată'}
        </button>
      </div>
      <p className="hint tight">
        Sortimentul obișnuit al lanțurilor, cu procentaje gata completate. Un tap și intră în
        catalog.
      </p>

      {open && (
        <>
          <div className="chips scroll" style={{ marginTop: 10 }}>
            {STORES.map(s => (
              <button key={s} data-active={s === store} onClick={() => setStore(s)}>
                {s === 'Toate' ? '🇷🇴 Peste tot' : s}
              </button>
            ))}
          </div>

          <p className="hint tight mt">
            {store === 'Toate'
              ? 'Mărci naționale — se găsesc în toate lanțurile.'
              : `Mărcile proprii ${store}, care există doar acolo.`}
          </p>

          <div className="quick-grid" style={{ marginTop: 10 }}>
            {products.map(p => {
              const already = existing.has(p.name.toLowerCase())
              return (
                <button
                  key={p.name}
                  className="quick"
                  data-added={already}
                  disabled={already || busy === p.name}
                  onClick={() => add(p.name, p.category, p.abv, p.ml)}
                >
                  <span className="emoji">{CATEGORY_EMOJI[p.category]}</span>
                  <span className="label">{p.name}</span>
                  <span className="sub">{already ? 'în catalog' : `${p.abv}% · ${p.ml} ml`}</span>
                </button>
              )
            })}
          </div>

          <p className="hint footnote">
            Nu e stoc live — n-am de unde să știu ce e pe raft diseară. Procentajele sunt cele
            uzuale ale produsului și mai diferă între loturi și variante; dacă vă interesează
            cifra exactă, luați-o de pe sticlă și corectați-o mai jos.
          </p>
        </>
      )}
    </div>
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
