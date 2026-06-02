'use client'

import { useCallback, useEffect, useState } from 'react'
import { facultyFetch } from '@/lib/auth/client-session'
import type { AdvisingPlan, SuggestedCourse } from '@/lib/advising/plan-engine'
import type { AdvisorAcademicNote, UserProfile } from '@/lib/supabase/types'
import {
  UserCheck,
  Loader2,
  AlertTriangle,
  Send,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  Info,
} from 'lucide-react'

type AdviseeRow = {
  student?: UserProfile
  gpa: number | null
  needsWarning: boolean
  assignment?: { id: string; student_id: string }
}

function studentDisplayName(student?: UserProfile) {
  if (!student) return 'Unknown student'
  const name = [student.first_name, student.last_name].filter(Boolean).join(' ').trim()
  return name || student.email || student.student_id || 'Unknown student'
}

export default function FacultyAdvisingPage() {
  const [advisees, setAdvisees] = useState<AdviseeRow[]>([])
  const [warnings, setWarnings] = useState<AdviseeRow[]>([])
  const [notes, setNotes] = useState<AdvisorAcademicNote[]>([])
  const [threshold, setThreshold] = useState(2.0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [plan, setPlan] = useState<AdvisingPlan | null>(null)
  const [planLoading, setPlanLoading] = useState(false)
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set())
  const [recommendNote, setRecommendNote] = useState('')
  const [submittingRec, setSubmittingRec] = useState(false)

  const [noteType, setNoteType] = useState<'note' | 'warning' | 'course_suggestion' | 'plan_approval'>('note')
  const [content, setContent] = useState('')
  const [notify, setNotify] = useState(true)
  const [sendingNote, setSendingNote] = useState(false)

  const showMsg = (type: 'success' | 'error', text: string) => {
    if (type === 'success') {
      setSuccess(text)
      setError(null)
    } else {
      setError(text)
      setSuccess(null)
    }
    setTimeout(() => {
      setSuccess(null)
      setError(null)
    }, 7000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await facultyFetch('/api/faculty/advising')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load')
      setAdvisees(data.advisees || [])
      setWarnings(data.warnings || [])
      setNotes(data.recentNotes || [])
      setThreshold(data.gpaThreshold ?? 2.0)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadPlan = useCallback(async (studentId: string) => {
    if (!studentId) {
      setPlan(null)
      return
    }
    setPlanLoading(true)
    try {
      const res = await facultyFetch(`/api/faculty/advising/students/${studentId}/plan`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load plan')
      setPlan(data.plan)
      setSelectedCourseIds(new Set())
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load advising plan')
      setPlan(null)
    } finally {
      setPlanLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (selectedStudentId) loadPlan(selectedStudentId)
  }, [selectedStudentId, loadPlan])

  const selectStudent = (id: string) => {
    setSelectedStudentId(id)
  }

  const toggleCourse = (courseId: string) => {
    setSelectedCourseIds((prev) => {
      const next = new Set(prev)
      if (next.has(courseId)) next.delete(courseId)
      else next.add(courseId)
      return next
    })
  }

  const submitRecommendations = async () => {
    if (!selectedStudentId || selectedCourseIds.size === 0) return
    setSubmittingRec(true)
    try {
      const res = await facultyFetch(
        `/api/faculty/advising/students/${selectedStudentId}/recommendations`,
        {
          method: 'POST',
          body: JSON.stringify({
            courseIds: [...selectedCourseIds],
            advisorNote: recommendNote,
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit')
      showMsg('success', data.message || 'Recommendations submitted to registration office.')
      setRecommendNote('')
      loadPlan(selectedStudentId)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to submit')
    } finally {
      setSubmittingRec(false)
    }
  }

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault()
    const sid = selectedStudentId
    if (!sid || !content.trim()) return
    setSendingNote(true)
    try {
      const res = await facultyFetch('/api/faculty/advising', {
        method: 'POST',
        body: JSON.stringify({
          studentId: sid,
          noteType,
          content,
          notifyStudent: notify,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setContent('')
      showMsg('success', 'Note saved.')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed')
    } finally {
      setSendingNote(false)
    }
  }

  const suggestable = (plan?.nextSemesterSuggested || plan?.suggested || []).filter(
    (s) => !s.alreadyEnrolled && !s.pendingRecommendation && s.prerequisitesMet
  )

  const remainingEmptyMessage = (() => {
    if (!plan) return ''
    if (plan.warnings.emptyPlanCourses) {
      return 'Curriculum exists but has no courses in semester plans. Registration office: Admin → Curriculum → Sync CE study plan.'
    }
    if (plan.summary.remainingCount === 0 && plan.summary.passedCount > 0) {
      return 'All planned curriculum courses are completed or matched by transcript.'
    }
    return 'No remaining courses on file.'
  })()

  const suggestEmptyMessage = (() => {
    if (!plan) return ''
    if (plan.warnings.emptyPlanCourses) {
      return 'Load the CE semester plan first (Admin → Curriculum → Sync CE study plan).'
    }
    if (plan.nextSemesterEligible.length === 0) {
      return `No eligible courses for semester ${plan.targetSemesterNumber} yet (check prerequisites or passed courses).`
    }
    if (plan.warnings.noPublishedOfferings) {
      return 'Eligible courses found but none are published. Sync CE study plan publishes semester 3–4 offerings, or publish courses in Admin → Courses.'
    }
    return 'No eligible courses available to recommend.'
  })()

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (error && advisees.length === 0) {
    return (
      <div className="p-6 max-w-2xl mx-auto space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="h-7 w-7" />
            My Advisees
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Students assigned to you by the registration office for academic advising.
          </p>
        </div>
        <p className="text-red-700 bg-red-50 border border-red-200 rounded-lg p-4 text-sm">{error}</p>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="h-7 w-7" />
          My Advisees
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          All students assigned to you by the registration office — including those not enrolled in
          your courses. Review progress, validate prerequisites, and submit course recommendations.
          Advisors do not enroll students directly.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          This page is separate from{' '}
          <strong>Class Roster</strong>, which only shows students in courses you teach. Advisees are
          linked here via registration office assignment, not course enrollment.
        </p>
      </div>

      {(error || success) && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            success
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {success || error}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-900 flex items-center gap-2 text-sm">
            <AlertTriangle className="h-5 w-5" />
            GPA warnings (below {threshold})
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm text-amber-800">
            {warnings.map((w) => (
              <li key={w.student?.id}>
                <button
                  type="button"
                  onClick={() => w.student?.id && selectStudent(w.student.id)}
                  className="underline hover:no-underline"
                >
                  {w.student?.first_name} {w.student?.last_name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3 bg-white rounded-xl border overflow-hidden">
          <h2 className="font-semibold p-3 border-b bg-slate-50 text-sm">
            Assigned advisees ({advisees.length})
          </h2>
          <ul className="divide-y max-h-[32rem] overflow-y-auto">
            {advisees.map((a, index) => {
              const studentId = a.student?.id ?? a.assignment?.student_id
              return (
              <li key={a.assignment?.id ?? studentId ?? index}>
                <button
                  type="button"
                  onClick={() => studentId && selectStudent(studentId)}
                  disabled={!studentId}
                  className={`w-full text-left p-3 hover:bg-slate-50 disabled:opacity-50 ${
                    selectedStudentId === studentId ? 'bg-primary-50 border-l-4 border-primary-600' : ''
                  }`}
                >
                  <p className="font-medium text-sm">{studentDisplayName(a.student)}</p>
                  <p className="text-xs text-slate-500">{a.student?.student_id || a.student?.email || '—'}</p>
                  <p
                    className={`text-xs mt-1 ${a.needsWarning ? 'text-red-600 font-medium' : 'text-slate-500'}`}
                  >
                    GPA {a.gpa != null ? a.gpa.toFixed(2) : '—'}
                  </p>
                </button>
              </li>
            )})}
            {advisees.length === 0 && (
              <li className="p-6 text-center text-slate-500 text-sm space-y-2">
                <p>No advisees assigned yet.</p>
                <p className="text-xs">
                  The registration office assigns students to advisors in Admin → Teachers → Assign
                  advisees.
                </p>
              </li>
            )}
          </ul>
        </div>

        <div className="lg:col-span-9 space-y-4">
          {!selectedStudentId ? (
            <div className="bg-white rounded-xl border p-12 text-center text-slate-500">
              Select a student to view their academic plan and recommendations.
            </div>
          ) : planLoading ? (
            <div className="bg-white rounded-xl border p-12 flex justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          ) : plan ? (
            <>
              <div className="bg-white rounded-xl border p-4 flex flex-wrap gap-4 justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {plan.student.first_name} {plan.student.last_name}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {plan.student.student_id} · Semester {plan.student.current_semester ?? '—'} → target{' '}
                    {plan.targetSemesterNumber}
                    {plan.curriculum ? ` · ${plan.curriculum.name}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  <span className="px-2 py-1 rounded-full bg-green-100 text-green-800">
                    {plan.summary.passedCount} passed
                  </span>
                  <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700">
                    {plan.summary.remainingCount} remaining
                  </span>
                  <span className="px-2 py-1 rounded-full bg-blue-100 text-blue-800">
                    {plan.summary.suggestedCount} offered
                  </span>
                  {plan.warnings.lowGpa && (
                    <span className="px-2 py-1 rounded-full bg-red-100 text-red-800">Low GPA</span>
                  )}
                </div>
              </div>

              {plan.warnings.noCurriculum && (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                  No active curriculum found for this student&apos;s department and level.
                </p>
              )}

              {plan.warnings.emptyPlanCourses && (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                  Curriculum <strong>{plan.curriculum?.code}</strong> has no semester courses linked (
                  {plan.summary.planCoursesCount} on plan). Ask registration office to run{' '}
                  <strong>Admin → Curriculum → Sync CE study plan</strong>.
                </p>
              )}

              {plan.curriculum && plan.summary.planCoursesCount > 0 && (
                <p className="text-xs text-slate-500">
                  Plan: {plan.curriculum.code} · {plan.summary.planCoursesCount} courses · target semester{' '}
                  {plan.targetSemesterNumber}
                </p>
              )}

              <PlanSection
                title="Passed subjects"
                icon={CheckCircle2}
                empty="No completed courses recorded yet."
                rows={plan.passed.map((p) => (
                  <tr key={p.courseId} className="border-b">
                    <td className="p-2 font-medium">{p.code}</td>
                    <td className="p-2">{p.name}</td>
                    <td className="p-2">{p.credits}</td>
                    <td className="p-2">{p.grade || '—'}</td>
                  </tr>
                ))}
                headers={['Code', 'Name', 'Credits', 'Grade']}
              />

              <PlanSection
                title="Remaining for graduation"
                icon={GraduationCap}
                empty={remainingEmptyMessage}
                rows={plan.remaining.map((r) => (
                  <tr key={r.courseId} className="border-b">
                    <td className="p-2 font-medium">{r.code}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2 capitalize">{r.requirementType}</td>
                    <td className="p-2">Sem {r.semesterNumber}</td>
                    <td className="p-2">
                      {r.prerequisitesMet ? (
                        <span className="text-green-700">Met</span>
                      ) : (
                        <span className="text-red-600">Missing prereqs</span>
                      )}
                    </td>
                  </tr>
                ))}
                headers={['Code', 'Name', 'Type', 'Plan sem.', 'Prerequisites']}
              />

              <div className="bg-white rounded-xl border overflow-hidden">
                <div className="p-4 border-b bg-slate-50 flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-semibold flex items-center gap-2 text-slate-900">
                    <Sparkles className="h-5 w-5 text-primary-600" />
                    Suggested for next semester
                  </h3>
                  <p className="text-xs text-slate-500">
                    {plan.registrationSemester
                      ? 'Registration is open'
                      : 'Registration may be closed — office can still approve'}
                  </p>
                </div>
                {suggestable.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 text-center">{suggestEmptyMessage}</p>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b">
                          <tr>
                            <th className="p-2 w-10" />
                            <th className="text-left p-2">Code</th>
                            <th className="text-left p-2">Name</th>
                            <th className="text-left p-2">Credits</th>
                            <th className="text-left p-2">Seats</th>
                            <th className="text-left p-2">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {suggestable.map((s) => (
                            <SuggestRow
                              key={s.offeredCourseId}
                              course={s}
                              checked={selectedCourseIds.has(s.offeredCourseId)}
                              onToggle={() => toggleCourse(s.offeredCourseId)}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="p-4 border-t bg-slate-50 space-y-3">
                      <textarea
                        value={recommendNote}
                        onChange={(e) => setRecommendNote(e.target.value)}
                        placeholder="Optional note for registration office..."
                        rows={2}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={submitRecommendations}
                        disabled={submittingRec || selectedCourseIds.size === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        {submittingRec ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        Submit {selectedCourseIds.size} recommendation(s) to registration office
                      </button>
                    </div>
                  </>
                )}
              </div>

              <form onSubmit={submitNote} className="bg-white rounded-xl border p-4 space-y-3">
                <h3 className="font-semibold text-sm text-slate-900">Advising note</h3>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value as typeof noteType)}
                    className="border rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="note">General note</option>
                    <option value="warning">Academic warning</option>
                    <option value="plan_approval">Plan approval</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
                    Notify student
                  </label>
                </div>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={2}
                  placeholder="Optional advising note..."
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sendingNote}
                  className="text-sm px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Save note
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {notes.length > 0 && (
        <div>
          <h2 className="font-semibold mb-2 text-sm text-slate-700">Recent advising notes</h2>
          <ul className="grid sm:grid-cols-2 gap-2">
            {notes.slice(0, 6).map((n) => (
              <li key={n.id} className="bg-white border rounded-lg p-3 text-sm">
                <span className="text-xs uppercase text-slate-500">{n.note_type}</span>
                <p className="mt-1 text-slate-800 line-clamp-2">{n.content}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function PlanSection({
  title,
  icon: Icon,
  empty,
  headers,
  rows,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  empty: string
  headers: string[]
  rows: React.ReactNode[]
}) {
  return (
    <div className="bg-white rounded-xl border overflow-hidden">
      <h3 className="font-semibold p-3 border-b bg-slate-50 flex items-center gap-2 text-sm">
        <Icon className="h-4 w-4" />
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto max-h-48 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b sticky top-0">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="text-left p-2 font-medium text-slate-700">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function SuggestRow({
  course,
  checked,
  onToggle,
}: {
  course: SuggestedCourse
  checked: boolean
  onToggle: () => void
}) {
  return (
    <tr className={`border-b ${checked ? 'bg-primary-50/50' : ''}`}>
      <td className="p-2">
        <input type="checkbox" checked={checked} onChange={onToggle} />
      </td>
      <td className="p-2 font-medium">{course.code}</td>
      <td className="p-2">{course.name}</td>
      <td className="p-2">{course.credits}</td>
      <td className="p-2">
        {course.seatsLeft} / {course.maxEnrollment}
      </td>
      <td className="p-2 text-xs">
        {!course.isPublished && (
          <span className="text-slate-600 mr-1">Catalog (draft)</span>
        )}
        {course.pendingRecommendation && (
          <span className="text-amber-700">Pending approval</span>
        )}
        {course.alreadyEnrolled && <span className="text-slate-600">Enrolled</span>}
        {!course.registrationOpen && !course.alreadyEnrolled && !course.pendingRecommendation && (
          <span className="text-slate-500">Reg. closed</span>
        )}
        {!course.pendingRecommendation &&
          !course.alreadyEnrolled &&
          course.registrationOpen &&
          course.isPublished && <span className="text-green-700">Available</span>}
        {!course.pendingRecommendation &&
          !course.alreadyEnrolled &&
          !course.isPublished && <span className="text-blue-700">Recommendable</span>}
      </td>
    </tr>
  )
}
