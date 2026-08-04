import { useState } from 'react'
import { CATEGORY_EMOJI, CATEGORY_LABEL } from '../types'
import type { Party, Ranking } from '../types'

type Mode = 'borda' | 'frequency'

interface Props {
  party: Party
  ranking: Ranking | null
}

/**
 * Clasamentul final al băuturilor, în cele două moduri cerute:
 *  - Borda: contează pe ce loc a fost pusă în fiecare top
 *  - Frecvență: contează doar câți au inclus-o, indiferent de loc
 * Primele N (setabil) sunt „se cumpără sigur”; restul e lista de rezervă.
 */
export function ShoppingTab({ party, ranking }: Props) {
  const [mode, setMode] = useState<Mode>('borda')

  if (!ranking) return <div className="empty">Se calculează…</div>

  const rows = [...ranking.rows].sort((a, b) =>
    mode === 'borda'
      ? a.positionByBorda - b.positionByBorda
      : a.positionByFrequency - b.positionByFrequency,
  )

  const position = (r: typeof rows[number]) =>
    mode === 'borda' ? r.positionByBorda : r.positionByFrequency
  const guaranteed = (r: typeof rows[number]) =>
    mode === 'borda' ? r.guaranteedByBorda : r.guaranteedByFrequency

  const voted = rows.filter(r => r.voteCount > 0)
  const maxPoints = Math.max(1, ...rows.map(r => (mode === 'borda' ? r.bordaPoints : r.voteCount)))

  // Merită semnalat: în cele două moduri iese altă listă de cumpărături.
  const bordaSet = rows.filter(r => r.guaranteedByBorda).map(r => r.drinkId).sort().join()
  const freqSet = rows.filter(r => r.guaranteedByFrequency).map(r => r.drinkId).sort().join()
  const modesDisagree = bordaSet !== freqSet

  return (
    <>
      <div className="card">
        <h2>Lista de cumpărături</h2>
        <p className="hint">
          Primele <strong>{ranking.guaranteedPicks}</strong> se cumpără sigur.
          Restul, în ordinea asta, dacă mai e buget.
        </p>
        <div className="segmented">
          <button data-active={mode === 'borda'} onClick={() => setMode('borda')}>
            După punctaj
          </button>
          <button data-active={mode === 'frequency'} onClick={() => setMode('frequency')}>
            După nr. de voturi
          </button>
        </div>
        <p className="hint" style={{ margin: '10px 0 0' }}>
          {mode === 'borda'
            ? `Locul contează: locul 1 dintr-un top aduce ${ranking.maxBallotLength || 0} puncte, locul 2 unul mai puțin ș.a.m.d.`
            : 'Contează doar de câți oameni a fost pusă în top, indiferent pe ce loc.'}
        </p>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="value">{ranking.ballotsSubmitted}/{ranking.participantCount}</div>
          <div className="label">topuri depuse</div>
        </div>
        <div className="stat">
          <div className="value">{voted.length}</div>
          <div className="label">băuturi votate</div>
        </div>
        <div className="stat">
          <div className="value">{ranking.guaranteedPicks}</div>
          <div className="label">se cumpără sigur</div>
        </div>
      </div>

      {ranking.ballotsSubmitted === 0 && (
        <div className="empty">Încă n-a votat nimeni. Treci pe „Vot” și începe tu.</div>
      )}

      {modesDisagree && ranking.ballotsSubmitted > 0 && (
        <div className="card" style={{ borderColor: 'var(--accent-dim)' }}>
          <p className="hint" style={{ margin: 0 }}>
            ⚠️ Cele două moduri dau top {ranking.guaranteedPicks} diferit — comutați și decideți împreună.
          </p>
        </div>
      )}

      <div className="list">
        {rows.filter(r => r.voteCount > 0).map(r => {
          const score = mode === 'borda' ? r.bordaPoints : r.voteCount
          return (
            <div key={r.drinkId} className={`item ${guaranteed(r) ? 'highlight' : ''}`}>
              <div className={`rank-num ${guaranteed(r) ? 'top' : ''}`}>{position(r)}</div>
              <div className="grow">
                <div className="row spread">
                  <span className="name">{CATEGORY_EMOJI[r.category]} {r.name}</span>
                  {guaranteed(r) && <span className="pill win">se cumpără</span>}
                </div>
                <div className="meta">
                  {mode === 'borda'
                    ? `${r.bordaPoints} puncte · ${r.voteCount} ${r.voteCount === 1 ? 'vot' : 'voturi'}`
                    : `${r.voteCount} ${r.voteCount === 1 ? 'vot' : 'voturi'} · ${r.bordaPoints} puncte`}
                  {r.averageRank !== null && ` · loc mediu ${r.averageRank}`}
                  {' · '}{CATEGORY_LABEL[r.category]} {r.abvPercent}%
                </div>
                <div className="bar"><div style={{ width: `${(score / maxPoints) * 100}%` }} /></div>
              </div>
            </div>
          )
        })}
      </div>

      {voted.length < party.drinks.length && voted.length > 0 && (
        <p className="hint" style={{ marginTop: 14, textAlign: 'center' }}>
          {party.drinks.length - voted.length} băuturi din catalog n-au primit niciun vot.
        </p>
      )}
    </>
  )
}
