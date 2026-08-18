import { useState } from 'react'
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL } from '../types'
import type { Identity, Leaderboard, LeaderboardRow, Session } from '../types'
import { METRICS, WEIGHTS, formatAgo, formatClock, formatDuration, metricById, sortRows } from '../metrics'
import type { MetricId } from '../metrics'

interface Props {
  identity: Identity
  leaderboard: Leaderboard | null
  allTime: boolean
  onScopeChange: (sessionId: string | null, allTime: boolean) => void
  onOpenProfile: (participantId: string) => void
}

const MEDALS = ['🥇', '🥈', '🥉']

/**
 * Clasamentul oamenilor, în șapte feluri, pe o seară. Seara contează: „cine e cel mai făcut”
 * calculat pe tot teambuilding-ul n-ar avea niciodată câștigător, pentru că dimineața se
 * trezesc toți și cifra ajunge la zero.
 */
export function LeaderboardTab({
  identity, leaderboard, allTime, onScopeChange, onOpenProfile,
}: Props) {
  const [metricId, setMetricId] = useState<MetricId>('score')

  if (!leaderboard) return <div className="empty">Se calculează…</div>

  const metric = metricById(metricId)
  const rows = sortRows(leaderboard.rows, metric)
  const drinkers = rows.filter(r => r.totalDrinks > 0)
  const max = Math.max(1e-9, ...rows.map(r => metric.value(r)))
  const podium = drinkers.slice(0, 3)
  const closed = leaderboard.session?.endedAt != null

  return (
    <>
      {leaderboard.sessions.length > 0 && (
        <SessionPicker
          sessions={leaderboard.sessions}
          current={leaderboard.session}
          allTime={allTime}
          onChange={onScopeChange}
        />
      )}

      {closed && leaderboard.session && (
        <div className="banner note">
          🔒 <strong>{leaderboard.session.name}</strong> e închisă — cifrele sunt înghețate la
          ora {formatClock(leaderboard.session.endedAt!)} și nu se mai schimbă.
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="value">{leaderboard.partyCurrentAlcoholGrams.toFixed(0)} g</div>
          <div className="label">{closed ? 'la închidere' : 'în grup acum'}</div>
        </div>
        <div className="stat">
          <div className="value">{leaderboard.partyAlcoholGrams.toFixed(0)} g</div>
          <div className="label">băut{allTime ? ' în total' : ' în seara asta'}</div>
        </div>
        <div className="stat">
          <div className="value">{(leaderboard.partyAlcoholGrams / 10).toFixed(0)}</div>
          <div className="label">unități standard</div>
        </div>
      </div>

      <div className="card tinted" data-cat={metricId}>
        <div className="chips">
          {METRICS.map(m => (
            <button
              key={m.id}
              data-cat={m.id}
              data-active={m.id === metricId}
              onClick={() => setMetricId(m.id)}
            >
              <span>{m.icon}</span> {m.tab}
            </button>
          ))}
        </div>
        <h2 className="mt">{metric.title}</h2>
        <p className="hint tight">{metric.hint}</p>
        {metricId === 'score' && <WeightsNote />}
      </div>

      {drinkers.length === 0 ? (
        <div className="empty">
          {allTime ? 'Încă n-a băut nimeni nimic.' : 'În seara asta n-a băut nimeni nimic.'}
          <br />Suspect de cuminți.
        </div>
      ) : (
        <>
          {podium.length >= 2 && (
            <Podium rows={podium} max={max} metric={metric} meId={identity.participantId}
              onOpen={onOpenProfile} cat={metricId} />
          )}

          <div className="list" data-cat={metricId}>
            {rows.map((r, i) => (
              <Row
                key={r.participantId}
                row={r}
                place={i + 1}
                share={metric.value(r) / max}
                label={metric.format(r)}
                metricId={metricId}
                isMe={r.participantId === identity.participantId}
                onOpen={() => onOpenProfile(r.participantId)}
              />
            ))}
          </div>
        </>
      )}

      <p className="hint footnote">
        Alcoolul din sânge e o estimare: se presupune că ficatul arde{' '}
        {leaderboard.eliminationGramsPerHour} g/h la toată lumea, la fel. Mâncarea, obișnuința
        și greutatea mută rezultatul serios — e o glumă între prieteni, nu un etilotest.
      </p>
    </>
  )
}

/** Ponderile scorului, în ordinea lor, ca să nu pară că punctajul iese din pălărie. */
function WeightsNote() {
  const ordered = METRICS.filter(m => m.id !== 'score')
    .sort((a, b) => (WEIGHTS[b.id] ?? 0) - (WEIGHTS[a.id] ?? 0))

  return (
    <details className="details">
      <summary>Cum se calculează</summary>
      <p className="hint tight">
        Fiecare categorie se raportează la liderul ei din seara asta, apoi se face media
        geometrică ponderată. Geometrică înseamnă că nu poți compensa o categorie slabă
        dominând alta: ca să conduci, trebuie să stai bine peste tot.
      </p>
      <div className="weights">
        {ordered.map(m => (
          <div key={m.id} className="weight" data-cat={m.id}>
            <span>{m.icon} {m.tab}</span>
            <div className="bar"><div style={{ width: `${(WEIGHTS[m.id] / 1.0) * 100}%` }} /></div>
            <span className="pill">×{WEIGHTS[m.id].toFixed(1)}</span>
          </div>
        ))}
      </div>
    </details>
  )
}

function SessionPicker({ sessions, current, allTime, onChange }: {
  sessions: Session[]
  current: Session | null
  allTime: boolean
  onChange: (sessionId: string | null, allTime: boolean) => void
}) {
  return (
    <div className="chips scroll">
      {sessions.map(s => (
        <button
          key={s.id}
          data-active={!allTime && current?.id === s.id}
          onClick={() => onChange(s.id, false)}
        >
          {s.isOpen ? '🔴' : '🔒'} {s.name}
        </button>
      ))}
      <button data-active={allTime} onClick={() => onChange(null, true)}>
        Σ Tot
      </button>
    </div>
  )
}

/** Primii trei, cu bare pe înălțime. Locul 1 în mijloc, ca pe podium. */
function Podium({ rows, max, metric, meId, onOpen, cat }: {
  rows: LeaderboardRow[]
  max: number
  metric: ReturnType<typeof metricById>
  meId: string
  onOpen: (id: string) => void
  cat: MetricId
}) {
  const order = rows.length >= 3 ? [rows[1], rows[0], rows[2]] : [rows[1], rows[0]]
  const places = rows.length >= 3 ? [2, 1, 3] : [2, 1]

  return (
    <div className="podium" data-cat={cat}>
      {order.map((r, i) => (
        <button key={r.participantId} className="podium-slot" onClick={() => onOpen(r.participantId)}>
          <div className="podium-medal">{MEDALS[places[i] - 1]}</div>
          <div className="podium-name">{r.name}{r.participantId === meId && ' (tu)'}</div>
          <div className="podium-value">{metric.format(r)}</div>
          <div
            className="podium-bar"
            data-place={places[i]}
            style={{ height: `${18 + (metric.value(r) / max) * 52}px` }}
          />
        </button>
      ))}
    </div>
  )
}

function Row({ row, place, share, label, metricId, isMe, onOpen }: {
  row: LeaderboardRow
  place: number
  share: number
  label: string
  metricId: MetricId
  isMe: boolean
  onOpen: () => void
}) {
  return (
    <button className={`item tappable ${isMe ? 'highlight' : ''}`} onClick={onOpen}>
      <div className="medal">{row.totalDrinks > 0 && place <= 3 ? MEDALS[place - 1] : place}</div>
      <div className="grow">
        <div className="row spread">
          <span className="name">{row.name}{isMe && ' (tu)'}</span>
          <span className={`pill ${place === 1 && row.totalDrinks > 0 ? 'win' : ''}`}>{label}</span>
        </div>
        <div className="meta">{rowMeta(row, metricId)}</div>
        <div className="bar"><div style={{ width: `${Math.max(share, 0) * 100}%` }} /></div>
      </div>
      <span className="chev">›</span>
    </button>
  )
}

/** Linia mică de sub nume — explică cifra din dreapta, altfel diferită la fiecare clasament. */
function rowMeta(row: LeaderboardRow, metricId: MetricId): string {
  if (row.totalDrinks === 0) return 'n-a băut nimic'

  const byCategory = CATEGORIES
    .filter(c => (row.countByCategory[c] ?? 0) > 0)
    .map(c => `${CATEGORY_EMOJI[c]} ${row.countByCategory[c]} ${CATEGORY_LABEL[c].toLowerCase()}`)
    .join(' · ')

  switch (metricId) {
    case 'current': {
      const parts: string[] = []
      if (row.pendingAlcoholGrams >= 0.5) parts.push(`încă ${row.pendingAlcoholGrams.toFixed(0)} g pe drum`)
      if (row.peakAlcoholGrams > row.currentAlcoholGrams + 0.5) {
        parts.push(`vârf ${row.peakAlcoholGrams.toFixed(0)} g`)
      }
      parts.push(row.minutesToSober === null ? 'e treaz' : `treaz în ~${formatDuration(row.minutesToSober)}`)
      const ago = formatAgo(row.lastDrinkAt)
      if (ago) parts.push(`ultima ${ago}`)
      return parts.join(' · ')
    }
    case 'score': {
      // Cele mai bune trei categorii ale lui — de acolo îi vine punctajul.
      const best = Object.entries(row.indices)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, v]) => {
          const m = METRICS.find(x => x.id === id)
          return `${m?.icon ?? ''} ${(v * 100).toFixed(0)}%`
        })
      return `cel mai bine la ${best.join(' · ')}`
    }
    case 'exposure':
      return `vârf ${row.peakAlcoholGrams.toFixed(0)} g · ${row.paceGramsPerHour.toFixed(1)} g/h`
    case 'stamina':
      return `${row.alcoholGrams.toFixed(0)} g băuți, vârf ${row.peakAlcoholGrams.toFixed(0)} g`
    case 'variety':
      return byCategory || 'nimic încă'
    case 'alcohol':
      return [byCategory, `${row.paceGramsPerHour.toFixed(1)} g/h`].filter(Boolean).join(' · ')
    default:
      return [byCategory, `${(row.totalMl / 1000).toFixed(2)} l`].filter(Boolean).join(' · ')
  }
}
