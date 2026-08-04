import { useState } from 'react'
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL } from '../types'
import type { Identity, Leaderboard } from '../types'

type Metric = 'alcohol' | 'count'

interface Props {
  identity: Identity
  leaderboard: Leaderboard | null
}

const MEDALS = ['🥇', '🥈', '🥉']

/**
 * Clasamentul oamenilor. Două criterii, pentru că nu e același lucru:
 * cine a băut cele mai multe pahare vs. cine a băut cel mai mult alcool.
 */
export function LeaderboardTab({ identity, leaderboard }: Props) {
  const [metric, setMetric] = useState<Metric>('alcohol')

  if (!leaderboard) return <div className="empty">Se calculează…</div>

  const rows = [...leaderboard.rows].sort((a, b) =>
    metric === 'alcohol'
      ? b.alcoholGrams - a.alcoholGrams || b.totalDrinks - a.totalDrinks
      : b.totalDrinks - a.totalDrinks || b.alcoholGrams - a.alcoholGrams,
  )

  const max = Math.max(1, ...rows.map(r => (metric === 'alcohol' ? r.alcoholGrams : r.totalDrinks)))
  const drinkers = rows.filter(r => r.totalDrinks > 0)

  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="value">{leaderboard.partyTotalDrinks}</div>
          <div className="label">băuturi în total</div>
        </div>
        <div className="stat">
          <div className="value">{leaderboard.partyAlcoholGrams.toFixed(0)} g</div>
          <div className="label">alcool pur</div>
        </div>
        <div className="stat">
          <div className="value">{(leaderboard.partyAlcoholGrams / 10).toFixed(0)}</div>
          <div className="label">unități standard</div>
        </div>
      </div>

      <div className="card">
        <h2>Clasament</h2>
        <p className="hint">
          O unitate standard = 10 g alcool pur, adică o halbă de bere sau un shot de vodcă.
        </p>
        <div className="segmented">
          <button data-active={metric === 'alcohol'} onClick={() => setMetric('alcohol')}>
            După alcool
          </button>
          <button data-active={metric === 'count'} onClick={() => setMetric('count')}>
            După nr. de băuturi
          </button>
        </div>
      </div>

      {drinkers.length === 0 ? (
        <div className="empty">Încă n-a băut nimeni nimic.<br />Suspect de cuminți.</div>
      ) : (
        <div className="list">
          {rows.map((r, i) => {
            const score = metric === 'alcohol' ? r.alcoholGrams : r.totalDrinks
            const isMe = r.participantId === identity.participantId
            return (
              <div key={r.participantId} className={`item ${isMe ? 'highlight' : ''}`}>
                <div className="medal">{r.totalDrinks > 0 && i < 3 ? MEDALS[i] : i + 1}</div>
                <div className="grow">
                  <div className="row spread">
                    <span className="name">{r.name}{isMe && ' (tu)'}</span>
                    <span className="pill">
                      {metric === 'alcohol'
                        ? `${r.alcoholGrams.toFixed(1)} g · ${r.standardUnits.toFixed(1)} u`
                        : `${r.totalDrinks} băuturi`}
                    </span>
                  </div>
                  <div className="meta">
                    {CATEGORIES
                      .filter(c => (r.countByCategory[c] ?? 0) > 0)
                      .map(c => `${CATEGORY_EMOJI[c]} ${r.countByCategory[c]} ${CATEGORY_LABEL[c].toLowerCase()}`)
                      .join(' · ') || 'nimic încă'}
                    {r.totalMl > 0 && ` · ${(r.totalMl / 1000).toFixed(2)} l în total`}
                  </div>
                  <div className="bar"><div style={{ width: `${(score / max) * 100}%` }} /></div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
