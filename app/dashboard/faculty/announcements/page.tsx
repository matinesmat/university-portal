'use client'

import { useEffect, useState } from 'react'
import { facultyFetch } from '@/lib/auth/client-session'
import type { Course } from '@/lib/supabase/types'
import { Megaphone, Loader2, Send } from 'lucide-react'

export default function FacultyAnnouncementsPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState<'update' | 'warning' | 'general'>('update')
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [history, setHistory] = useState<
    { id: string; title: string; message: string; announcement_type: string; created_at: string; recipient_count: number }[]
  >([])

  useEffect(() => {
    facultyFetch('/api/faculty/courses')
      .then((r) => r.json())
      .then((d) => {
        setCourses(d.courses || [])
        if (d.courses?.[0]) setCourseId(d.courses[0].id)
      })
  }, [])

  useEffect(() => {
    if (!courseId) return
    facultyFetch(`/api/faculty/courses/${courseId}/announcements`)
      .then((r) => r.json())
      .then((d) => setHistory(d.announcements || []))
  }, [courseId, feedback])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    setFeedback(null)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ title, message, type }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to send')
      setFeedback(`Sent to ${data.sent} student(s).`)
      setTitle('')
      setMessage('')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Megaphone className="h-7 w-7" />
          Course Communication
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Send announcements, updates, and academic warnings to students in your courses.
        </p>
      </div>

      <form onSubmit={send} className="bg-white rounded-xl border p-6 space-y-4">
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm"
          required
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as typeof type)}
          className="w-full border rounded-lg px-3 py-2 text-sm"
        >
          <option value="update">Course update</option>
          <option value="warning">Academic warning</option>
          <option value="general">General</option>
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          required
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message to enrolled students..."
          rows={5}
          required
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send to course students
        </button>
        {feedback && <p className="text-sm text-green-700">{feedback}</p>}
      </form>

      {history.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-slate-900">Recent messages</h2>
          {history.map((h) => (
            <div key={h.id} className="bg-white border rounded-lg p-4 text-sm">
              <p className="font-medium">{h.title}</p>
              <p className="text-slate-600 mt-1 line-clamp-2">{h.message}</p>
              <p className="text-xs text-slate-400 mt-2">
                {new Date(h.created_at).toLocaleString()} · {h.recipient_count} notified ·{' '}
                {h.announcement_type}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
