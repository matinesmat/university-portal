'use client'

import { useEffect, useState } from 'react'
import { facultyFetch, getClientAccessToken } from '@/lib/auth/client-session'
import type { Course } from '@/lib/supabase/types'
import { BarChart3, Download, Loader2 } from 'lucide-react'

export default function FacultyReportsPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null)
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)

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
    setLoading(true)
    facultyFetch(`/api/faculty/courses/${courseId}/reports`)
      .then((r) => r.json())
      .then((d) => {
        setSummary(d.summary || null)
        setRows(d.rows || [])
      })
      .finally(() => setLoading(false))
  }, [courseId])

  const exportCsv = async () => {
    const token = await getClientAccessToken()
    if (!token) return
    const res = await fetch(`/api/faculty/courses/${courseId}/reports?format=csv`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'course-grades.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="h-7 w-7" />
          Course Reports
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Performance summaries and grade exports for your assigned courses only.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!courseId}
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export grades (CSV)
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : summary ? (
        <div className="grid sm:grid-cols-4 gap-4">
          <div className="bg-white border rounded-xl p-4">
            <p className="text-xs text-slate-500">Students</p>
            <p className="text-2xl font-bold">{String(summary.totalStudents)}</p>
          </div>
          <div className="bg-white border rounded-xl p-4">
            <p className="text-xs text-slate-500">Graded</p>
            <p className="text-2xl font-bold">{String(summary.graded)}</p>
          </div>
          <div className="bg-white border rounded-xl p-4">
            <p className="text-xs text-slate-500">Class average</p>
            <p className="text-2xl font-bold">
              {summary.averagePercentage != null ? `${summary.averagePercentage}%` : '—'}
            </p>
          </div>
          <div className="bg-white border rounded-xl p-4">
            <p className="text-xs text-slate-500">Finalized</p>
            <p className="text-2xl font-bold">{summary.finalized ? 'Yes' : 'No'}</p>
          </div>
        </div>
      ) : null}

      {!loading && rows.length > 0 && (
        <div className="bg-white rounded-xl border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left p-3">Name</th>
                <th className="text-left p-3">Midterm</th>
                <th className="text-left p-3">Final</th>
                <th className="text-left p-3">Grade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b">
                  <td className="p-3">{String(r.name)}</td>
                  <td className="p-3">{String(r.midterm)}</td>
                  <td className="p-3">{String(r.final)}</td>
                  <td className="p-3 font-medium">{String(r.grade)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
