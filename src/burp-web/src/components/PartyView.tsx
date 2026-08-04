import { useEffect, useState } from 'react'
import { useLiveParty } from '../useLiveParty'
import { VoteTab } from './VoteTab'
import { ShoppingTab } from './ShoppingTab'
import { TrackTab } from './TrackTab'
import { LeaderboardTab } from './LeaderboardTab'
import { CatalogTab } from './CatalogTab'
import type { Identity } from '../types'

type Tab = 'vote' | 'shopping' | 'track' | 'leaderboard' | 'catalog'

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'vote', icon: '🗳️', label: 'Vot' },
  { id: 'shopping', icon: '🛒', label: 'Cumpărat' },
  { id: 'track', icon: '🍺', label: 'Bem' },
  { id: 'leaderboard', icon: '🏆', label: 'Clasament' },
  { id: 'catalog', icon: '⚙️', label: 'Băuturi' },
]

export function PartyView({ identity, onLeave }: { identity: Identity; onLeave: () => void }) {
  const [tab, setTab] = useState<Tab>('vote')
  const [toast, setToast] = useState<string | null>(null)

  const {
    party, ranking, leaderboard, logs, connection, error, loading,
    refreshParty, refreshRanking, refreshConsumption,
  } = useLiveParty(identity.partyCode)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast])

  if (loading && !party) {
    return <div className="app"><div className="empty" style={{ marginTop: 80 }}>Se încarcă…</div></div>
  }

  if (!party) {
    return (
      <div className="app">
        <div className="screen">
          <div className="banner error">{error ?? 'Petrecerea nu a putut fi încărcată.'}</div>
          <button className="btn block" onClick={onLeave}>Înapoi</button>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1>{party.name}</h1>
        <span className={`pill ${connection === 'live' ? 'live' : connection === 'offline' ? 'off' : ''}`}>
          {connection === 'live' ? 'live' : connection === 'connecting' ? '…' : 'offline'}
        </span>
        <span className="code-chip">{party.code}</span>
      </header>

      <main className="screen">
        {tab === 'vote' && (
          <VoteTab
            identity={identity}
            party={party}
            onSaved={() => { refreshRanking(); refreshParty() }}
          />
        )}
        {tab === 'shopping' && <ShoppingTab party={party} ranking={ranking} />}
        {tab === 'track' && (
          <TrackTab
            identity={identity}
            party={party}
            logs={logs}
            onLogged={refreshConsumption}
            onToast={setToast}
          />
        )}
        {tab === 'leaderboard' && <LeaderboardTab identity={identity} leaderboard={leaderboard} />}
        {tab === 'catalog' && (
          <CatalogTab
            identity={identity}
            party={party}
            onChanged={() => { refreshParty(); refreshRanking() }}
            onLeave={onLeave}
          />
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}

      <nav className="tabbar">
        {TABS.map(t => (
          <button key={t.id} data-active={tab === t.id} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
