import { useEffect, useState } from 'react'
import { api } from '../api'
import { METRICS, formatAgo, formatClock, formatDuration } from '../metrics'
import { CATEGORY_EMOJI, CATEGORY_LABEL } from '../types'
import type { Identity, ParticipantProfile } from '../types'
import { AlcoholCurve } from './AlcoholCurve'

interface Props {
  identity: Identity
  participantId: string
  scopeSessionId: string | null
  allTime: boolean
  onClose: () => void
}

/**
 * Profilul cuiva. E public în interiorul petrecerii — oricine are codul îl deschide pe al
 * oricui, inclusiv topul votat. Cifrele din corp se învechesc singure (scad chiar dacă
 * nimeni nu mai bea), deci reîmprospătăm periodic cât timp e deschis.
 */
export function ProfileSheet({ identity, participantId, scopeSessionId, allTime, onClose }: Props) {
  const [profile, setProfile] = useState<ParticipantProfile | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const p = await api.getProfile(identity.partyCode, participantId,
          { sessionId: scopeSessionId, allTime })
        if (!cancelled) { setProfile(p); setError(null) }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Nu am putut încărca profilul.')
      }
    }

    load()
    const id = setInterval(load, 30_000)
    return () => { cancelled = true; clearInterval(id) }
  }, [identity.partyCode, participantId, scopeSessionId, allTime])

  // Escape închide, ca pe desktop să nu fii obligat să vânezi butonul.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const isMe = participantId === identity.participantId

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />

        {error && <div className="banner error">{error}</div>}
        {!profile && !error && <div className="empty">Se încarcă…</div>}

        {profile && (
          <>
            <header className="profile-head">
              <div className="avatar">{profile.name.slice(0, 2).toUpperCase()}</div>
              <div className="grow">
                <h2>{profile.name}{isMe && ' (tu)'}</h2>
                <div className="meta">
                  în petrecere de la {formatClock(profile.joinedAt)}
                  {profile.firstDrinkAt && ` · prima băutură la ${formatClock(profile.firstDrinkAt)}`}
                </div>
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Închide">✕</button>
            </header>

            <div className="stats">
              <Place label="acum" rank={profile.rankByCurrent} of={profile.participantCount} />
              <Place label="cât a băut" rank={profile.rankByTotal} of={profile.participantCount} />
              <Place label="scor" rank={profile.rankByScore} of={profile.participantCount} />
            </div>

            {profile.stats.totalDrinks === 0 ? (
              <div className="empty">N-a băut nimic încă.</div>
            ) : (
              <>
                <div className="card tinted" data-cat="current">
                  <h2>În corp acum</h2>
                  <AlcoholCurve curve={profile.curve} peakAt={profile.stats.peakAt} />

                  <div className="kv-grid">
                    <Kv
                      label="în sânge"
                      value={`${profile.stats.currentAlcoholGrams.toFixed(1)} g`}
                      note="absorbit, în circulație"
                      accent
                    />
                    <Kv
                      label="pe drum"
                      value={`${profile.stats.pendingAlcoholGrams.toFixed(1)} g`}
                      note="în stomac, urmează"
                    />
                    <Kv
                      label="vârf"
                      value={`${profile.stats.peakAlcoholGrams.toFixed(1)} g`}
                      note={profile.stats.peakAt ? `la ${formatClock(profile.stats.peakAt)}` : '—'}
                    />
                    <Kv
                      label="se trezește"
                      value={
                        profile.stats.minutesToSober === null
                          ? 'e treaz'
                          : `~${formatDuration(profile.stats.minutesToSober)}`
                      }
                      note={`la ${profile.eliminationGramsPerHour} g/h`}
                    />
                  </div>
                </div>

                <div className="card tinted" data-cat="alcohol">
                  <h2>Peste toată seara</h2>
                  <div className="kv-grid">
                    <Kv
                      label="băut în total"
                      value={`${profile.stats.alcoholGrams.toFixed(1)} g`}
                      note={`${profile.stats.standardUnits.toFixed(1)} unități standard`}
                    />
                    <Kv
                      label="pahare"
                      value={`${profile.stats.totalDrinks}`}
                      note={`${(profile.stats.totalMl / 1000).toFixed(2)} l de lichid`}
                    />
                    <Kv
                      label="ritm"
                      value={`${profile.stats.paceGramsPerHour.toFixed(1)} g/h`}
                      note="mediu, pe oră"
                    />
                    <Kv
                      label="expunere"
                      value={`${profile.stats.exposureGramHours.toFixed(0)} g·h`}
                      note="cât de beat, cât timp"
                    />
                    <Kv
                      label="rezistență"
                      value={`×${profile.stats.staminaRatio.toFixed(1)}`}
                      note="cât a dus / cât l-a lovit"
                    />
                    <Kv
                      label="diversitate"
                      value={`${profile.stats.distinctDrinks}`}
                      note="băuturi diferite"
                    />
                  </div>
                  <p className="hint tight mt">
                    Ultima băutură {formatAgo(profile.stats.lastDrinkAt) ?? '—'}.
                  </p>
                </div>

                <div className="card">
                  <h2>Pe categorii</h2>
                  <p className="hint tight">
                    Cât de aproape e de liderul fiecărei categorii. Din astea iese scorul.
                  </p>
                  <div className="weights mt">
                    {METRICS.filter(m => m.id !== 'score').map(m => {
                      const index = profile.stats.indices[m.id] ?? 0
                      return (
                        <div key={m.id} className="weight" data-cat={m.id}>
                          <span>{m.icon} {m.tab}</span>
                          <div className="bar"><div style={{ width: `${index * 100}%` }} /></div>
                          <span className="pill">{(index * 100).toFixed(0)}%</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="row spread thin mt">
                    <span>👑 Scor</span>
                    <span className="pill win">{profile.stats.score.toFixed(0)} pct</span>
                  </div>
                </div>

                {profile.favourites.length > 0 && (
                  <div className="card">
                    <h2>Ce bea</h2>
                    <div className="list flush">
                      {profile.favourites.map(f => (
                        <div key={f.drinkId} className="row spread thin">
                          <span>{CATEGORY_EMOJI[f.category]} {f.name}</span>
                          <span className="pill">
                            {f.servings}× · {f.alcoholGrams.toFixed(0)} g
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="card">
              <h2>Ce a votat</h2>
              {profile.ballotTop.length === 0 ? (
                <p className="hint tight">Încă n-a depus niciun top.</p>
              ) : (
                <ol className="ballot-list">
                  {profile.ballotTop.map((name, i) => (
                    <li key={`${name}-${i}`}><span className="rank-num">{i + 1}</span> {name}</li>
                  ))}
                </ol>
              )}
            </div>

            {profile.recentLogs.length > 0 && (
              <div className="card">
                <h2>Istoric</h2>
                <div className="list flush">
                  {profile.recentLogs.map(l => (
                    <div key={l.id} className="row spread thin">
                      <span>
                        {CATEGORY_EMOJI[l.category]} {l.drinkName}
                        {l.servings > 1 && ` ×${l.servings}`}
                        <span className="meta"> {CATEGORY_LABEL[l.category].toLowerCase()} · {l.abvPercent}%</span>
                      </span>
                      <span className="pill">{formatClock(l.loggedAt)} · {l.alcoholGrams.toFixed(0)} g</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Place({ label, rank, of }: { label: string; rank: number; of: number }) {
  return (
    <div className="stat">
      <div className="value">
        {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
      </div>
      <div className="label">{label} · din {of}</div>
    </div>
  )
}

function Kv({ label, value, note, accent }: {
  label: string; value: string; note: string; accent?: boolean
}) {
  return (
    <div className="kv">
      <div className="kv-label">{label}</div>
      <div className={`kv-value ${accent ? 'accent' : ''}`}>{value}</div>
      <div className="kv-note">{note}</div>
    </div>
  )
}
