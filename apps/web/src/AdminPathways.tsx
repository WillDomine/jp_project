import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react'
import './AdminPathways.css'
import { useAuth } from '@/AuthContext'
import AppHeader from '@/components/AppHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { LessonPlayer } from './Pathways'

type Curriculum = { id: string; slug: string; title: string; description: string | null; level: string | null; color: string; status: 'draft' | 'published' }
type Summary = { id: string; title: string; unit_title: string | null; item_count: number }
type Detail = Curriculum & { lessons: Summary[] }
type Item = { id: string; position: number; type: 'word' | 'sentence'; text: string; reading: string; meaning: string; notes: string | null }
type Lesson = { id: string; curriculum_id: string; slug: string; title: string; unit_title: string | null; goal: string | null; position: number; items: Item[] }
type Values = Record<string, string>

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/pathway${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const issues = data?.issues?.map((i: { path: string; message: string }) => `${i.path}: ${i.message}`).join('\n')
    if (res.status === 409) throw new Error('That already exists. A word can only appear once in a curriculum.')
    throw new Error(issues || data?.error || `Request failed (${res.status})`)
  }
  return data as T
}

const read = (form: HTMLFormElement): Values =>
  Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]))
const filled = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== ''))
// Only the fields that changed; an emptied field is sent as null to clear it
const changes = (next: Values, old: object) =>
  Object.fromEntries(
    Object.entries(next)
      .filter(([k, v]) => v !== ((old as Record<string, unknown>)[k] ?? ''))
      .map(([k, v]) => [k, v || null]),
  )

// Writes the same format as apps/api/lessons, so the dev seed can load it again
function download(name: string, c: Curriculum, lessons: Lesson[]) {
  const data = {
    schema_version: 1,
    curriculum: filled({ slug: c.slug, title: c.title, level: c.level, color: c.color, description: c.description }),
    lessons: lessons
      .filter((l) => l.items.length)
      .map((l) => ({
        ...filled({ slug: l.slug, title: l.title, unit_title: l.unit_title, goal: l.goal }),
        items: l.items.map(({ type, text, reading, meaning, notes }) => filled({ type, text, reading, meaning, notes })),
      })),
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function ItemForm({ item, type, onSave, onCancel }: {
  item?: Item
  type: Item['type']
  onSave: (values: Values) => void
  onCancel: () => void
}) {
  return (
    <form className="pa-form" onSubmit={(e) => { e.preventDefault(); onSave(read(e.currentTarget)) }}>
      <label>Japanese<Input name="text" lang="ja" defaultValue={item?.text} required autoFocus /></label>
      <label>Reading (kana)<Input name="reading" lang="ja" defaultValue={item?.reading} required /></label>
      <label>Meaning<Input name="meaning" defaultValue={item?.meaning} required /></label>
      <label>Note<Input name="notes" defaultValue={item?.notes ?? ''} /></label>
      <input type="hidden" name="type" value={type} />
      <div className="pa-actions">
        <Button type="submit">{item ? `Save ${type}` : `Add ${type}`}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function Editor() {
  const [list, setList] = useState<Curriculum[]>([])
  const [cid, setCid] = useState('')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [lid, setLid] = useState('')
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [version, setVersion] = useState(0) // bump to reload from the server
  const [error, setError] = useState('')
  const [open, setOpen] = useState('') // item id, or new-word / new-sentence
  const [preview, setPreview] = useState<number | null>(null)
  const dirty = useRef(false)

  const fail = (e: unknown) => setError((e as Error).message)

  useEffect(() => {
    api<Curriculum[]>('/curriculums').then((all) => {
      setList(all)
      setCid((id) => id || all[0]?.id || '')
    }, fail)
  }, [version])

  useEffect(() => {
    if (!cid) return
    let stale = false
    api<Detail>(`/curriculums/${cid}`).then((d) => { if (!stale) setDetail(d) }, fail)
    return () => { stale = true }
  }, [cid, version])

  useEffect(() => {
    if (!lid) return
    let stale = false
    api<Lesson>(`/lessons/${lid}`).then((l) => { if (!stale) setLesson(l) }, fail)
    return () => { stale = true }
  }, [lid, version])

  const current = detail?.id === cid ? detail : null
  const shown = lesson?.id === lid ? lesson : null

  const run = async (task: () => Promise<unknown>) => {
    setError('')
    try {
      await task()
      dirty.current = false
      setOpen('')
      setVersion((v) => v + 1)
    } catch (e) {
      fail(e)
    }
  }
  const leave = () => {
    if (dirty.current && !confirm('Discard unsaved changes?')) return false
    dirty.current = false
    setOpen('')
    setError('')
    return true
  }
  const move = (path: string, rows: { id: string }[], i: number, by: number) => {
    const ids = rows.map((r) => r.id)
    ;[ids[i], ids[i + by]] = [ids[i + by], ids[i]]
    void run(() => api(path, 'PUT', { ids }))
  }

  const addLesson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const values = read(form)
    if (!leave()) return
    void run(async () => {
      const made = await api<Lesson>(`/curriculums/${cid}/lessons`, 'POST', filled(values))
      setLid(made.id)
      form.reset()
    })
  }

  const exportAll = () =>
    current && run(async () => {
      const lessons = await Promise.all(current.lessons.map((l) => api<Lesson>(`/lessons/${l.id}`)))
      download(`${current.slug}.json`, current, lessons)
    })

  const importFile = (file: File) =>
    run(async () => api('/import', 'POST', JSON.parse(await file.text())))

  const arrows = (path: string, rows: { id: string }[], i: number, name: string) => (
    <>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(path, rows, i, -1)}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} disabled={i === rows.length - 1} onClick={() => move(path, rows, i, 1)}><ArrowDown /></Button>
    </>
  )

  const section = (type: Item['type'], title: string) => {
    if (!shown) return null
    const rows = shown.items.filter((i) => i.type === type)
    // Reordering swaps within this type but must send every item id
    const swap = (a: Item, b: Item) =>
      run(() => api(`/lessons/${shown.id}/items/order`, 'PUT', {
        ids: shown.items.map((i) => (i.id === a.id ? b.id : i.id === b.id ? a.id : i.id)),
      }))
    const create = (values: Values) => run(() => api(`/lessons/${shown.id}/items`, 'POST', filled(values)))
    return (
      <section>
        <h3>{title} <span>{rows.length}</span></h3>
        <ol className="pa-items">
          {rows.map((item, i) => (
            <li key={item.id}>
              {open === item.id ? (
                <ItemForm item={item} type={type} onCancel={() => { dirty.current = false; setOpen('') }}
                  onSave={(values) => {
                    const patch = changes(values, item)
                    if (Object.keys(patch).length) void run(() => api(`/items/${item.id}`, 'PATCH', patch))
                    else setOpen('')
                  }} />
              ) : (
                <>
                  <div className="pa-jp" lang="ja">
                    {type === 'word' && item.reading !== item.text ? <ruby>{item.text}<rt>{item.reading}</rt></ruby> : item.text}
                    {type === 'sentence' && <small>{item.reading}</small>}
                  </div>
                  <div className="pa-meaning">{item.meaning}{item.notes && <small>{item.notes}</small>}</div>
                  <div className="pa-tools">
                    <Button variant="ghost" size="icon-sm" aria-label={`Move ${item.text} up`} disabled={i === 0} onClick={() => swap(item, rows[i - 1])}><ArrowUp /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Move ${item.text} down`} disabled={i === rows.length - 1} onClick={() => swap(item, rows[i + 1])}><ArrowDown /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${item.text}`} onClick={() => { if (leave()) setOpen(item.id) }}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${item.text}`} onClick={() => confirm(`Delete “${item.text}”?`) && run(() => api(`/items/${item.id}`, 'DELETE'))}><Trash2 /></Button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
        {open === `new-${type}` ? (
          <ItemForm type={type} onSave={create} onCancel={() => { dirty.current = false; setOpen('') }} />
        ) : (
          <Button variant="outline" onClick={() => { if (leave()) setOpen(`new-${type}`) }}>Add a {type}</Button>
        )}
      </section>
    )
  }

  const index = current?.lessons.findIndex((l) => l.id === lid) ?? -1

  return (
    <div className="pa" style={{ '--path-color': current?.color ?? 'var(--primary)' } as CSSProperties}>
      <AppHeader />
      <div className="pa-bar">
        <h1>Lesson editor</h1>
        <select aria-label="Curriculum" value={cid} onChange={(e) => { if (leave()) { setCid(e.target.value); setLid('') } }}>
          {list.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.status})</option>)}
        </select>
        {current && (
          <Button onClick={() => {
            const status = current.status === 'draft' ? 'published' : 'draft'
            if (confirm(status === 'published' ? 'Publish so learners can see it?' : 'Hide from learners?')) void run(() => api(`/curriculums/${cid}`, 'PATCH', { status }))
          }}>
            {current.status === 'draft' ? 'Publish' : 'Unpublish'}
          </Button>
        )}
        <Button variant="outline" disabled={!current?.lessons.length} onClick={exportAll}>Export curriculum</Button>
        <label className="pa-import">
          Import JSON
          <input type="file" accept=".json,application/json" onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void importFile(file)
          }} />
        </label>
        <Link to="/pathways">View pathway</Link>
      </div>
      {error && <p className="pa-error" role="alert">{error}</p>}

      <div className="pa-body">
        <nav aria-label="Lessons">
          <ol>
            {current?.lessons.map((l, i) => (
              <li key={l.id}>
                {l.unit_title !== current.lessons[i - 1]?.unit_title && <h2>{l.unit_title ?? 'No unit'}</h2>}
                <div className="pa-row">
                  <button type="button" aria-current={l.id === lid} onClick={() => { if (leave()) setLid(l.id) }}>
                    <b>{i + 1}</b> {l.title} <small>{l.item_count} items</small>
                  </button>
                  {arrows(`/curriculums/${cid}/lessons/order`, current.lessons, i, l.title)}
                </div>
              </li>
            ))}
          </ol>
          <form className="pa-row" onSubmit={addLesson}>
            <Input name="title" aria-label="New lesson title" placeholder="New lesson title" required />
            <Button type="submit" variant="outline">Add lesson</Button>
          </form>
        </nav>

        <main onChange={() => { dirty.current = true }}>
          {!shown || !current ? (
            <p>{lid ? 'Loading…' : 'Choose a lesson to edit, or add a new one.'}</p>
          ) : (
            <>
              <form key={`${shown.id}|${shown.title}|${shown.unit_title}|${shown.goal}`} className="pa-form" onSubmit={(e) => {
                e.preventDefault()
                const patch = changes(read(e.currentTarget), shown)
                if (Object.keys(patch).length) void run(() => api(`/lessons/${shown.id}`, 'PATCH', patch))
              }}>
                <label>Title<Input name="title" defaultValue={shown.title} required /></label>
                <label>Unit<Input name="unit_title" defaultValue={shown.unit_title ?? ''} placeholder="Unit 1: Greetings" /></label>
                <label className="pa-wide">Goal, shown to learners before the quiz<Textarea name="goal" defaultValue={shown.goal ?? ''} /></label>
                <div className="pa-actions">
                  <Button type="submit">Save lesson</Button>
                  <Button type="button" variant="outline" disabled={!shown.items.length} onClick={() => setPreview(0)}>Preview</Button>
                  <Button type="button" variant="outline" disabled={!shown.items.length} onClick={() => download(`${current.slug}-${String(index + 1).padStart(2, '0')}.json`, current, [shown])}>Export lesson</Button>
                  <Button type="button" variant="destructive" onClick={() => confirm(`Delete “${shown.title}”, its items and all progress on it?`) && run(async () => { await api(`/lessons/${shown.id}`, 'DELETE'); setLid('') })}>Delete lesson</Button>
                </div>
              </form>
              {section('word', 'Words')}
              {section('sentence', 'Sentences')}
            </>
          )}
        </main>
      </div>

      {preview !== null && shown && (
        <div className="pw pa-preview">
          <LessonPlayer lessonId={shown.id} run={preview} preview={{ ...shown, completed: false }}
            onExit={() => setPreview(null)} onRestart={() => setPreview(preview + 1)} onFinished={() => {}} />
        </div>
      )}
    </div>
  )
}

export default function AdminPathways() {
  const { user } = useAuth()
  return user?.role === 'admin' ? <Editor /> : <Navigate to="/home" replace />
}
