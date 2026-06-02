'use client'

import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import type { Announcement, AnnouncementAudience } from '@/lib/supabase/types'
import { Bell, Loader2, Megaphone, Send, CalendarClock } from 'lucide-react'

const AUDIENCE_OPTIONS: { value: AnnouncementAudience; label: string }[] = [
  { value: 'students', label: 'Students only' },
  { value: 'faculty', label: 'Faculty only' },
  { value: 'all', label: 'Students & faculty' },
]

const AUDIENCE_LABEL: Record<AnnouncementAudience, string> = {
  students: 'Students',
  faculty: 'Faculty',
  all: 'Everyone',
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [sendingReminder, setSendingReminder] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState<AnnouncementAudience>('students')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 7000)
  }

  const load = useCallback(async () => {
    const res = await adminFetch('/api/admin/announcements')
    const data = await res.json()
    if (res.ok) setAnnouncements(data.announcements || [])
    else showMsg('error', data.error || 'Failed to load announcements')
  }, [])

  useEffect(() => {
    load().finally(() => setLoading(false))
  }, [load])

  const sendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !body.trim()) {
      showMsg('error', 'Title and message are required.')
      return
    }
    setSending(true)
    try {
      const res = await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), message: body.trim(), audience }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to send')
      showMsg('success', `Announcement sent to ${data.sent} recipient(s).`)
      setTitle('')
      setBody('')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to send')
    } finally {
      setSending(false)
    }
  }

  const sendRegistrationReminder = async () => {
    if (
      !confirm(
        'Send a registration reminder to all active students? This uses the currently open semester(s) and deadlines.'
      )
    ) {
      return
    }
    setSendingReminder(true)
    try {
      const res = await adminFetch('/api/admin/announcements/registration-reminder', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to send reminder')
      const terms = (data.semesters || []).map((s: { label: string }) => s.label).join(', ')
      showMsg(
        'success',
        `Registration reminder sent to ${data.sent} student(s)${terms ? ` (${terms})` : ''}.`
      )
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to send reminder')
    } finally {
      setSendingReminder(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Megaphone className="h-7 w-7 text-primary-600" />
          Notifications & Announcements
        </h1>
        <p className="text-slate-600 mt-1">
          Send announcements, notify students or faculty, and trigger registration reminders.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <Send className="h-5 w-5" />
          New announcement
        </h2>
        <form onSubmit={sendAnnouncement} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="e.g. Exam schedule update"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Write the announcement body..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notify</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
              className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {AUDIENCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send announcement
          </button>
        </form>
      </div>

      <div className="bg-amber-50 rounded-xl border border-amber-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-amber-700" />
          Registration reminder
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Sends a reminder to all active students listing semester(s) with registration open and their
          deadlines. Configure semesters under Semester Management first.
        </p>
        <button
          type="button"
          onClick={sendRegistrationReminder}
          disabled={sendingReminder}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {sendingReminder ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
          Send registration reminder
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Recent broadcasts</h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        ) : announcements.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-500">No announcements sent yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {announcements.map((a) => (
              <li key={a.id} className="px-6 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap line-clamp-2">
                      {a.message}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                    {AUDIENCE_LABEL[a.audience]}
                  </span>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-800">
                    {a.recipient_count} notified
                  </span>
                  {a.notification_type === 'registration_reminder' && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                      Registration reminder
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
