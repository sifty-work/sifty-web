import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { getSession, type Session, OfflineError, setUnauthorizedHandler, signOut, triggerCollect, VacancyCounts } from '../api/client.ts'
import { AdminContext } from '../state/accounts.ts'
import { ExtensionIdContext } from '../state/extension.ts'
import { announce, describe, failure, silent } from '../state/messages.ts'
import { useSignIn } from '../state/signin.ts'
import { useStatus } from '../state/status.ts'
import { useWork } from '../state/work.ts'
import { Brand } from './Brand.tsx'
import { FilesTab } from './FilesPanel.tsx'
import { Icon } from './Icon.tsx'
import { InboxList } from './InboxList.tsx'
import { ProfilePage } from './ProfilePage.tsx'
import { ProfileTab } from './ProfileSearch.tsx'
import { ProfileSwitcher } from './ProfileSwitcher.tsx'
import { SignIn } from './SignIn.tsx'
import { SourcesPage } from './SourcesPage.tsx'
import { StatusBar } from './StatusBar.tsx'
import { Toasts } from './Toasts.tsx'
import { UserMenu } from './UserMenu.tsx'

type Page = 'inbox' | 'settings' | 'profile'
type MainTab = 'inbox' | 'shortlist' | 'archive'
type ArchiveTab = 'applied' | 'dismissed'

type Gate = { state: 'checking' } | { state: 'stuck'; text: string } | { state: 'out'; hint?: string } | { state: 'in'; session: Session }

export function Shell() {
  const [gate, setGate] = useState<Gate>({ state: 'checking' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setUnauthorizedHandler(() => setGate({ state: 'out' }))
    const restored = (e: PageTransitionEvent) => { if (e.persisted) location.reload() }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    getSession().then(
      (s) => setGate(typeof s === 'object' && s ? { state: 'in', session: s } : { state: 'out', hint: s ?? undefined }),
      (err) => {
        setGate({ state: 'stuck', text: describe(err) })
        if (err instanceof OfflineError) timer = setTimeout(() => setAttempt((n) => n + 1), 5000)
      },
    )
    return () => clearTimeout(timer)
  }, [attempt])

  if (gate.state === 'in' && gate.session.mustChangePassword) return <SignIn change onChanged={() => setAttempt((n) => n + 1)} onSignOut={() => void leave()} />
  if (gate.state === 'in') return <AdminContext.Provider value={gate.session.admin === true}><Workspace session={gate.session} onSession={() => setAttempt((n) => n + 1)} /></AdminContext.Provider>
  if (gate.state === 'out') return <SignIn hint={gate.hint} />
  return <main className="signin"><p className="muted">{gate.state === 'stuck' ? gate.text : ''}</p></main>
}

async function leave() {
  try {
    await signOut()
    location.replace('/')
  } catch (e) {
    announce(failure(e), 'sign-out')
  }
}

function Workspace({ session, onSession }: { session: Session; onSession: () => void }) {
  const admin = useContext(AdminContext)
  const [page, setPage] = useState<Page>('inbox')
  const [profileId, setProfileId] = useState<number | null>(null)
  const [activeProfileId, setActiveProfileId] = useState<number | null>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [mainTab, setMainTab] = useState<MainTab>('inbox')
  const [archiveTab, setArchiveTab] = useState<ArchiveTab>('applied')
  const [counts, setCounts] = useState<VacancyCounts | null>(null)
  const [wantedId, setWantedId] = useState<number | null>(null)
  const [settingsPanel, setSettingsPanel] = useState<{ id?: string; opened: number }>({ opened: 0 })

  function openSettings(panel?: string) {
    setSettingsPanel((prev) => ({ id: panel, opened: prev.opened + 1 }))
    setPage('settings')
  }

  const stage = mainTab === 'archive' ? archiveTab : mainTab

  const handleCatalogueChange = useCallback(() => setReloadCount((n) => n + 1), [])
  const { state: statusState, recovered, extensionId, pendingRequests, refresh, applyStatus } = useStatus(handleCatalogueChange)
  const status = statusState.status === 'ok' ? statusState.data : null
  const work = useWork()
  const { note } = useSignIn()

  useEffect(() => { if (note) announce(note, 'sign-in-return') }, [note])

  const prevStatusRef = useRef<string>('unknown')
  useEffect(() => {
    if (prevStatusRef.current === 'offline' && statusState.status === 'ok') {
      setReloadCount((n) => n + 1)
    }
    prevStatusRef.current = statusState.status
  }, [statusState.status])

  function openRole(id: number, roleStage: string) {
    if (roleStage === 'applied' || roleStage === 'dismissed') {
      setMainTab('archive')
      setArchiveTab(roleStage)
    } else {
      setMainTab(roleStage as MainTab)
    }
    setWantedId(id)
  }

  function switchMainTab(tab: MainTab) {
    setMainTab(tab)
    if (tab === 'archive') setArchiveTab('applied')
  }

  useEffect(() => {
    if (!admin) return
    void triggerCollect(false).then(applyStatus).catch(silent('automatic collection on start was not asked for by the user'))
  }, [admin, applyStatus])

  const collecting = status?.collecting != null
  const modelJob = work.state.status === 'ok' ? work.state.data.running.find((r) => r.model) : undefined
  const collectText =
    status?.collecting?.text ??
    (status?.lastRun?.state === 'failed' ? status.lastRun.message : null)

  return (
    <ExtensionIdContext.Provider value={extensionId}>
      <div className="sift-app">
        <header className="app-header">
          <nav className="stages">
            {(['inbox', 'shortlist', 'archive'] as MainTab[]).map((t) => (
              <button
                key={t}
                className={mainTab === t && page === 'inbox' ? 'active' : undefined}
                onClick={() => { switchMainTab(t); setPage('inbox') }}
              >
                {t === 'inbox' ? 'Inbox' : t === 'shortlist' ? 'Shortlist' : 'Archive'}
                <span>
                  {counts
                    ? (t === 'inbox'
                        ? counts.inbox
                        : t === 'shortlist'
                          ? counts.shortlist
                          : counts.archive)
                    : ''}
                </span>
              </button>
            ))}
          </nav>

          <Brand busy={collecting ? 'Collecting jobs…' : modelJob ? `${modelJob.label}…` : null} />

          <div className="header-actions">
            <ProfileSwitcher
              profileOpen={page === 'profile'}
              onOpenProfile={(id) => { setProfileId(id); setPage('profile') }}
              onSwitch={(id) => { setActiveProfileId(id); setReloadCount((n) => n + 1) }}
            />
            <UserMenu
              session={session}
              onSession={onSession}
              onSignOut={() => void leave()}
            />
            <button
              className={page === 'settings' ? 'settings-button active' : 'settings-button'}
              onClick={() => (page === 'settings' ? setPage('inbox') : openSettings(admin && pendingRequests > 0 ? 'requests' : undefined))}
            >
              <Icon name="settings" size={16} /> Settings
              {admin && pendingRequests > 0 && <span className="filter-count" aria-label={`${pendingRequests} access requests`}>{pendingRequests}</span>}
            </button>
          </div>
        </header>

        {recovered.length > 0 && (
          <div className="app-recovered">
            {recovered.map((f) => (
              <p key={f.file}>{f.text}</p>
            ))}
          </div>
        )}

        {page === 'profile' && profileId !== null ? (
          <ProfilePage
            profileId={profileId}
            onClose={() => setPage('inbox')}
            onOpenSettings={() => openSettings('models')}
            profileTab={ProfileTab}
            filesTab={FilesTab}
          />
        ) : page === 'inbox' ? (
          <InboxList
            key={stage}
            stage={stage}
            reloadTrigger={reloadCount}
            onCounts={setCounts}
            settingsOpen={false}
            mainTab={mainTab}
            archiveTab={archiveTab}
            onArchiveTab={(t) => setArchiveTab(t as ArchiveTab)}
            profile={activeProfileId}
            wantedId={wantedId}
            onOpenRole={openRole}
            onWantedHandled={() => setWantedId(null)}
          />
        ) : (
          <SourcesPage
            startPanel={settingsPanel.id}
            opened={settingsPanel.opened}
            status={status}
            applyStatus={applyStatus}
            statusText={collectText}
            work={work}
            pendingRequests={pendingRequests}
            onAccountsChanged={() => void refresh()}
          />
        )}

        <StatusBar key={`status-${page}`} status={statusState} work={work.state} newToday={counts?.newToday ?? null} onOpen={openSettings} />
        <Toasts />
      </div>
    </ExtensionIdContext.Provider>
  )
}
