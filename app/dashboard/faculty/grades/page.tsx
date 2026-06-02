'use client'

import { useCallback, useEffect, useState } from 'react'
import { facultyFetch } from '@/lib/auth/client-session'
import type { Course, Enrollment, GradeHistory, UserProfile } from '@/lib/supabase/types'
import { computeEnrollmentGrade } from '@/lib/faculty/grades'
import { FileText, Loader2, Save, Send, History } from 'lucide-react'

type EnrollmentRow = Enrollment & { student?: UserProfile }

export default function FacultyGradesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([])
  const [history, setHistory] = useState<GradeHistory[]>([])
  const [finalized, setFinalized] = useState(false)
  const [draft, setDraft] = useState<Record<string, { mid?: string; final?: string; assign?: string }>>({})
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showHistory, setShowHistory] = useState(false)

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  useEffect(() => {
    facultyFetch('/api/faculty/courses')
      .then((r) => r.json())
      .then((d) => {
        setCourses(d.courses || [])
        if (d.courses?.[0]) setCourseId(d.courses[0].id)
      })
      .finally(() => setLoading(false))
  }, [])

  const loadGrades = useCallback(async () => {
    if (!courseId) return
    setLoading(true)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}/grades`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load grades')
      setEnrollments(data.enrollments || [])
      setHistory(data.history || [])
      const fin = (data.enrollments || []).some((e: Enrollment) => e.grades_finalized)
      setFinalized(fin)
      const d: Record<string, { mid?: string; final?: string; assign?: string }> = {}
      for (const e of data.enrollments || []) {
        d[e.id] = {
          mid: e.midterm_score != null ? String(e.midterm_score) : '',
          final: e.final_score != null ? String(e.final_score) : '',
          assign: e.assignment_score != null ? String(e.assignment_score) : '',
        }
      }
      setDraft(d)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    if (courseId) loadGrades()
  }, [courseId, loadGrades])

  const saveGrades = async () => {
    setActing(true)
    try {
      const updates = Object.entries(draft).map(([enrollmentId, v]) => ({
        enrollmentId,
        midtermScore: v.mid === '' ? null : Number(v.mid),
        finalScore: v.final === '' ? null : Number(v.final),
        assignmentScore: v.assign === '' ? null : Number(v.assign),
      }))
      const res = await facultyFetch(`/api/faculty/courses/${courseId}/grades`, {
        method: 'PATCH',
        body: JSON.stringify({ updates }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      showMsg('success', 'Grades saved.')
      loadGrades()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setActing(false)
    }
  }

  const submitFinal = async () => {
    if (!confirm('Submit final grades? You will not be able to edit them afterward without registration office approval.')) {
      return
    }
    setActing(true)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}/grades/submit`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit')
      showMsg('success', data.message || 'Final grades submitted.')
      loadGrades()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to submit')
    } finally {
      setActing(false)
    }
  }

  const preview = (eid: string) => {
    const v = draft[eid]
    if (!v) return { letter: '—', pct: null }
    const g = computeEnrollmentGrade(
      v.mid === '' ? null : Number(v.mid),
      v.final === '' ? null : Number(v.final),
      v.assign === '' ? null : Number(v.assign)
    )
    return { letter: g.letter || '—', pct: g.percentage }
  }

  if (loading && courses.length === 0) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileText className="h-7 w-7" />
          Grades Management
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Enter midterm, final, and assignment scores (0–20 scale). Letter grades are calculated
          automatically. Submit final grades when ready.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs text-slate-600 block mb-1">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm min-w-[220px]"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>
        {!finalized && (
          <>
            <button
              type="button"
              onClick={saveGrades}
              disabled={acting || !courseId}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {acting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save grades
            </button>
            <button
              type="button"
              onClick={submitFinal}
              disabled={acting || !courseId}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Submit final grades
            </button>
          </>
        )}
        {finalized && (
          <span className="text-sm font-medium text-green-700 bg-green-50 px-3 py-2 rounded-lg border border-green-200">
            Final grades submitted
          </span>
        )}
        <button
          type="button"
          onClick={() => setShowHistory(!showHistory)}
          className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <History className="h-4 w-4" />
          Grade history
        </button>
      </div>

      {showHistory && (
        <div className="bg-slate-50 rounded-xl border p-4 max-h-48 overflow-y-auto text-xs space-y-1">
          {history.length === 0 ? (
            <p className="text-slate-500">No grade changes recorded yet.</p>
          ) : (
            history.map((h) => (
              <p key={h.id} className="text-slate-700">
                {new Date(h.created_at).toLocaleString()} — {h.field_name}: {h.old_value || '—'} →{' '}
                {h.new_value || '—'}
              </p>
            ))
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left p-3 font-semibold">Student</th>
              <th className="text-left p-3 font-semibold">Midterm</th>
              <th className="text-left p-3 font-semibold">Final</th>
              <th className="text-left p-3 font-semibold">Assignment</th>
              <th className="text-left p-3 font-semibold">Result</th>
              <th className="text-left p-3 font-semibold">%</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map((e) => {
              const p = preview(e.id)
              const d = draft[e.id] || {}
              return (
                <tr key={e.id} className="border-b border-slate-100">
                  <td className="p-3">
                    <p className="font-medium">
                      {e.student?.first_name} {e.student?.last_name}
                    </p>
                    <p className="text-xs text-slate-500">{e.student?.student_id}</p>
                  </td>
                  {(['mid', 'final', 'assign'] as const).map((key) => (
                    <td key={key} className="p-2">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        disabled={finalized}
                        value={d[key] ?? ''}
                        onChange={(ev) =>
                          setDraft((prev) => ({
                            ...prev,
                            [e.id]: { ...prev[e.id], [key]: ev.target.value },
                          }))
                        }
                        className="w-16 px-2 py-1 border rounded text-center disabled:bg-slate-100"
                      />
                    </td>
                  ))}
                  <td className="p-3 font-semibold">{p.letter}</td>
                  <td className="p-3 text-slate-600">{p.pct != null ? `${p.pct}%` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {enrollments.length === 0 && (
          <p className="p-8 text-center text-slate-500">No students enrolled in this course.</p>
        )}
      </div>
    </div>
  )
}
