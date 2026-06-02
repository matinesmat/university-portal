'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAllDepartments } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import type {
  AcademicStanding,
  Department,
  GraduationStatus,
  UserProfile,
} from '@/lib/supabase/types'
import type { TranscriptSummary } from '@/lib/academic/transcript'
import {
  ACADEMIC_STANDING_LABELS,
  GRADUATION_STATUS_LABELS,
  STANDING_STYLES,
  GRADUATION_STYLES,
} from '@/lib/academic/constants'
import { Award, FileText, GraduationCap, Loader2, Download, Search } from 'lucide-react'

type AcademicRecord = {
  student: UserProfile
  department: Department | null
  transcript: TranscriptSummary
  suggestedStanding?: AcademicStanding
}

const STANDING_OPTIONS: AcademicStanding[] = [
  'good_standing',
  'probation',
  'warning',
  'suspension',
  'dean_list',
  'graduated',
]

const GRADUATION_OPTIONS: GraduationStatus[] = [
  'not_eligible',
  'eligible',
  'pending_review',
  'approved',
  'denied',
]

export default function AdminAcademicRecordsPage() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [students, setStudents] = useState<UserProfile[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [record, setRecord] = useState<AcademicRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [recordLoading, setRecordLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [standingFilter, setStandingFilter] = useState('')
  const [graduationFilter, setGraduationFilter] = useState('')

  const [standing, setStanding] = useState<AcademicStanding>('good_standing')
  const [graduationStatus, setGraduationStatus] = useState<GraduationStatus>('not_eligible')
  const [standingNotes, setStandingNotes] = useState('')
  const [graduationNotes, setGraduationNotes] = useState('')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const loadStudents = useCallback(async () => {
    const params = new URLSearchParams()
    if (departmentFilter) params.set('departmentId', departmentFilter)
    if (standingFilter) params.set('academicStanding', standingFilter)
    if (graduationFilter) params.set('graduationStatus', graduationFilter)
    if (search.trim()) params.set('search', search.trim())

    const res = await adminFetch(`/api/admin/academic-records?${params.toString()}`)
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to load students')
      return
    }
    setStudents(data.students || [])
  }, [departmentFilter, standingFilter, graduationFilter, search])

  const loadRecord = useCallback(async (studentId: string) => {
    setRecordLoading(true)
    const res = await adminFetch(`/api/admin/academic-records/${studentId}`)
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to load academic record')
      setRecord(null)
    } else {
      setRecord(data)
      const s = data.student as UserProfile
      setStanding(s.academic_standing || 'good_standing')
      setGraduationStatus(s.graduation_status || 'not_eligible')
      setStandingNotes(s.academic_standing_notes || '')
      setGraduationNotes(s.graduation_notes || '')
    }
    setRecordLoading(false)
  }, [])

  useEffect(() => {
    getAllDepartments().then((d) => {
      setDepartments(d)
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!loading) loadStudents()
  }, [loading, loadStudents])

  useEffect(() => {
    if (selectedId) loadRecord(selectedId)
    else setRecord(null)
  }, [selectedId, loadRecord])

  const deptName = useMemo(
    () => new Map(departments.map((d) => [d.id, d.name])),
    [departments]
  )

  const patchRecord = async (body: Record<string, unknown>) => {
    if (!selectedId) return
    setSaving(true)
    try {
      const res = await adminFetch(`/api/admin/academic-records/${selectedId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Update failed')
      showMsg('success', 'Academic record updated.')
      if (data.record) setRecord(data.record)
      loadStudents()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveStanding = () => {
    patchRecord({
      academicStanding: standing,
      graduationStatus,
      academicStandingNotes: standingNotes,
      graduationNotes,
    })
  }

  const handleApproveGraduation = () => {
    if (!confirm('Approve graduation for this student?')) return
    patchRecord({ approveGraduation: true, graduationNotes })
  }

  const handleMarkEligible = () => {
    patchRecord({ markEligible: true })
  }

  const openTranscript = async () => {
    if (!selectedId) return
    try {
      const res = await adminFetch(`/api/admin/academic-records/${selectedId}/transcript`)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to generate transcript')
      }
      const html = await res.text()
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to open transcript')
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <FileText className="w-8 h-8 text-slate-700" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academic Records</h1>
          <p className="text-slate-600">
            Transcripts, GPA/CGPA, graduation approval, and academic standing
          </p>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search students..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={standingFilter}
            onChange={(e) => setStandingFilter(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All standings</option>
            {STANDING_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {ACADEMIC_STANDING_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            value={graduationFilter}
            onChange={(e) => setGraduationFilter(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All graduation statuses</option>
            {GRADUATION_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {GRADUATION_STATUS_LABELS[g]}
              </option>
            ))}
          </select>
          <ul className="space-y-2 max-h-[420px] overflow-y-auto">
            {students.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full text-left p-3 rounded-lg border text-sm ${
                    selectedId === s.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-medium block">
                    {s.first_name} {s.last_name}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    {s.student_id || s.email}
                  </span>
                  <span className="flex flex-wrap gap-1 mt-1">
                    {s.academic_standing && (
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded ${STANDING_STYLES[s.academic_standing]}`}
                      >
                        {ACADEMIC_STANDING_LABELS[s.academic_standing]}
                      </span>
                    )}
                    {s.cgpa != null && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        CGPA {Number(s.cgpa).toFixed(2)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {students.length === 0 && (
            <p className="text-sm text-slate-500 text-center">No students found.</p>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {!selectedId ? (
            <div className="bg-white rounded-xl border p-8 text-center text-slate-500">
              Select a student to view transcript and academic record.
            </div>
          ) : recordLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : record ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border p-4">
                  <Award className="w-5 h-5 text-purple-600 mb-2" />
                  <p className="text-2xl font-bold">{record.transcript.cgpa.toFixed(2)}</p>
                  <p className="text-xs text-slate-600">CGPA</p>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <p className="text-2xl font-bold">{record.transcript.totalCreditsEarned}</p>
                  <p className="text-xs text-slate-600">Credits earned</p>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <p className="text-2xl font-bold">{record.transcript.gradedCourseCount}</p>
                  <p className="text-xs text-slate-600">Graded courses</p>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <GraduationCap className="w-5 h-5 text-green-600 mb-2" />
                  <p className="text-sm font-semibold capitalize">
                    {GRADUATION_STATUS_LABELS[record.student.graduation_status || 'not_eligible']}
                  </p>
                  <p className="text-xs text-slate-600">Graduation</p>
                </div>
              </div>

              <div className="bg-white rounded-xl border p-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openTranscript()}
                  className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-slate-50"
                >
                  <FileText className="w-4 h-4" />
                  View transcript
                </button>
                <button
                  type="button"
                  onClick={() => openTranscript()}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-primary-600 text-white rounded-lg text-sm hover:bg-primary-700"
                >
                  <Download className="w-4 h-4" />
                  Generate / print
                </button>
                <button
                  type="button"
                  disabled={saving || record.student.graduation_status === 'approved'}
                  onClick={handleApproveGraduation}
                  className="inline-flex items-center gap-2 px-3 py-2 border border-green-200 text-green-800 rounded-lg text-sm hover:bg-green-50 disabled:opacity-50"
                >
                  <GraduationCap className="w-4 h-4" />
                  Approve graduation
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleMarkEligible}
                  className="px-3 py-2 border rounded-lg text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  Mark eligible
                </button>
              </div>

              <div className="bg-white rounded-xl border p-4 space-y-4">
                <h2 className="font-semibold">Academic standing</h2>
                {record.suggestedStanding && (
                  <p className="text-xs text-slate-500">
                    Suggested from CGPA: {ACADEMIC_STANDING_LABELS[record.suggestedStanding]}
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-600">Standing</label>
                    <select
                      value={standing}
                      onChange={(e) => setStanding(e.target.value as AcademicStanding)}
                      className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                    >
                      {STANDING_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {ACADEMIC_STANDING_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-600">Graduation status</label>
                    <select
                      value={graduationStatus}
                      onChange={(e) => setGraduationStatus(e.target.value as GraduationStatus)}
                      className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                    >
                      {GRADUATION_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {GRADUATION_STATUS_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  placeholder="Standing notes"
                  value={standingNotes}
                  onChange={(e) => setStandingNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm min-h-[60px]"
                />
                <textarea
                  placeholder="Graduation notes"
                  value={graduationNotes}
                  onChange={(e) => setGraduationNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm min-h-[60px]"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveStanding}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save academic record'}
                </button>
              </div>

              <div className="bg-white rounded-xl border overflow-hidden">
                <div className="p-4 border-b bg-slate-50">
                  <h2 className="font-semibold">Transcript preview</h2>
                  <p className="text-xs text-slate-600">
                    {record.student.first_name} {record.student.last_name} ·{' '}
                    {deptName.get(record.student.department_id || '') || '—'}
                  </p>
                </div>
                {record.transcript.semesters.length === 0 ? (
                  <p className="p-8 text-center text-slate-500 text-sm">
                    No graded courses on record yet.
                  </p>
                ) : (
                  <div className="divide-y max-h-[480px] overflow-y-auto">
                    {record.transcript.semesters.map((sem) => (
                      <div key={`${sem.academic_year}-${sem.semester_type}-${sem.semester_number}`} className="p-4">
                        <div className="flex justify-between mb-2">
                          <h3 className="font-medium text-sm capitalize">
                            {sem.semester_type} {sem.academic_year} — Sem {sem.semester_number}
                          </h3>
                          <span className="text-xs text-slate-600">
                            GPA {sem.semesterGpa.toFixed(2)}
                          </span>
                        </div>
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-slate-500">
                              <th className="text-left py-1">Code</th>
                              <th className="text-left py-1">Course</th>
                              <th className="text-center py-1">Cr</th>
                              <th className="text-center py-1">Grade</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sem.courses.map((e) => (
                              <tr key={e.id} className="border-t border-slate-100">
                                <td className="py-1 font-mono">{e.course.code}</td>
                                <td className="py-1">{e.course.name}</td>
                                <td className="py-1 text-center">{e.course.credits}</td>
                                <td className="py-1 text-center">{e.grade || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
