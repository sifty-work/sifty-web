import { useEffect, useRef, useState } from 'react'
import {
  addDocument, analyzeDocument, cancelDocument, deleteDocument, getDocumentOriginal, getDocumentText,
  OfflineError, refreshDocument, setDocumentEvidence, uploadDocument, type DocumentItem, type MeData, type MePatchReq,
} from '../api/client.ts'
import { OFFLINE_MESSAGE, trouble, useDocuments, type UseDocumentsResult } from '../state/documents.ts'
import { announce, describe, failure, retract } from '../state/messages.ts'
import { Icon } from './Icon.tsx'
import { Refusal } from './Refusal.tsx'
import { SuggestionsPanel } from './SuggestionsPanel.tsx'
import { Field, NotSet, useSectionEditor, type FilesTabProps } from './ProfilePage.tsx'

const OPEN_SETTINGS = 'Open Settings.'
const DELETE_WARNING = 'Suggestions from it are removed; facts you already accepted stay in your profile.'
const BADGES: Record<string, { text: string; tone: string }> = {
  analysing: { text: 'Analysing…', tone: '' },
  analysed: { text: 'Analyzed', tone: 'state-analysed' },
  error: { text: 'Failed', tone: 'state-error' },
  unavailable: { text: 'No text', tone: 'state-error' },
}
const KINDS: Record<string, string> = { pdf: 'PDF', md: 'Markdown', txt: 'Text', text: 'Pasted text', docx: 'Word' }
const ORIGINAL_REVOKE_MS = 60000
const FILES_LEAD = 'CVs and notes. Nothing is analyzed until you choose Analyze.'
const FILE_KINDS = /\.(pdf|md|txt)$/i
const REFUSED_KIND = 'The file must be a PDF, Markdown or plain text file.'

function meta(doc: DocumentItem): string {
  const parts = [KINDS[doc.kind] ?? doc.kind, `${doc.charCount.toLocaleString('en-US')} characters`]
  if (doc.state === 'analysed') {
    const facts = Number(doc.stateReason)
    if (Number.isFinite(facts)) parts.push(`${facts} ${facts === 1 ? 'fact' : 'facts'} found`)
  }
  return parts.join(' · ')
}

function badge(doc: DocumentItem): { text: string; tone: string } {
  if (doc.state === 'ready') return { text: doc.charCount > 0 ? 'Not analyzed' : 'Not read yet', tone: '' }
  return BADGES[doc.state] ?? { text: doc.state, tone: '' }
}

function ErrorReason({ reason, onOpenSettings }: { reason: string; onOpenSettings: () => void }) {
  if (!reason) return null
  const toSettings = reason.endsWith(OPEN_SETTINGS)
  const lead = toSettings ? reason.slice(0, -OPEN_SETTINGS.length).trimEnd() : reason
  return <div className="profile-document-error">
    <p className="danger">
      {lead}
      {toSettings ? <> <button type="button" className="document-link" onClick={onOpenSettings}>{OPEN_SETTINGS}</button></> : null}
    </p>
  </div>
}

export function DocumentCard({ doc, onChange, onRemove, onOpenSettings }: {
  doc: DocumentItem
  onChange: (item: DocumentItem) => void
  onRemove: (id: number) => void
  onOpenSettings: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const reason = doc.stateReason ?? ''
  const place = `document-${doc.id}`

  async function run(call: () => Promise<DocumentItem>, fallback: string) {
    setBusy(true); retract(place)
    try { onChange(await call()) }
    catch (e) { announce(trouble(e, fallback), place) }
    finally { setBusy(false) }
  }

  async function toggleText() {
    if (text !== null) { setText(null); return }
    setBusy(true); retract(place)
    try { setText(await getDocumentText(doc.id)) }
    catch (e) { announce(trouble(e, 'Could not load the text'), place) }
    finally { setBusy(false) }
  }

  async function openOriginal() {
    const tab = window.open('', '_blank')
    setBusy(true); retract(place)
    try {
      const url = URL.createObjectURL(await getDocumentOriginal(doc.id))
      if (tab) tab.location.href = url
      else announce(failure('The browser blocked the new tab.'), place)
      setTimeout(() => URL.revokeObjectURL(url), ORIGINAL_REVOKE_MS)
    } catch (e) {
      tab?.close()
      announce(trouble(e, 'Could not open the original'), place)
    } finally { setBusy(false) }
  }

  async function remove() {
    setBusy(true); retract(place)
    try { await deleteDocument(doc.id); onRemove(doc.id) }
    catch (e) { announce(trouble(e, 'Could not delete'), place); setConfirming(false); setBusy(false) }
  }

  const hasText = doc.charCount > 0
  const state = badge(doc)
  const soft = (label: string, call: () => void) => <button type="button" className="flat-btn is-soft" disabled={busy} onClick={call}>{label}</button>
  const plain = (label: string, call: () => void) => <button type="button" className="flat-btn" disabled={busy} onClick={call}>{label}</button>
  const analyse = doc.state === 'analysing'
    ? soft('Cancel analysis', () => void run(() => cancelDocument(doc.id), 'Could not cancel'))
    : hasText && doc.state === 'error'
      ? soft('Retry analysis', () => void run(() => analyzeDocument(doc.id), 'Could not start the analysis'))
      : hasText && (doc.state === 'ready' || doc.state === 'analysed')
        ? soft(doc.state === 'analysed' ? 'Analyze again' : 'Analyze', () => void run(() => analyzeDocument(doc.id), 'Could not start the analysis'))
        : null

  return <article className="files-file">
    <div className="files-file-name">
      <strong>{doc.name}</strong>
      <small>{meta(doc)}</small>
      {doc.address ? <small className="profile-link-url">
        <a href={doc.address} target="_blank" rel="noreferrer">{doc.address.replace(/^https?:\/\/(www\.)?/, '')} ↗</a>
      </small> : null}
    </div>
    <span className={`files-file-state ${state.tone}`.trim()}>{state.text}</span>
    {confirming ? <div className="profile-doc-confirm" role="alertdialog" aria-label={`Delete ${doc.name}?`}>
      <p><strong>Delete this {doc.address ? 'link' : 'file'}?</strong> {DELETE_WARNING}</p>
      <div className="files-file-actions">
        <button type="button" className="profile-doc-confirm-delete" disabled={busy} onClick={() => void remove()}>{busy ? 'Deleting…' : 'Delete'}</button>
        <button type="button" className="flat-btn" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
      </div>
    </div> : null}
    {doc.state === 'analysing' ? <p className="profile-hint">Analysing…</p> : null}
    {doc.state === 'ready' || doc.state === 'unavailable' ? (reason ? <p className="profile-hint">{reason}</p> : null) : null}
    {doc.state === 'error' ? <ErrorReason reason={reason} onOpenSettings={onOpenSettings}/> : null}
    <div className="files-file-actions">
      <button type="button" role="switch" aria-checked={doc.evidence} className="files-switch" disabled={busy}
        onClick={() => void run(() => setDocumentEvidence(doc.id, !doc.evidence), 'Could not save')}>
        <span className="files-switch-track"><span/></span>Use as evidence
      </button>
      {analyse}
      {doc.state === 'ready' ? plain(text !== null ? 'Hide text' : 'View text', () => void toggleText()) : null}
      {!doc.address && doc.state !== 'analysing' && (doc.state === 'unavailable' || !hasText)
        ? plain('Refresh', () => { setText(null); void run(() => refreshDocument(doc.id), 'Could not read the file again') })
        : null}
      {doc.address ? plain('Refresh source', () => { setText(null); void run(() => refreshDocument(doc.id), 'Could not read the page again') }) : null}
      {doc.kind !== 'text' ? plain('Original', () => void openOriginal()) : null}
      <button type="button" className="files-file-delete" title="Delete" aria-label={`Delete ${doc.name}`}
        disabled={busy} onClick={() => setConfirming(true)}><Icon name="trash" size={16}/></button>
    </div>
    {text !== null && doc.state === 'ready' ? <div className="profile-document-text"><pre>{text}</pre></div> : null}
  </article>
}

async function addAndReload(source: { name: string; text: string } | { url: string }, reload: () => Promise<void>) {
  try { await addDocument(source) }
  catch (e) {
    throw e instanceof OfflineError ? new Error(OFFLINE_MESSAGE) : e
  }
  await reload()
}

function Part({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  return <section className="files-part" id={id}>
    <div className="files-part-title"><h2>{title}</h2><p>{description}</p></div>
    <div className="files-part-body">{children}</div>
  </section>
}

function Listing({ documents, items, empty, onOpenSettings }: {
  documents: UseDocumentsResult
  items: DocumentItem[]
  empty?: string
  onOpenSettings: () => void
}) {
  const { state } = documents
  if (state.status === 'loading') return <p className="profile-hint">Loading…</p>
  if (state.status === 'error') return <Refusal note={failure(state.message)}/>
  if (items.length === 0) return empty ? <p className="profile-hint">{empty}</p> : null
  return <div className="files-list">{items.map((doc) => <DocumentCard key={doc.id} doc={doc}
    onChange={documents.replace} onRemove={documents.drop} onOpenSettings={onOpenSettings}/>)}</div>
}

function FilesSection({ documents, items, onOpenSettings }: {
  documents: UseDocumentsResult
  items: DocumentItem[]
  onOpenSettings: () => void
}) {
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [uploading, setUploading] = useState(false)
  const [over, setOver] = useState(false)
  const chooser = useRef<HTMLInputElement>(null)

  const editor = useSectionEditor(
    () => { setName(''); setBody('') },
    () => addAndReload({ name, text: body }, documents.reload),
  )

  async function upload(files: File[]) {
    if (files.length === 0) return
    retract('upload'); setUploading(true)
    let failed = 0
    let reason = ''
    let offline = false
    for (const file of files) {
      if (!FILE_KINDS.test(file.name)) { failed++; reason = REFUSED_KIND; continue }
      try { await uploadDocument(file) }
      catch (e) {
        if (e instanceof OfflineError) { offline = true; break }
        failed++; reason = describe(e, 'Upload failed')
      }
    }
    setUploading(false)
    await documents.reload()
    if (offline || failed === 0) return
    if (files.length === 1) announce(failure(reason), 'upload')
    else announce(failure(`${failed} of ${files.length} uploads failed. Successful files are kept.`), 'upload', { label: 'Refresh', onClick: () => { retract('upload'); void documents.reload() } })
  }

  return <Part id="profile-files" title="Files" description={FILES_LEAD}>
    <div className={`files-dropzone${over ? ' over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => { e.preventDefault(); setOver(false); void upload(Array.from(e.dataTransfer.files)) }}>
      <input ref={chooser} type="file" multiple accept=".pdf,.md,.txt" hidden aria-label="Choose files"
        onChange={(e) => { const chosen = Array.from(e.target.files ?? []); e.target.value = ''; void upload(chosen) }}/>
      <div className={`files-drop${editor.editing ? '' : ' pickable'}`} onClick={(e) => { if (!editor.editing && !uploading && !(e.target as HTMLElement).closest('button,input,textarea')) chooser.current?.click() }}>
        <b>{uploading ? 'Uploading…' : 'Drop files here'}</b>
        <span>PDF, Markdown or text, up to 2 MB</span>
        {editor.editing ? <div className="profile-fields">
          <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)}/></Field>
          <Field label="Text"><textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)}/></Field>
        </div> : null}
        <div className="files-drop-actions">
          {editor.editing ? <>
            <button type="button" className="flat-btn is-dark" disabled={editor.saving} onClick={editor.onSave}>{editor.saving ? 'Saving…' : 'Save'}</button>
            <button type="button" className="flat-btn" disabled={editor.saving} onClick={editor.onCancel}>Cancel</button>
          </> : <>
            <button type="button" className="flat-btn is-dark" disabled={uploading} onClick={() => chooser.current?.click()}>Add files</button>
            <button type="button" className="flat-btn" onClick={editor.onEdit}>Paste text instead</button>
          </>}
        </div>
      </div>
      <Listing documents={documents} items={items} empty="No documents yet." onOpenSettings={onOpenSettings}/>
    </div>
  </Part>
}

function FetchedPages({ documents, items, editing, onOpenSettings }: {
  documents: UseDocumentsResult
  items: DocumentItem[]
  editing: boolean
  onOpenSettings: () => void
}) {
  const [address, setAddress] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  async function add() {
    setAdding(true); setError('')
    try { await addAndReload({ url: address }, documents.reload); setAddress('') }
    catch (e) { setError(describe(e, 'Could not add the link')) }
    finally { setAdding(false) }
  }

  if (!editing && items.length === 0) return null

  return <div className="profile-links-docs">
    <p className="profile-links-docs-heading">Fetched pages</p>
    <Listing documents={documents} items={items} onOpenSettings={onOpenSettings}/>
    {editing ? <div className="profile-link-add">
      <div className="profile-link-add-row">
        <input type="url" placeholder="https://example.com/about" value={address} disabled={adding} aria-label="URL to add"
          onChange={(e) => { setAddress(e.target.value); setError('') }}
          onKeyDown={(e) => { if (e.key === 'Enter') void add() }}/>
        <button type="button" className="flat-btn is-soft" disabled={adding || !address.trim()} onClick={() => void add()}>{adding ? 'Adding…' : '+ Add link'}</button>
      </div>
      {error ? <p className="profile-link-add-error" role="alert">{error}</p> : null}
    </div> : null}
  </div>
}

const LINKEDIN_PREFIX = 'https://www.linkedin.com/in/'
const GITHUB_PREFIX = 'https://github.com/'
const X_PREFIX = 'https://x.com/'
const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

function toHandle(url: string, prefix: string): string {
  if (!url) return ''
  return url.startsWith(prefix) ? url.slice(prefix.length).replace(/\/$/, '') : url
}
function toUrl(handle: string, prefix: string): string {
  if (!handle) return ''
  return handle.startsWith('https://') || handle.startsWith('http://') ? handle : prefix + handle.replace(/\/$/, '')
}

function ContactsSection({ me, onSave, extra }: { me: MeData; onSave: (patch: MePatchReq) => Promise<void>; extra?: (editing: boolean) => React.ReactNode }) {
  const [d, setD] = useState({ email: '', phone: '', linkedin: '', github: '', x: '', website: '' })

  const editor = useSectionEditor(
    () => setD({
      email: me.email ?? '', phone: me.phone ?? '',
      linkedin: toHandle(me.linkedin ?? '', LINKEDIN_PREFIX),
      github: toHandle(me.github ?? '', GITHUB_PREFIX),
      x: toHandle(me.x ?? '', X_PREFIX),
      website: me.website ?? '',
    }),
    () => onSave({
      email: d.email || null, phone: d.phone || null,
      linkedin: toUrl(d.linkedin, LINKEDIN_PREFIX) || null,
      github: toUrl(d.github, GITHUB_PREFIX) || null,
      x: toUrl(d.x, X_PREFIX) || null,
      website: d.website || null,
    }),
  )

  const rows: [string, string, boolean][] = [
    ['Email', me.email ?? '', false], ['Phone', me.phone ?? '', false],
    ['LinkedIn', me.linkedin ?? '', true], ['GitHub', me.github ?? '', true], ['X', me.x ?? '', true], ['Website', me.website ?? '', true],
  ]
  const field = (label: string, key: keyof typeof d, prefix: string, type = 'text', placeholder = '') => <div className="files-band-row">
    <label>{label}</label>
    <div>{prefix ? <span>{prefix}</span> : null}
      <input type={type} value={d[key]} placeholder={placeholder} className={prefix ? 'is-handle' : undefined}
        onChange={(e) => setD({ ...d, [key]: e.target.value })}/>
    </div>
  </div>

  return <Part id="profile-contacts" title="Contacts and links" description="Used to fill in application forms.">
    {editor.editing ? <div className="files-band">
      {field('Email', 'email', '', 'email')}
      {field('Phone', 'phone', '', 'tel')}
      {field('LinkedIn', 'linkedin', 'linkedin.com/in/', 'text', 'your-handle')}
      {field('GitHub', 'github', 'github.com/', 'text', 'your-handle')}
      {field('X', 'x', 'x.com/', 'text', 'your-handle')}
      {field('Website', 'website', '', 'url', 'https://')}
      <div className="files-band-actions">
        <button type="button" className="flat-btn is-dark" disabled={editor.saving} onClick={editor.onSave}>{editor.saving ? 'Saving…' : 'Save'}</button>
        <button type="button" className="flat-btn" disabled={editor.saving} onClick={editor.onCancel}>Cancel</button>
      </div>
    </div> : <div className="files-contact-list" onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) editor.onEdit() }}>
      {rows.map(([label, value, link]) => <div className="files-contact-row" key={label}>
        <span className="files-contact-label">{label}</span>
        <span className="files-contact-value">
          {!value ? <NotSet/> : link ? <a href={value} target="_blank" rel="noreferrer">{bare(value)}</a> : value}
        </span>
        <button type="button" className="profile-pencil" title={`Edit ${label}`} aria-label={`Edit ${label}`} onClick={editor.onEdit}><Icon name="pencil" size={16}/></button>
      </div>)}
    </div>}
    {extra?.(editor.editing)}
  </Part>
}

export function FilesTab({ me, saveMe, proposals, onOpenSettings }: FilesTabProps) {
  const documents = useDocuments()
  const { state } = documents
  const all = state.status === 'ok' ? state.documents : []
  const analysing = all.some((d) => d.state === 'analysing')
  const wasAnalysing = useRef(false)
  const { reload } = proposals

  useEffect(() => { void reload() }, [reload])
  useEffect(() => {
    if (wasAnalysing.current && !analysing) void reload()
    wasAnalysing.current = analysing
  }, [analysing, reload])

  return <div className="profile-cols-files">
    <div className="profile-col-files-docs">
      <FilesSection documents={documents} items={all.filter((d) => !d.address)} onOpenSettings={onOpenSettings}/>
      <ContactsSection me={me} onSave={saveMe}
        extra={(editing) => <FetchedPages documents={documents} items={all.filter((d) => d.address)} editing={editing} onOpenSettings={onOpenSettings}/>}/>
    </div>
    <SuggestionsPanel proposals={proposals}/>
  </div>
}
