import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { getSession, getProfiles, getVacancy, type Session, OfflineError, setUnauthorizedHandler, signOut, triggerCollect, VacancyCounts } from '../api/client.ts'
import { AdminContext } from '../state/accounts.ts'
import { ExtensionIdContext } from '../state/extension.ts'
import { announce, describe, failure, silent } from '../state/messages.ts'
import { FlagsContext } from '../state/flags.ts'
import { PhoneBack, usePhone } from '../state/phone.ts'
import { confirmToken, useSignIn } from '../state/signin.ts'
import { useStatus } from '../state/status.ts'
import { useWork } from '../state/work.ts'
import { Brand } from './Brand.tsx'
import { FilesTab } from './FilesPanel.tsx'
import { Icon } from './Icon.tsx'
import { InboxList } from './InboxList.tsx'
import { type PhoneTab, PhoneTabs, PhoneTop } from './PhoneFrame.tsx'
import { PhoneStatus } from './PhoneStatus.tsx'
import { PhoneProfile } from './PhoneProfile.tsx'
import { ProfilePage, type ProfileView } from './ProfilePage.tsx'
import { ProfileTab } from './ProfileSearch.tsx'
import { ProfileSwitcher } from './ProfileSwitcher.tsx'
import { SignIn } from './SignIn.tsx'
import { SourcesPage } from './SourcesPage.tsx'
import { PhoneSettings, phoneRows } from './PhoneSettings.tsx'
import { nextText, StatusBar } from './StatusBar.tsx'
import { Toasts } from './Toasts.tsx'
import { AccountRows, UserMenu } from './UserMenu.tsx'

type Page = 'inbox' | 'settings' | 'profile'
type MainTab = 'inbox' | 'shortlist' | 'archive'
type ArchiveTab = 'applied' | 'dismissed'

type Gate = { state: 'checking' } | { state: 'stuck'; text: string } | { state: 'out'; hint?: string } | { state: 'in'; session: Session }

export function Shell() {
  const [gate, setGate] = useState<Gate>({ state: 'checking' })
  const [attempt, setAttempt] = useState(0)
  const { refresh } = useContext(FlagsContext)

  useEffect(() => {
    setUnauthorizedHandler((hint) => setGate({ state: 'out', hint }))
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

  useEffect(() => { if (gate.state === 'in' || gate.state === 'out') refresh() }, [gate.state, refresh])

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

const urlParams = new URLSearchParams(window.location.search)
const URL_VACANCY = urlParams.get('vacancy')
const URL_SEARCH = urlParams.get('search') ?? undefined
if (URL_VACANCY !== null || URL_SEARCH !== undefined) {
  const clean = new URL(window.location.href)
  clean.searchParams.delete('vacancy')
  clean.searchParams.delete('search')
  history.replaceState(null, '', clean.toString())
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
  const [section, setSection] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)
  const [profileView, setProfileView] = useState<ProfileView>('profile')
  const phone = usePhone()
  const [vacancyOpen, setVacancyOpen] = useState(false)
  const [position, setPosition] = useState<string | null>(null)
  const layers = useRef<(() => void)[]>([])
  const urlSearchRef = useRef<string | undefined>(URL_SEARCH)
  useEffect(() => { urlSearchRef.current = undefined }, [])

  useEffect(() => {
    const back = () => layers.current.pop()?.()
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  function enter(undo: () => void) {
    if (!phone) return
    layers.current.push(undo)
    history.pushState(null, '')
  }

  function leaveAll() {
    const undone = layers.current.splice(0).reverse()
    undone.forEach((undo) => undo())
    if (undone.length > 0) history.go(-undone.length)
  }

  function back() {
    if (layers.current.length > 0) history.back()
    else setPage('inbox')
  }

  function openPage(next: Page) {
    const prev = page
    if (sheet) { layers.current[layers.current.length - 1] = () => setPage(prev); setSheet(false) }
    else if (prev !== next) enter(() => setPage(prev))
    setPage(next)
  }

  function openVacancy() {
    if (!vacancyOpen) enter(() => setVacancyOpen(false))
    setVacancyOpen(true)
  }

  function openFromSheet(view: ProfileView, id: number) {
    const prev = { page, profileId, profileView }
    layers.current[layers.current.length - 1] = () => { setPage(prev.page); setProfileId(prev.profileId); setProfileView(prev.profileView) }
    setSheet(false)
    setProfileId(id)
    setProfileView(view)
    setPage('profile')
  }

  function onTab(tab: PhoneTab) {
    if (tab === 'profile') return sheet ? back() : setSheet(true)
    if (page === 'inbox' && !vacancyOpen && !sheet && tab === mainTab) {
      document.querySelector('.job-list')?.scrollTo({ top: 0 })
      return
    }
    leaveAll()
    setPage('inbox')
    setVacancyOpen(false)
    if (tab !== mainTab) switchMainTab(tab)
  }

  function openSection(id: string) {
    enter(() => setSection(null))
    setSection(id)
  }

  function openSettings(panel?: string) {
    setSettingsPanel((prev) => ({ id: panel, opened: prev.opened + 1 }))
    setSection(null)
    openPage('settings')
    if (phone && panel && phoneRows(admin).some((r) => r.id === panel)) openSection(panel)
  }

  const stage = mainTab === 'archive' ? archiveTab : mainTab

  const handleCatalogueChange = useCallback(() => setReloadCount((n) => n + 1), [])
  const { state: statusState, recovered, extensionId, applyStatus } = useStatus(handleCatalogueChange)
  const status = statusState.status === 'ok' ? statusState.data : null
  const work = useWork()
  const { note } = useSignIn()

  useEffect(() => { if (note) announce(note, 'sign-in-return') }, [note])
  useEffect(() => { if (confirmToken !== null) announce({ kind: 'failure', text: 'You are already signed in. To make a new account from your mail link, sign out and open the link again.' }, 'sign-up-link') }, [])

  useEffect(() => {
    if (!URL_VACANCY) return
    const id = parseInt(URL_VACANCY, 10)
    if (!Number.isFinite(id) || id <= 0) return
    void (async () => {
      try {
        const { profiles } = await getProfiles()
        const sorted = [...profiles].sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0))
        const results = await Promise.all(
          sorted.map(async (p) => {
            try {
              const v = await getVacancy(id, p.id)
              return { profile: p, vacancy: v }
            } catch {
              return null
            }
          })
        )
        const best = results.find((r) => r !== null && r.vacancy.stage !== 'inbox')
          ?? results.find((r) => r !== null)
        if (!best) return
        setActiveProfileId(best.profile.id)
        setReloadCount((n) => n + 1)
        if (best.vacancy.stage === 'applied' || best.vacancy.stage === 'dismissed') {
          setMainTab('archive')
          setArchiveTab(best.vacancy.stage)
        } else {
          setMainTab(best.vacancy.stage as MainTab)
        }
        setWantedId(id)
      } catch {}
    })()
  }, [])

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
    if (phone) openVacancy()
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
      <PhoneBack.Provider value={phone ? enter : null}>
      <div className={phone ? 'sift-app phone' : 'sift-app'}>
        {phone ? (
          <PhoneTop
            brand={(page === 'settings' && section) || page === 'profile' ? (
              <button type="button" className="phone-back" onClick={back}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>
                {page === 'profile' ? 'Profile' : 'Settings'}
              </button>
            ) : <PhoneStatus status={statusState} work={work.state} brand={<Brand wordOnly busy={null} />} />}
            position={page === 'inbox' && vacancyOpen ? position : null}
            settingsOpen={page === 'settings'}
            onSettings={() => (page === 'settings' ? back() : openSettings())}
          />
        ) : (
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
                onOpenProfile={(id) => { setProfileId(id); openPage('profile') }}
                onSwitch={(id) => { setActiveProfileId(id); setReloadCount((n) => n + 1) }}
              />
              <UserMenu session={session} onSession={onSession} onSignOut={() => void leave()} />
              <button
                className={page === 'settings' ? 'settings-button active' : 'settings-button'}
                onClick={() => (page === 'settings' ? back() : openSettings())}
              >
                <Icon name="settings" size={16} /> Settings
              </button>
            </div>
          </header>
        )}

        {recovered.length > 0 && (
          <div className="app-recovered">
            {recovered.map((f) => (
              <p key={f.file}>{f.text}</p>
            ))}
          </div>
        )}

        {(page === 'inbox' || phone) && (
          <InboxList
            key={stage}
            stage={stage}
            reloadTrigger={reloadCount}
            onCounts={setCounts}
            mainTab={mainTab}
            archiveTab={archiveTab}
            onArchiveTab={(t) => setArchiveTab(t as ArchiveTab)}
            profile={activeProfileId}
            wantedId={wantedId}
            onOpenRole={openRole}
            onWantedHandled={() => setWantedId(null)}
            view={phone ? (page !== 'inbox' ? 'hidden' : vacancyOpen ? 'vacancy' : 'list') : undefined}
            onOpened={openVacancy}
            nextCollection={status ? nextText(status) : null}
            onPosition={setPosition}
            onEditProfile={activeProfileId !== null ? () => { setProfileId(activeProfileId); setProfileView('profile'); openPage('profile') } : undefined}
            initialSearch={urlSearchRef.current}
          />
        )}
        {page === 'inbox' ? null : page === 'profile' && profileId !== null ? (
          <ProfilePage
            key={phone ? `${profileId}-${profileView}` : profileId}
            profileId={profileId}
            onClose={back}
            only={phone ? profileView : undefined}
            onOpenSettings={() => openSettings('models')}
            profileTab={ProfileTab}
            filesTab={FilesTab}
          />
        ) : phone && section === null ? (
          <PhoneSettings onSection={openSection} account={<AccountRows session={session} onSession={onSession} onSignOut={() => void leave()} />} />
        ) : (
          <SourcesPage
            startPanel={settingsPanel.id}
            opened={settingsPanel.opened}
            section={phone && section !== null ? section : undefined}
            status={status}
            applyStatus={applyStatus}
            statusText={collectText}
            work={work}
          />
        )}

        {phone ? (
          <PhoneTabs
            active={sheet || page === 'profile' ? 'profile' : page === 'inbox' ? mainTab : null}
            counts={{ inbox: counts?.inbox, shortlist: counts?.shortlist }}
            onTab={onTab}
          />
        ) : (
          <StatusBar key={`status-${page}`} status={statusState} work={work.state} newToday={counts?.newToday ?? null} onOpen={openSettings} />
        )}
        {phone && sheet && <PhoneProfile onClose={() => setSheet(false)} onDone={back} onOpen={openFromSheet} onSwitch={(id) => { setActiveProfileId(id); setReloadCount((n) => n + 1) }} />}
        <Toasts phone={phone} />
      </div>
      </PhoneBack.Provider>
    </ExtensionIdContext.Provider>
  )
}
