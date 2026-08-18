import { useEffect, useState } from 'react'
import { useLiveParty } from '../useLiveParty'
import { VoteTab } from './VoteTab'
import { ShoppingTab } from './ShoppingTab'
import { TrackTab } from './TrackTab'
import { LeaderboardTab } from './LeaderboardTab'
import { CatalogTab } from './CatalogTab'
import { RetrospectiveTab } from './RetrospectiveTab'
import { ProfileSheet } from './ProfileSheet'
import { THEME_ICON, THEME_LABEL } from '../theme'
import type { Theme } from '../theme'
import type { Identity } from '../types'

type Tab = 'vote' | 'shopping' | 'track' | 'leaderboard' | 'retro' | 'catalog'

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'vote', icon: '🗳️', label: 'Vot' },
  { id: 'shopping', icon: '🛒', label: 'Cumpărat' },
  { id: 'track', icon: '🍺', label: 'Bem' },
  { id: 'leaderboard', icon: '🏆', label: 'Seara' },
  { id: 'retro', icon: '📜', label: 'Final' },
  { id: 'catalog', icon: '⚙️', label: 'Setări' },
]

export function PartyView({ identity, onLeave, theme, onCycleTheme }: {
  identity: Identity
  onLeave: () => void
  theme: Theme
  onCycleTheme: () => void
}) {
  const [tab, setTab] = useState<Tab>('vote')
  const [toast, setToast] = useState<string | null>(null)
  // Profilul se deschide peste orice tab: din clasament, din feed sau din lista de participanți.
  const [profileId, setProfileId] = useState<string | null>(null)
  // Ce seară arată clasamentul. null + allTime=false = seara în desfășurare.
  const [scopeSessionId, setScopeSessionId] = useState<string | null>(null)
  const [allTime, setAllTime] = useState(false)

  const {
    party, ranking, leaderboard, logs, connection, error, loading,
    refreshParty, refreshRanking, refreshConsumption,
  } = useLiveParty(identity.partyCode, { sessionId: scopeSessionId, allTime })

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
        <button className="icon-btn" onClick={onCycleTheme} aria-label={THEME_LABEL[theme]}
          title={THEME_LABEL[theme]}>
          {THEME_ICON[theme]}
        </button>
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
            onOpenProfile={setProfileId}
          />
        )}
        {tab === 'leaderboard' && (
          <LeaderboardTab
            identity={identity}
            leaderboard={leaderboard}
            allTime={allTime}
            onScopeChange={(sessionId, all) => { setScopeSessionId(sessionId); setAllTime(all) }}
            onOpenProfile={setProfileId}
          />
        )}
        {tab === 'retro' && (
          <RetrospectiveTab identity={identity} onOpenProfile={setProfileId} />
        )}
        {tab === 'catalog' && (
          <CatalogTab
            identity={identity}
            party={party}
            onChanged={() => { refreshParty(); refreshRanking(); refreshConsumption() }}
            onLeave={onLeave}
            onOpenProfile={setProfileId}
          />
        )}
      </main>

      {profileId && (
        <ProfileSheet
          identity={identity}
          participantId={profileId}
          scopeSessionId={scopeSessionId}
          allTime={allTime}
          onClose={() => setProfileId(null)}
        />
      )}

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
