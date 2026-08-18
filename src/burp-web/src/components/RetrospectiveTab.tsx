import { useEffect, useState } from 'react'
import { api } from '../api'
import { categoryLabel, formatCategoryValue, formatClock, formatDay } from '../metrics'
import type { Identity, Retrospective } from '../types'

interface Props {
  identity: Identity
  onOpenProfile: (participantId: string) => void
}

const MEDALS = ['🥇', '🥈', '🥉']

/**
 * Clasamentul final al teambuilding-ului: fiecare seară dă un punctaj, iar punctajele se
 * adună. Se adună seri, nu se recalculează totul la un loc, pentru că metricile „de moment”
 * (cât are în sânge, vârful, rezistența) au sens doar înăuntrul unei seri — altfel toată
 * lumea ar avea zero a doua zi dimineață.
 */
export function RetrospectiveTab({ identity, onOpenProfile }: Props) {
  const [data, setData] = useState<Retrospective | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const r = await api.getRetrospective(identity.partyCode)
        if (!cancelled) { setData(r); setError(null) }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Nu am putut încărca retrospectiva.')
      }
    }
    load()
    const id = setInterval(load, 60_000)
    return () => { cancelled = true; clearInterval(id) }
  }, [identity.partyCode])

  if (error) return <div className="banner error">{error}</div>
  if (!data) return <div className="empty">Se calculează…</div>

  const played = data.rows.filter(r => r.sessionsAttended > 0)
  const max = Math.max(1e-9, ...data.rows.map(r => r.totalPoints))
  const sessions = data.sessions

  if (played.length === 0) {
    return (
      <div className="empty">
        Încă nu s-a încheiat nicio seară cu ceva de povestit.<br />
        Aici va apărea clasamentul final, după ce beți.
      </div>
    )
  }

  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="value">{sessions.length}</div>
          <div className="label">{sessions.length === 1 ? 'seară' : 'seri'}</div>
        </div>
        <div className="stat">
          <div className="value">{data.partyAlcoholGrams.toFixed(0)} g</div>
          <div className="label">alcool pur, total</div>
        </div>
        <div className="stat">
          <div className="value">{data.partyTotalDrinks}</div>
          <div className="label">băuturi în total</div>
        </div>
      </div>

      <div className="card">
        <h2>Clasament final</h2>
        <p className="hint tight">
          Punctele din fiecare seară, adunate. O seară valorează maximum 100 de puncte, luate
          de câștigătorul ei; restul iau proporțional. Cine lipsește o seară nu ia puncte din
          ea, dar nici nu pierde din celelalte.
        </p>
      </div>

      <div className="list">
        {played.map((r, i) => {
          const isMe = r.participantId === identity.participantId
          return (
            <button
              key={r.participantId}
              className={`item tappable ${isMe ? 'highlight' : ''}`}
              onClick={() => onOpenProfile(r.participantId)}
            >
              <div className="medal">{i < 3 ? MEDALS[i] : i + 1}</div>
              <div className="grow">
                <div className="row spread">
                  <span className="name">{r.name}{isMe && ' (tu)'}</span>
                  <span className={`pill ${i === 0 ? 'win' : ''}`}>{r.totalPoints.toFixed(0)} pct</span>
                </div>
                <div className="meta">
                  {r.sessionsAttended} {r.sessionsAttended === 1 ? 'seară' : 'seri'} ·{' '}
                  cea mai bună {r.bestSessionScore.toFixed(0)} pct
                  {r.categoryWins > 0 && ` · ${r.categoryWins} ${r.categoryWins === 1 ? 'categorie câștigată' : 'categorii câștigate'}`}
                  {' · '}{r.alcoholGrams.toFixed(0)} g în total
                </div>
                <div className="bar"><div style={{ width: `${(r.totalPoints / max) * 100}%` }} /></div>
                {sessions.length > 1 && (
                  <div className="spark">
                    {sessions.map(s => {
                      const score = r.scoreBySession[s.session.id]
                      return (
                        <div key={s.session.id} className="spark-col" title={s.session.name}>
                          <div
                            className="spark-bar"
                            data-empty={score === undefined}
                            style={{ height: `${score === undefined ? 2 : 2 + (score / 100) * 22}px` }}
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
              <span className="chev">›</span>
            </button>
          )
        })}
      </div>

      {data.overallWinners.length > 0 && (
        <div className="card">
          <h2>Recordurile teambuilding-ului</h2>
          <p className="hint tight">Cea mai bună seară a cuiva, pe fiecare categorie.</p>
          <div className="list flush">
            {data.overallWinners.map(w => (
              <div key={w.category} className="row spread thin" data-cat={w.category}>
                <span className="cat-name">{categoryLabel(w.category)}</span>
                <span>
                  <strong>{w.name}</strong>{' '}
                  <span className="pill">{formatCategoryValue(w.category, w.value)}</span>
                  {w.sessionName && <span className="meta"> {w.sessionName}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sessions.map(s => (
        <div key={s.session.id} className="card">
          <div className="row spread">
            <h2>{s.session.name}</h2>
            <span className={`pill ${s.session.isOpen ? 'live' : ''}`}>
              {s.session.isOpen ? 'în desfășurare' : 'închisă'}
            </span>
          </div>
          <p className="hint tight">
            {formatDay(s.session.startedAt)}, de la {formatClock(s.session.startedAt)}
            {s.session.endedAt && ` până la ${formatClock(s.session.endedAt)}`}
            {' · '}{s.session.logCount} {s.session.logCount === 1 ? 'consumație' : 'consumații'}
          </p>

          {s.standings.length === 0 ? (
            <p className="hint tight">N-a băut nimeni în seara asta.</p>
          ) : (
            <>
              <div className="list flush">
                {s.standings.slice(0, 5).map(st => (
                  <div key={st.participantId} className="row spread thin">
                    <span>
                      {st.position <= 3 ? MEDALS[st.position - 1] : `${st.position}.`} {st.name}
                    </span>
                    <span className="pill">{st.score.toFixed(0)} pct · {st.alcoholGrams.toFixed(0)} g</span>
                  </div>
                ))}
              </div>
              {s.winners.length > 0 && (
                <div className="badges">
                  {s.winners.map(w => (
                    <span key={w.category} className="badge">
                      {categoryLabel(w.category)}: <strong>{w.name}</strong>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ))}
    </>
  )
}
