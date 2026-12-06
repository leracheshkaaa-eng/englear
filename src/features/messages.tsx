import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../lib/api'
import type { Conversation, Message, Profile } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Avatar } from '../lib/avatars'
import { Button, inputCls } from '../lib/ui'
import * as I from '../lib/icons'
import { errorMessage } from '../i18n/errors'

/* ============================================================
   Messages between the site team and users: a bell with the unread count in the header,
   a chat with the team for users, and for admins a list of conversations, a chat with any
   user and a message to everyone.
   ============================================================ */

/** Unread count for the bell: checked on load, every minute, when the tab comes back and after reading. */
export function useUnreadMessages(enabled: boolean) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!enabled) return setCount(0)
    let alive = true
    const check = () => api.unreadMessages().then((n) => alive && setCount(n)).catch(() => {})
    check()
    const timer = setInterval(check, 60_000)
    const onFocus = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('englean:messages', check)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('englean:messages', check)
    }
  }, [enabled])
  return count
}

export function BellButton({ count, onClick, active }: { count: number; onClick: () => void; active?: boolean }) {
  const { t } = useTranslation()
  const label = count > 0 ? t('inbox.unread', { count }) : t('inbox.title')
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`relative grid h-9 w-9 place-items-center rounded-full text-lg transition-colors hover:bg-paper hover:text-plum ${active ? 'text-plum' : 'text-mute'}`}
    >
      <I.IconBell />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-warn px-1 text-[11px] leading-none font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  )
}

/** The Messages page with two tabs: the chat and the suggestion box. Admins see everyone's. */
export function Inbox({ openUser, tab: initialTab = 'chat' }: { openUser?: string | null; tab?: 'chat' | 'feedback' }) {
  const { t } = useTranslation()
  const { role, userId } = useAuth()
  const [tab, setTab] = useState(initialTab)
  const [fbDot, setFbDot] = useState(false) // something new in the suggestion box
  useEffect(() => {
    const check = () => {
      if (role === 'admin') api.adminFeedback().then((l) => setFbDot(l.some((f) => f.status === 'new'))).catch(() => {})
      else if (userId) api.myFeedback(userId).then((l) => setFbDot(l.some((f) => !f.user_seen))).catch(() => {})
    }
    check()
    window.addEventListener('englean:messages', check)
    return () => window.removeEventListener('englean:messages', check)
  }, [role, userId])
  const [selectedUser, setSelectedUser] = useState(openUser ?? null)
  useEffect(() => setTab(initialTab), [initialTab])
  useEffect(() => setSelectedUser(openUser ?? null), [openUser])
  const admin = role === 'admin'
  const tabCls = (on: boolean) => `rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${on ? 'bg-plum text-paper' : 'text-mute hover:text-ink'}`
  return (
    <>
      <div className="mx-auto mb-4 flex max-w-5xl px-4 sm:px-6">
        <div className="inline-flex gap-1 rounded-full border border-line bg-paper p-1">
          <button className={tabCls(tab === 'chat')} onClick={() => setTab('chat')}>{t('inbox.title')}</button>
          <button className={tabCls(tab === 'feedback')} onClick={() => setTab('feedback')}>
            <I.IconIdea /> {t('feedback.title')}
            {fbDot && tab !== 'feedback' && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-warn align-middle" />}
          </button>
        </div>
      </div>
      {tab === 'chat' ? (
        admin ? <AdminInbox openUser={selectedUser} /> : <UserInbox />
      ) : admin ? (
        <AdminFeedbackList
          onWrite={(id) => {
            setSelectedUser(id)
            setTab('chat')
          }}
        />
      ) : (
        <UserFeedback />
      )}
    </>
  )
}

function UserInbox() {
  const { t } = useTranslation()
  const { userId } = useAuth()
  return (
    <section className="mx-auto max-w-2xl px-4 pb-28 sm:px-6">
      <h2 className="mb-1 font-display text-4xl font-semibold">{t('inbox.title')}</h2>
      <p className="mb-5 text-mute">{t('inbox.hint')}</p>
      {userId && <Chat userId={userId} mine="user" />}
    </section>
  )
}

/** One conversation. `mine` says which side is the viewer: the user, or the team (admin). */
function Chat({ userId, mine, title }: { userId: string; mine: 'user' | 'admin'; title?: React.ReactNode }) {
  const { t, i18n } = useTranslation()
  const [messages, setMessages] = useState<Message[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const list = await api.listMessages(userId)
      setMessages(list)
      const theirs = list.some((m) => m.from_admin === (mine === 'user') && !m.read_at)
      if (theirs) await api.markMessagesRead(mine === 'admin' ? userId : undefined)
    } catch (e) {
      setErr(errorMessage(e))
    }
  }, [userId, mine])

  useEffect(() => {
    setMessages(null)
    load()
    const timer = setInterval(load, 30_000)
    return () => clearInterval(timer)
  }, [load])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages?.length])

  async function send() {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    setErr('')
    try {
      if (mine === 'admin') await api.adminSendMessage(userId, body)
      else await api.sendMessageToTeam(body)
      setText('')
      await load()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const when = (iso: string) =>
    new Date(iso).toLocaleString(i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex flex-col rounded-3xl border border-line bg-paper">
      {title && <div className="border-b border-line px-5 py-3">{title}</div>}
      <div className="max-h-[60vh] min-h-[220px] space-y-3 overflow-y-auto p-4 sm:p-5">
        {messages === null ? (
          <p className="text-sm text-mute">{t('common.loading')}</p>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-mute">{mine === 'user' ? t('inbox.emptyUser') : t('inbox.emptyAdmin')}</p>
        ) : (
          messages.map((m) => {
            const own = m.from_admin === (mine === 'admin')
            return (
              <div key={m.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${own ? 'rounded-br-md bg-plum text-paper' : 'rounded-bl-md bg-lilac text-ink'}`}>
                  {!own && m.from_admin && <p className="mb-0.5 text-xs font-bold text-plum-deep">{t('inbox.team')}</p>}
                  <p className="font-body break-words whitespace-pre-wrap">{m.body}</p>
                  <p className={`mt-1 text-right text-[11px] ${own ? 'text-paper/70' : 'text-mute'}`}>
                    {when(m.created_at)}
                    {own && m.read_at && ` · ${t('inbox.read')}`}
                  </p>
                </div>
              </div>
            )
          })
        )}
        <div ref={end} />
      </div>
      <div className="border-t border-line p-3">
        {err && <p className="mb-2 text-sm text-warn">{err}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            rows={2}
            maxLength={4000}
            placeholder={t('inbox.placeholder')}
            className={`${inputCls} min-h-[48px] flex-1 resize-y`}
          />
          <Button onClick={send} disabled={busy || !text.trim()}>
            <I.IconSend /> <span className="hidden sm:inline">{t('inbox.send')}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function AdminInbox({ openUser }: { openUser: string | null }) {
  const { t, i18n } = useTranslation()
  const [convs, setConvs] = useState<Conversation[] | null>(null)
  const [users, setUsers] = useState<Profile[]>([])
  const [selected, setSelected] = useState<string | 'all' | null>(openUser)
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    api.adminConversations().then(setConvs).catch((e) => setErr(errorMessage(e)))
  }, [])
  useEffect(() => {
    load()
    api.adminListUsers().then(setUsers).catch(() => {})
    const timer = setInterval(load, 30_000)
    window.addEventListener('englean:messages', load)
    return () => {
      clearInterval(timer)
      window.removeEventListener('englean:messages', load)
    }
  }, [load])
  useEffect(() => setSelected(openUser), [openUser])

  const user = users.find((u) => u.id === selected)
  const conv = convs?.find((c) => c.user_id === selected)
  const name = user?.full_name || conv?.full_name || t('common.noName')
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })

  return (
    <section className="mx-auto max-w-5xl px-4 pb-28 sm:px-6">
      <h2 className="mb-5 font-display text-4xl font-semibold">{t('inbox.title')}</h2>
      {err && <p className="mb-4 text-sm text-warn">{err}</p>}
      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        <div className={`space-y-2 ${selected ? 'hidden md:block' : ''}`}>
          <button
            onClick={() => setSelected('all')}
            className={`flex w-full items-center gap-2 rounded-2xl border p-3 text-left font-semibold ${selected === 'all' ? 'border-plum bg-lilac text-plum-deep' : 'border-line bg-paper hover:border-lavender'}`}
          >
            <I.IconFamily className="text-plum" /> {t('inbox.toAll')}
          </button>
          {convs === null ? (
            <p className="p-3 text-sm text-mute">{t('common.loading')}</p>
          ) : convs.length === 0 ? (
            <p className="p-3 text-sm text-mute">{t('inbox.noConversations')}</p>
          ) : (
            convs.map((c) => (
              <button
                key={c.user_id}
                onClick={() => setSelected(c.user_id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${selected === c.user_id ? 'border-plum bg-lilac' : 'border-line bg-paper hover:border-lavender'}`}
              >
                <Avatar id={c.avatar} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{c.full_name || t('common.noName')}</span>
                    <span className="shrink-0 text-[11px] text-mute">{date(c.last_at)}</span>
                  </span>
                  <span className="block truncate text-sm text-mute">
                    {c.last_from_admin && `${t('inbox.you')}: `}
                    {c.last_body}
                  </span>
                </span>
                {c.unread > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warn px-1 text-[11px] font-bold text-white">{c.unread}</span>
                )}
              </button>
            ))
          )}
        </div>

        <div className={selected ? '' : 'hidden md:block'}>
          {selected && (
            <button onClick={() => setSelected(null)} className="mb-2 text-sm font-semibold text-mute hover:text-ink md:hidden">
              ← {t('inbox.back')}
            </button>
          )}
          {selected === 'all' ? (
            <Broadcast count={users.filter((u) => u.role !== 'admin').length} onSent={load} />
          ) : selected ? (
            <Chat
              key={selected}
              userId={selected}
              mine="admin"
              title={
                <span className="flex items-center gap-3">
                  <Avatar id={user?.avatar ?? conv?.avatar} size={32} />
                  <span className="font-semibold">{name}</span>
                </span>
              }
            />
          ) : (
            <div className="grid min-h-[300px] place-items-center rounded-3xl border border-dashed border-line p-6 text-center text-mute">
              {t('inbox.pick')}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Broadcast({ count, onSent }: { count: number; onSent: () => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function send() {
    const body = text.trim()
    if (!body || busy) return
    if (!confirm(t('inbox.toAllConfirm', { count }))) return
    setBusy(true)
    setMsg('')
    try {
      const n = await api.adminSendMessage(null, body)
      setText('')
      setMsg(t('inbox.sentToAll', { count: n }))
      onSent()
    } catch (e) {
      setMsg(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-3xl border border-line bg-paper p-5">
      <h3 className="font-display text-xl font-semibold">{t('inbox.toAll')}</h3>
      <p className="mt-1 mb-3 text-sm text-mute">{t('inbox.toAllHint', { count })}</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        maxLength={4000}
        placeholder={t('inbox.placeholder')}
        className={`${inputCls} w-full resize-y`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={send} disabled={busy || !text.trim()}>
          <I.IconSend /> {t('inbox.send')}
        </Button>
        {msg && <span className="text-sm text-mute">{msg}</span>}
      </div>
    </div>
  )
}

/* ---------------- suggestion box ---------------- */

const KINDS: api.FeedbackKind[] = ['idea', 'complaint', 'bug']
const STATUSES: api.FeedbackStatus[] = ['new', 'planned', 'done', 'declined']
const statusCls: Record<api.FeedbackStatus, string> = {
  new: 'bg-lilac text-plum-deep',
  planned: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  done: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  declined: 'bg-line text-mute',
}
const kindIcon: Record<api.FeedbackKind, string> = { idea: '💡', complaint: '😕', bug: '🐞' }

function StatusBadge({ status }: { status: api.FeedbackStatus }) {
  const { t } = useTranslation()
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusCls[status]}`}>{t(`feedback.status.${status}`)}</span>
}

function UserFeedback() {
  const { t, i18n } = useTranslation()
  const { userId } = useAuth()
  const [kind, setKind] = useState<api.FeedbackKind>('idea')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [list, setList] = useState<api.Feedback[] | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    try {
      const items = await api.myFeedback(userId)
      setList(items)
      if (items.some((f) => !f.user_seen)) await api.markFeedbackSeen()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }, [userId])
  useEffect(() => {
    load()
  }, [load])

  async function send() {
    const body = text.trim()
    if (body.length < 3 || busy) return
    setBusy(true)
    setMsg('')
    try {
      await api.submitFeedback(kind, body)
      setText('')
      setMsg(t('feedback.thanks'))
      load()
    } catch (e) {
      setMsg(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-2xl px-4 pb-28 sm:px-6">
      <h2 className="mb-1 font-display text-4xl font-semibold">{t('feedback.title')}</h2>
      <p className="mb-5 text-mute">{t('feedback.hint')}</p>
      <div className="rounded-3xl border border-line bg-paper p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${kind === k ? 'border-plum bg-lilac text-plum-deep' : 'border-line text-mute hover:border-lavender'}`}
            >
              {kindIcon[k]} {t(`feedback.kind.${k}`)}
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder={t(`feedback.placeholder.${kind}`)}
          className={`${inputCls} w-full resize-y`}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={send} disabled={busy || text.trim().length < 3}>
            <I.IconSend /> {t('feedback.send')}
          </Button>
          {msg && <span className="text-sm text-mute">{msg}</span>}
        </div>
      </div>

      {list && list.length > 0 && (
        <>
          <h3 className="mt-8 mb-3 font-display text-xl font-semibold">{t('feedback.mine')}</h3>
          <div className="space-y-2">
            {list.map((f) => (
              <div key={f.id} className={`rounded-2xl border bg-paper p-4 ${f.user_seen ? 'border-line' : 'border-plum'}`}>
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{kindIcon[f.kind]} {t(`feedback.kind.${f.kind}`)}</span>
                  <StatusBadge status={f.status} />
                  <span className="ml-auto text-xs text-mute">{new Date(f.created_at).toLocaleDateString(i18n.language)}</span>
                </div>
                <p className="font-body break-words whitespace-pre-wrap">{f.body}</p>
                {f.answer && (
                  <p className="mt-2 rounded-xl bg-lilac/60 px-3 py-2 text-sm">
                    <span className="font-bold text-plum-deep">{t('inbox.team')}:</span> {f.answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function AdminFeedbackList({ onWrite }: { onWrite: (userId: string) => void }) {
  const { t, i18n } = useTranslation()
  const [list, setList] = useState<api.AdminFeedback[] | null>(null)
  const [filter, setFilter] = useState<api.FeedbackStatus | 'all'>('new')
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    api.adminFeedback().then(setList).catch((e) => setErr(errorMessage(e)))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const shown = (list ?? []).filter((f) => filter === 'all' || f.status === filter)
  const count = (s: api.FeedbackStatus) => (list ?? []).filter((f) => f.status === s).length

  return (
    <section className="mx-auto max-w-4xl px-4 pb-28 sm:px-6">
      <h2 className="mb-4 font-display text-4xl font-semibold">{t('feedback.title')}</h2>
      {err && <p className="mb-4 text-sm text-warn">{err}</p>}
      <div className="mb-4 flex flex-wrap gap-2">
        {(['new', 'planned', 'done', 'declined', 'all'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${filter === s ? 'border-plum bg-lilac text-plum-deep' : 'border-line text-mute hover:border-lavender'}`}
          >
            {s === 'all' ? t('feedback.all') : t(`feedback.status.${s}`)}
            {s !== 'all' && ` (${count(s)})`}
          </button>
        ))}
      </div>
      {list === null ? (
        <p className="text-sm text-mute">{t('common.loading')}</p>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-6 text-center text-mute">{t('feedback.empty')}</p>
      ) : (
        <div className="space-y-3">
          {shown.map((f) => (
            <AdminFeedbackItem key={f.id} f={f} onSaved={load} onWrite={onWrite} lang={i18n.language} />
          ))}
        </div>
      )}
    </section>
  )
}

function AdminFeedbackItem({ f, onSaved, onWrite, lang }: { f: api.AdminFeedback; onSaved: () => void; onWrite: (id: string) => void; lang: string }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(f.status)
  const [answer, setAnswer] = useState(f.answer ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const changed = status !== f.status || answer.trim() !== (f.answer ?? '')

  async function save() {
    setBusy(true)
    setErr('')
    try {
      await api.adminUpdateFeedback(f.id, status, answer)
      onSaved()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`rounded-2xl border bg-paper p-4 ${f.status === 'new' ? 'border-plum' : 'border-line'}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <Avatar id={f.avatar} size={28} />
        <span className="font-semibold">{f.full_name || t('common.noName')}</span>
        <span>{kindIcon[f.kind]} {t(`feedback.kind.${f.kind}`)}</span>
        <StatusBadge status={f.status} />
        <span className="ml-auto text-xs text-mute">
          {new Date(f.created_at).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <p className="font-body break-words whitespace-pre-wrap">{f.body}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status === s ? 'border-plum bg-lilac text-plum-deep' : 'border-line text-mute hover:border-lavender'}`}
          >
            {t(`feedback.status.${s}`)}
          </button>
        ))}
      </div>
      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder={t('feedback.answerPlaceholder')}
        className={`${inputCls} mt-2 w-full resize-y text-sm`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="soft" onClick={save} disabled={busy || !changed}>{t('feedback.save')}</Button>
        <Button variant="ghost" onClick={() => onWrite(f.user_id)}>{t('inbox.write')}</Button>
        {err && <span className="text-sm text-warn">{err}</span>}
      </div>
    </div>
  )
}
