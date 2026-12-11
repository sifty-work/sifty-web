import type { components } from './schema.gen.ts'

export type VacancyRow = components['schemas']['Row']
export type ProfileListItem = components['schemas']['ProfileListItem']
export type ProfileListResp = components['schemas']['ProfileListResp']
export type ProfileDetailResp = components['schemas']['ProfileDetailResp']
export type ProfileReachResp = components['schemas']['ReachResp']
export type ProfileData = components['schemas']['ProfileData']
export type ProfilePatchReq = components['schemas']['ProfilePatchReq']
export type MeData = components['schemas']['MeData']
export type MePatchReq = components['schemas']['MePatchReq']
export type ReferenceResp = components['schemas']['ReferenceResp']
export type ReferenceOptions = components['schemas']['ReferenceOptions']
export type ReferenceCountry = components['schemas']['ReferenceCountry']
export type ReferenceRegion = components['schemas']['ReferenceRegion']
export type ReferenceTimeZoneBand = components['schemas']['ReferenceTimeZoneBand']
export type QAItem = components['schemas']['QAItem']
export type QAListResp = components['schemas']['QAListResp']
export type SaidItem = components['schemas']['SaidItem']
export type SaidList = components['schemas']['SaidListResp']
export type SaidPatch = components['schemas']['SaidPatchReq']
export type Skill = components['schemas']['Skill']
export type AbsentSkill = components['schemas']['AbsentSkill']
export type ConfirmedFact = components['schemas']['ConfirmedFact']
export type Experience = components['schemas']['Experience']
export type Language = components['schemas']['Language']
export type Availability = components['schemas']['Availability']
export type Location = components['schemas']['Location']
export type WorkAuthorization = components['schemas']['WorkAuthorization']
export type Compensation = components['schemas']['Compensation']
export type DayRates = components['schemas']['DayRates']
export type Hours = components['schemas']['Hours']
export type VacancyCounts = components['schemas']['Counts']
export type VacancyListResponse = components['schemas']['ListResp']
export type VacancyAction = components['schemas']['Action']
export type VacancyListing = components['schemas']['ListingView']
export type VacancySource = components['schemas']['VacancySource']
export type VacancyView = components['schemas']['VacancyView']
export type ApplicationView = components['schemas']['ApplicationView']
export type ApplicationField = components['schemas']['Field']
export type PastedQuestion = Pick<ApplicationField, 'label' | 'required' | 'options'>
export type ReviseRequest = components['schemas']['reviseBody']
export type ReviseResponse = components['schemas']['reviseView']
export type CheckView = components['schemas']['CheckView']
export type CheckAnswer = components['schemas']['CheckAnswer']
export type SourceStatus = components['schemas']['SourceStatus']
export type Source = components['schemas']['Source']
export type SourceListResponse = components['schemas']['SourcesResp']
export type CollectingInfo = components['schemas']['CollectProgress']
export type LastRun = components['schemas']['LastRun']
export type AttentionInfo = components['schemas']['Attention']
export type StatusResponse = components['schemas']['StatusResp']
export type StatusExtra = components['schemas']['StatusExtra']
export type DecisionRequest = components['schemas']['DecisionReq']
export type DismissReason = NonNullable<DecisionRequest['reason']>
export type DismissCode = NonNullable<DecisionRequest['reasons']>[number]
export type DismissOutcome = NonNullable<DecisionRequest['outcome']>
export type VacancyMark = components['schemas']['Mark']
export type DecisionResponse = components['schemas']['DecisionResp']
export type Exclusion = components['schemas']['Exclusion']
export type RoleTitle = components['schemas']['RoleTitle']
export type ExclusionListResponse = components['schemas']['ExclusionsResp']
export type SourceCount = components['schemas']['SourceCount']
export type FitMark = components['schemas']['FitMark']
export type CompanyRole = components['schemas']['CompanyRole']
export type CompanyDecision = components['schemas']['CompanyDecision']
export type Band = components['schemas']['Band']
export type Tile = components['schemas']['Tile']
export type RequirementGroup = components['schemas']['RequirementGroup']
export type RequirementLine = components['schemas']['RequirementLine']
export type SkillsDecisionReq = components['schemas']['SkillsDecisionReq']
export type SkillAnswer = Omit<SkillsDecisionReq, 'vacancyId'>
export type SkillEntry = components['schemas']['SkillEntry']
export type Chip = components['schemas']['Chip']
export type SkillsDecisionResp = components['schemas']['SkillsDecisionResp']
export type ModelsResponse = components['schemas']['modelsResp']
export type ModelsPatch = components['schemas']['modelsPatch']
export type AccountChoice = components['schemas']['Choice']
export type AccountChoicePatch = components['schemas']['ChoicePatch']
export type AccountProvider = components['schemas']['AccountProvider']
export type AccountModel = components['schemas']['AccountModel']
export type FactSetting = components['schemas']['factSetting']
export type VacancyPageResponse = components['schemas']['vacancyPageResp']
export type ProviderView = components['schemas']['providerView']
export type WorkView = components['schemas']['workView']
export type SettingsFile = components['schemas']['settingsFile']
export type WebSearchResponse = components['schemas']['webSearchResp']
export type SearchProvider = components['schemas']['searchProvider']
export type SearchKey = components['schemas']['SearchKey']
export type CheckResponse = components['schemas']['checkResp']
export type WorkResponse = components['schemas']['workResp']
export type WorkRunning = components['schemas']['workRunning']
export type LogsResponse = components['schemas']['logsResp']
export type LogEntry = components['schemas']['logEntry']
export type RecoveredFile = components['schemas']['RecoveredFile']
export type DocumentItem = components['schemas']['DocumentItem']
export type DocumentListResp = components['schemas']['DocumentListResp']
export type ProposalItem = components['schemas']['ProposalItem']
export type ProposalListResp = components['schemas']['ProposalListResp']
export type Account = components['schemas']['Account']
export type AccessChallenge = components['schemas']['challengeResp']
export type WaitlistJoin = components['schemas']['JoinRequest']
export type SignUp = components['schemas']['SignUpRequest']
export type WaitlistEntry = components['schemas']['WaitlistEntry']
export type AccountChange = components['schemas']['Change']

export interface VacancyFilters {
  published: '' | '7' | '30'
  remote: boolean
  leadership: boolean
  includeUnlisted: boolean
  sources: string[]
  fit: string[]
}

export const DEFAULT_FILTERS: VacancyFilters = {
  published: '',
  remote: false,
  leadership: false,
  includeUnlisted: false,
  sources: [],
  fit: [],
}

export function countActiveFilters(f: VacancyFilters): number {
  return [f.published !== '', f.remote, f.leadership, f.includeUnlisted, ...f.sources, ...f.fit].filter(Boolean).length
}

export class ServerError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ServerError'
  }
}

export const UNREACHABLE_TEXT = 'Sifty is not reachable right now. Try again in a minute.'

export class GoneError extends ServerError {}

export class OfflineError extends Error {
  constructor() {
    super(UNREACHABLE_TEXT)
    this.name = 'OfflineError'
  }
}

export type Session = components['schemas']['signedIn']
export type VersionInfo = components['schemas']['VersionResp']
type SignInRequest = components['schemas']['signInReq']
type ErrorBody = components['responses']['Error']['content']['application/json']

let onUnauthorized: (hint: string) => void = () => {}
let signedOut = false
export const SIGN_IN_TEXT = 'Sign in to Sifty.'

export function setUnauthorizedHandler(handler: (hint: string) => void) {
  onUnauthorized = handler
}

function guard(res: Response) {
  if (res.status !== 401) return
  signedOut = true
  onUnauthorized(SIGN_IN_TEXT)
  throw new ServerError(SIGN_IN_TEXT)
}

async function send(method: string, url: string, init: RequestInit = {}, signing = false): Promise<Response> {
  if (signedOut && !signing) throw new ServerError(SIGN_IN_TEXT)
  let res: Response
  try {
    res = await fetch(url, { method, ...init })
  } catch {
    throw new OfflineError()
  }
  if (!signing) guard(res)
  return res
}

async function parseErrorBody(res: Response): Promise<string | null> {
  try {
    const body = await res.json() as Record<string, unknown>
    return typeof body?.error === 'string' ? body.error : null
  } catch {
    return null
  }
}

async function refusal(res: Response): Promise<Error> {
  const message = await parseErrorBody(res)
  return message !== null ? new ServerError(message) : new OfflineError()
}

function jsonInit(method: string, body?: unknown): RequestInit {
  const init: RequestInit = {}
  if (method !== 'GET') {
    init.headers = { 'Content-Type': 'application/json' }
  }
  if (body !== undefined) {
    init.body = JSON.stringify(body)
  }
  return init
}

async function request<T>(method: string, url: string, body?: unknown, missing?: T, extra?: RequestInit): Promise<T> {
  const res = await send(method, url, { ...jsonInit(method, body), ...extra })
  if (!res.ok) {
    if (missing !== undefined && res.status === 404) return missing
    throw await refusal(res)
  }
  if (res.status === 204) return undefined as unknown as T
  return res.json() as Promise<T>
}

export const LIST_WINDOW = 100
export const LIST_WINDOW_MAX = 200

export function listVacancies(
  profile: number | null,
  stage: string,
  q: string,
  filters: VacancyFilters = DEFAULT_FILTERS,
  unread = false,
  sort = 'fit',
  limit = LIST_WINDOW,
  offset = 0,
): Promise<VacancyListResponse> {
  const params = new URLSearchParams({ stage })
  if (profile !== null) params.set('profile', String(profile))
  if (q) params.set('q', q)
  if (filters.published) params.set('published', filters.published)
  if (filters.remote) params.set('remote', 'true')
  if (filters.leadership) params.set('leadership', 'true')
  if (filters.includeUnlisted) params.set('includeUnlisted', 'true')
  if (filters.sources.length > 0) params.set('sources', filters.sources.join(','))
  if (unread) params.set('unread', 'true')
  if (filters.fit.length > 0) params.set('fit', filters.fit.join(','))
  if (sort) params.set('sort', sort)
  params.set('limit', String(limit))
  if (offset > 0) params.set('offset', String(offset))
  return request<VacancyListResponse>('GET', `/api/vacancies?${params.toString()}`)
}

export function getVacancy(id: number, profile: number | null): Promise<VacancyView> {
  const params = new URLSearchParams()
  if (profile !== null) params.set('profile', String(profile))
  const qs = params.toString()
  return request<VacancyView>('GET', qs ? `/api/vacancies/${id}?${qs}` : `/api/vacancies/${id}`)
}

export function markSeen(id: number): Promise<void> {
  return request<void>('POST', `/api/vacancies/${id}/seen`)
}

export function getStatus(): Promise<StatusResponse> {
  return request<StatusResponse>('GET', '/api/status')
}

export function triggerCollect(force: boolean): Promise<StatusExtra> {
  return request<StatusExtra>('POST', '/api/collection/start', { force })
}

export function listSources(): Promise<SourceListResponse> {
  return request<SourceListResponse>('GET', '/api/sources')
}

export function addSource(name: string, url: string): Promise<SourceListResponse> {
  return request<SourceListResponse>('POST', '/api/sources', { name, url })
}

export function patchSource(key: string, enabled: boolean): Promise<SourceListResponse> {
  return request<SourceListResponse>('PATCH', '/api/sources', { key, enabled })
}

export function deleteSource(key: string): Promise<SourceListResponse> {
  return request<SourceListResponse>('DELETE', '/api/sources', { key })
}

export function setSchedule(auto: boolean, interval: string, maxAgeMonths: number | null): Promise<SourceListResponse> {
  return request<SourceListResponse>('PUT', '/api/sources/schedule', { auto, interval, max_age_months: maxAgeMonths })
}

export function listExclusions(): Promise<ExclusionListResponse> {
  return request<ExclusionListResponse>('GET', '/api/exclusions')
}

export function addExclusion(kind: string, value: string, profileId?: number): Promise<ExclusionListResponse> {
  return request<ExclusionListResponse>('POST', '/api/exclusions', profileId != null ? { kind, value, profile: profileId } : { kind, value })
}

export function removeExclusion(id: number, profileId?: number): Promise<ExclusionListResponse> {
  return request<ExclusionListResponse>('DELETE', '/api/exclusions', profileId != null ? { id, profile: profileId } : { id })
}

export function previewExclusion(kind: string, value: string): Promise<{ text: string }> {
  return request<{ text: string }>(
    'GET',
    `/api/exclusions/preview?kind=${encodeURIComponent(kind)}&value=${encodeURIComponent(value)}`,
  )
}

export function postDecision(id: number, req: DecisionRequest): Promise<DecisionResponse> {
  return request<DecisionResponse>('POST', `/api/vacancies/${id}/decision`, req, undefined, { keepalive: true })
}

export function postShortlistCheckRetry(id: number, profile: number): Promise<VacancyView> {
  return request<VacancyView>('POST', `/api/vacancies/${id}/shortlist-check/retry`, { profile })
}

export function getApplication(id: number): Promise<ApplicationView> {
  return request<ApplicationView>('GET', `/api/vacancies/${id}/application`)
}

export function retryApplication(id: number): Promise<ApplicationView> {
  return request<ApplicationView>('POST', `/api/vacancies/${id}/application/retry`)
}

export function findPastedQuestions(id: number, text: string): Promise<PastedQuestion[]> {
  return request<PastedQuestion[]>('POST', `/api/vacancies/${id}/application/paste`, { text })
}

export function submitPastedQuestions(id: number, questions: PastedQuestion[]): Promise<ApplicationView> {
  return request<ApplicationView>('POST', `/api/vacancies/${id}/application/questions`, questions)
}

export function addEmployerPage(id: number, address: string): Promise<ApplicationView> {
  return request<ApplicationView>('POST', `/api/vacancies/${id}/application/employer-page`, { address })
}

export function putApplicationEmail(id: number, address: string): Promise<ApplicationView> {
  return request<ApplicationView>('PUT', `/api/vacancies/${id}/application/email`, { address })
}

const fieldUrl = (id: number, field: string, action = '') =>
  `/api/vacancies/${id}/application/fields/${encodeURIComponent(field)}${action}`

export function removeApplicationField(id: number, field: string): Promise<ApplicationView> {
  return request<ApplicationView>('DELETE', fieldUrl(id, field))
}

export function patchApplicationField(id: number, field: string, values: string[], revision: number): Promise<ApplicationView> {
  return request<ApplicationView>('PATCH', fieldUrl(id, field), { values, revision })
}

export function reviseApplicationField(id: number, field: string, req: ReviseRequest): Promise<ReviseResponse> {
  return request<ReviseResponse>('POST', fieldUrl(id, field, '/revise'), req)
}

export function pickApplicationVersion(id: number, field: string, version: number, revision: number): Promise<ApplicationView> {
  return request<ApplicationView>('POST', fieldUrl(id, field, '/version'), { version, revision })
}

export function markApplicationReady(id: number, field: string, ready: boolean, revision: number): Promise<ApplicationView> {
  return request<ApplicationView>('POST', fieldUrl(id, field, '/ready'), { ready, revision })
}

export function postLocate(id: number, profile: number): Promise<VacancyView> {
  return request<VacancyView>('POST', `/api/vacancies/${id}/locate`, { profile })
}

export function deleteVacancy(id: number, profile: number): Promise<{ counts: VacancyCounts }> {
  return request<{ counts: VacancyCounts }>('DELETE', `/api/vacancies/${id}?profile=${profile}`)
}

export function getProfiles(): Promise<ProfileListResp> {
  return request<ProfileListResp>('GET', '/api/profiles')
}
export function createProfile(name: string): Promise<ProfileDetailResp> {
  return request<ProfileDetailResp>('POST', '/api/profiles', { name })
}
export function getProfile(id: number): Promise<ProfileDetailResp> {
  return request<ProfileDetailResp>('GET', `/api/profiles/${id}`)
}
export function getProfileReach(id: number): Promise<ProfileReachResp> {
  return request<ProfileReachResp>('GET', `/api/profiles/${id}/reach`)
}
export function patchProfile(id: number, req: ProfilePatchReq): Promise<ProfileDetailResp> {
  return request<ProfileDetailResp>('PATCH', `/api/profiles/${id}`, req)
}
export function deleteProfile(id: number): Promise<ProfileListResp> {
  return request<ProfileListResp>('DELETE', `/api/profiles/${id}`)
}
export function setActiveProfile(id: number): Promise<ProfileListResp> {
  return request<ProfileListResp>('PUT', '/api/active-profile', { id })
}

export function getMe(): Promise<MeData> {
  return request<MeData>('GET', '/api/me')
}
export function patchMe(req: MePatchReq): Promise<MeData> {
  return request<MeData>('PATCH', '/api/me', req)
}

const SESSION_URL = '/api/session'

export async function getSession(): Promise<Session | string | null> {
  const res = await send('GET', SESSION_URL, jsonInit('GET'), true)
  if (res.status === 401) {
    const body = await res.json().catch(() => null) as ErrorBody | null
    return body?.noAccount ? body.error : null
  }
  if (!res.ok) throw await refusal(res)
  return res.json() as Promise<Session>
}

export async function signIn(login: string, password: string): Promise<Session> {
  const res = await send('POST', SESSION_URL, jsonInit('POST', { login, password } satisfies SignInRequest), true)
  if (!res.ok) throw await refusal(res)
  return res.json() as Promise<Session>
}

export async function getVersion(): Promise<VersionInfo> {
  const res = await send('GET', '/api/version', jsonInit('GET'), true)
  if (!res.ok) throw await refusal(res)
  return res.json() as Promise<VersionInfo>
}

export function disconnectIdentity(provider: string): Promise<void> {
  return request<void>('DELETE', `/api/session/identities/${provider}`)
}

export async function getAccessChallenge(): Promise<AccessChallenge> {
  const res = await send('GET', '/api/access/challenge', jsonInit('GET'), true)
  if (!res.ok) throw await refusal(res)
  return res.json() as Promise<AccessChallenge>
}

export async function joinWaitlist(req: WaitlistJoin): Promise<void> {
  const res = await send('POST', '/api/waitlist', jsonInit('POST', req), true)
  if (!res.ok) throw await refusal(res)
}

export async function signUp(req: SignUp): Promise<void> {
  const res = await send('POST', '/api/access-requests', jsonInit('POST', req), true)
  if (!res.ok) throw await refusal(res)
}

export async function confirmSignUp(token: string, password: string): Promise<void> {
  const res = await send('POST', '/api/access-requests/confirm', jsonInit('POST', { token, password } satisfies components['schemas']['ConfirmRequest']), true)
  if (res.status === 410) throw new GoneError(await parseErrorBody(res) ?? '')
  if (!res.ok) throw await refusal(res)
}

export function changePassword(current: string, next: string): Promise<void> {
  return request<void>('PUT', '/api/session/password', { current, new: next } satisfies components['schemas']['passwordReq'])
}

export async function signOut(): Promise<void> {
  const res = await send('DELETE', SESSION_URL, jsonInit('DELETE'), true)
  if (!res.ok && res.status !== 401) throw await refusal(res)
}

export const PHOTO_URL = '/api/me/photo'
export async function checkPhoto(): Promise<boolean> {
  try {
    return (await send('HEAD', PHOTO_URL)).status === 200
  } catch { return false }
}
export async function uploadPhoto(file: File): Promise<void> {
  const res = await send('PUT', PHOTO_URL, { body: file })
  if (!res.ok) {
    const body = await res.json().catch(() => null) as Record<string, unknown> | null
    throw new ServerError(typeof body?.error === 'string' ? body.error : 'Upload failed')
  }
}
export function removePhoto(): Promise<void> {
  return request<void>('DELETE', PHOTO_URL)
}

async function rawRequest(method: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await send(method, url, init)
  if (!res.ok) {
    throw await refusal(res)
  }
  return res
}

export function listDocuments(): Promise<DocumentListResp> {
  return request<DocumentListResp>('GET', '/api/documents')
}
export async function uploadDocument(file: File): Promise<void> {
  await rawRequest('POST', `/api/documents?name=${encodeURIComponent(file.name)}`, { body: file })
}
export async function addDocument(source: { name: string; text: string } | { url: string }): Promise<void> {
  await rawRequest('POST', '/api/documents', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(source),
  })
}
export async function getDocumentText(id: number): Promise<string> {
  return (await rawRequest('GET', `/api/documents/${id}/text`)).text()
}
export async function getDocumentOriginal(id: number): Promise<Blob> {
  return (await rawRequest('GET', `/api/documents/${id}/original`)).blob()
}
export function analyzeDocument(id: number): Promise<DocumentItem> {
  return request<DocumentItem>('POST', `/api/documents/${id}/analyze`)
}
export function cancelDocument(id: number): Promise<DocumentItem> {
  return request<DocumentItem>('POST', `/api/documents/${id}/cancel`)
}
export function refreshDocument(id: number): Promise<DocumentItem> {
  return request<DocumentItem>('POST', `/api/documents/${id}/refresh`)
}
export function setDocumentEvidence(id: number, evidence: boolean): Promise<DocumentItem> {
  return request<DocumentItem>('PATCH', `/api/documents/${id}`, { evidence })
}
export function setDocumentCV(id: number, cv: boolean): Promise<DocumentItem> {
  return request<DocumentItem>('PATCH', `/api/documents/${id}`, { cv })
}
export function deleteDocument(id: number): Promise<void> {
  return request<void>('DELETE', `/api/documents/${id}`)
}

let _ref: ReferenceResp | null = null
let _refFetch: Promise<ReferenceResp> | null = null
export function getReference(): Promise<ReferenceResp> {
  if (_ref) return Promise.resolve(_ref)
  if (!_refFetch) _refFetch = request<ReferenceResp>('GET', '/api/reference').then((r) => { _ref = r; return r })
  return _refFetch
}

export function getQA(): Promise<QAListResp> {
  return request<QAListResp>('GET', '/api/qa')
}
export function createQA(question: string, answer: string): Promise<QAItem> {
  return request<QAItem>('POST', '/api/qa', { question, answer })
}
export function updateQA(id: number, question: string | null, answer: string | null): Promise<QAItem> {
  return request<QAItem>('PATCH', '/api/qa', { id, question, answer })
}
export function deleteQA(id: number): Promise<void> {
  return request<void>('DELETE', '/api/qa', { id })
}

export function getFactSources(): Promise<Record<string, string>> {
  return request<Record<string, string>>('GET', '/api/facts/sources')
}
export function classifyFacts(): Promise<components['schemas']['classifyFactsResp']> {
  return request<components['schemas']['classifyFactsResp']>('POST', '/api/facts/classify')
}
export function getSaid(states: string, vacancy?: number): Promise<SaidList> {
  return request<SaidList>('GET', `/api/said?state=${states}${vacancy === undefined ? '' : `&vacancy=${vacancy}`}`, undefined, { items: [] })
}
export function patchSaid(id: number, patch: SaidPatch): Promise<void> {
  return request<void>('PATCH', `/api/said/${id}`, patch)
}
export function deleteSaid(id: number): Promise<void> {
  return request<void>('DELETE', `/api/said/${id}`)
}

export function getExclusions(profileId: number): Promise<ExclusionListResponse> {
  return request<ExclusionListResponse>('GET', `/api/exclusions?profile=${profileId}`)
}

export async function getRoleTitles(q: string): Promise<RoleTitle[]> {
  return (await request<components['schemas']['RoleTitlesResp']>('GET', `/api/role-titles?q=${encodeURIComponent(q)}`)).titles
}

export function postSkillsDecision(req: SkillsDecisionReq): Promise<SkillsDecisionResp> {
  return request<SkillsDecisionResp>('POST', '/api/me/skills', req)
}

export function getModels(): Promise<ModelsResponse> {
  return request<ModelsResponse>('GET', '/api/models')
}

export function patchModels(patch: ModelsPatch): Promise<ModelsResponse> {
  return request<ModelsResponse>('PATCH', '/api/models', patch)
}

export function getAccountModels(): Promise<AccountChoice> {
  return request<AccountChoice>('GET', '/api/account/models')
}

export function patchAccountModels(patch: AccountChoicePatch): Promise<AccountChoice> {
  return request<AccountChoice>('PATCH', '/api/account/models', patch)
}

export const getVacancyPage = (): Promise<VacancyPageResponse> => request('GET', '/api/vacancy-page')

export const patchVacancyPage = (setting: FactSetting): Promise<VacancyPageResponse> => request('PATCH', '/api/vacancy-page', setting)

export const getSettingsFile = (): Promise<SettingsFile> => request('GET', '/api/settings/file')

export const putSettingsFile = (text: string): Promise<SettingsFile> => request('PUT', '/api/settings/file', { text })

export const getWebSearch = (): Promise<WebSearchResponse> => request('GET', '/api/web-search')

export const patchWebSearch = (name: string, on: boolean): Promise<WebSearchResponse> => request('PATCH', '/api/web-search', { name, on })

export const getSearchKey = (): Promise<SearchKey> => request('GET', '/api/account/search-key')

export function checkProvider(name: string): Promise<CheckResponse> {
  return request<CheckResponse>('POST', `/api/providers/${encodeURIComponent(name)}/check`)
}

export function listProposals(): Promise<ProposalListResp> {
  return request<ProposalListResp>('GET', '/api/proposals')
}
export function acceptProposal(id: number): Promise<ProposalListResp> {
  return request<ProposalListResp>('POST', `/api/proposals/${id}/accept`)
}
export function rejectProposal(id: number): Promise<ProposalListResp> {
  return request<ProposalListResp>('POST', `/api/proposals/${id}/reject`)
}

export function getWork(): Promise<WorkResponse> {
  return request<WorkResponse>('GET', '/api/work')
}

export function getLogs(): Promise<LogsResponse> {
  return request<LogsResponse>('GET', '/api/logs')
}

export function listAccounts(): Promise<Account[]> {
  return request<components['schemas']['accountList']>('GET', '/api/admin/accounts').then((r) => r.accounts)
}
export function listWaitlist(): Promise<WaitlistEntry[]> {
  return request<components['schemas']['waitlistResp']>('GET', '/api/admin/waitlist').then((r) => r.waitlist)
}
export function deleteWaitlistEntry(id: number): Promise<void> {
  return request<void>('DELETE', `/api/admin/waitlist/${id}`)
}
export function patchAccount(id: number, change: Partial<AccountChange>): Promise<void> {
  return request<void>('PATCH', `/api/admin/accounts/${id}`, { disabled: null, ...change })
}
export function resetAccountPassword(id: number): Promise<string> {
  return request<Record<string, string>>('POST', `/api/admin/accounts/${id}/reset-password`).then((r) => r.password)
}
export function deleteAccount(id: number): Promise<void> {
  return request<void>('DELETE', `/api/admin/accounts/${id}`)
}

export type FlagState = components['schemas']['FlagState']

export function getFlags(): Promise<Record<string, boolean>> {
  return request<components['schemas']['flagsResp']>('GET', '/api/flags').then((r) => r.flags)
}
export function getAdminFlags(): Promise<FlagState[]> {
  return request<components['schemas']['flagStates']>('GET', '/api/admin/flags').then((r) => r.flags)
}
export function patchAdminFlag(name: string, change: { global?: boolean; accounts?: number[] }): Promise<void> {
  return request<void>('PATCH', `/api/admin/flags/${encodeURIComponent(name)}`, change)
}
