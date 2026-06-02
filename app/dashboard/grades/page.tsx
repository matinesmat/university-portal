'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { studentFetch } from '@/lib/auth/client-session'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getStudentEnrollmentsWithCourses } from '@/lib/supabase/queries'
import { buildTranscript } from '@/lib/academic/transcript'
import type { Enrollment, Course, UserProfile, GradeHistory, AcademicStanding } from '@/lib/supabase/types'
import type { TranscriptSummary } from '@/lib/academic/transcript'
import {
  ACADEMIC_STANDING_LABELS,
  GRADUATION_STATUS_LABELS,
  STANDING_STYLES,
  GRADUATION_STYLES,
} from '@/lib/academic/constants'
import {
  Award,
  BookOpen,
  TrendingUp,
  Loader2,
  Filter,
  GraduationCap,
  Calendar,
  History,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

type EnrollmentWithCourse = Enrollment & { course: Course }

type GradesPayload = {
  profile: UserProfile
  enrollments: EnrollmentWithCourse[]
  transcript: TranscriptSummary
  gradeHistory: GradeHistory[]
}

const GRADE_FIELD_LABELS: Record<string, string> = {
  midterm_score: 'Midterm',
  final_score: 'Final exam',
  assignment_score: 'Assignment',
  grade: 'Letter grade',
  grade_points: 'Grade points',
}

function formatScore(value?: number | null) {
  if (value == null) return '—'
  return value <= 20 ? `${value}/20` : `${value}%`
}

function getGradeBadgeColor(grade?: string) {
  if (!grade) return 'bg-slate-100 text-slate-700'
  const g = grade.toUpperCase()
  if (['A', 'A+', 'A-'].includes(g)) return 'bg-green-100 text-green-700'
  if (['B', 'B+', 'B-'].includes(g)) return 'bg-blue-100 text-blue-700'
  if (['C', 'C+', 'C-'].includes(g)) return 'bg-amber-100 text-amber-700'
  if (['D', 'D+', 'D-'].includes(g)) return 'bg-orange-100 text-orange-700'
  if (g === 'F') return 'bg-red-100 text-red-700'
  return 'bg-slate-100 text-slate-700'
}

async function loadGradesFallback(userId: string): Promise<GradesPayload | null> {
  const supabase = createSupabaseClient()
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (!profile) return null

  const allEnrollments = await getStudentEnrollmentsWithCourses(userId)
  const visibleEnrollments = allEnrollments.filter(
    (e) =>
      e.status === 'completed' ||
      e.status === 'approved' ||
      e.grade ||
      e.midterm_score != null ||
      e.final_score != null ||
      e.assignment_score != null
  )

  return {
    profile: profile as UserProfile,
    enrollments: visibleEnrollments,
    transcript: buildTranscript(allEnrollments),
    gradeHistory: [],
  }
}

export default function GradesPage() {
  const router = useRouter()
  const [data, setData] = useState<GradesPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [semesterFilter, setSemesterFilter] = useState<string>('all')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [activeTab, setActiveTab] = useState<'transcript' | 'history'>('transcript')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await studentFetch('/api/student/grades')
        const json = await res.json()
        if (res.ok) {
          setData(json as GradesPayload)
          return
        }
        if (res.status === 401) {
          router.push('/auth/login')
          return
        }

        const supabase = createSupabaseClient()
        const {
          data: { session },
        } = await supabase.auth.getSession()
        if (session?.user?.id) {
          const fallback = await loadGradesFallback(session.user.id)
          if (fallback) {
            setData(fallback)
            return
          }
        }

        throw new Error(json.error || 'Failed to load grades')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load grades')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [router])

  const profile = data?.profile
  const transcript = data?.transcript
  const gradeHistory = data?.gradeHistory || []

  const cgpa = profile?.cgpa ?? transcript?.cgpa ?? 0
  const semesterGpa = profile?.gpa ?? null
  const standing = profile?.academic_standing as AcademicStanding | undefined

  const enrollmentById = useMemo(() => {
    const map = new Map<string, EnrollmentWithCourse>()
    for (const e of data?.enrollments || []) map.set(e.id, e)
    return map
  }, [data?.enrollments])

  const filteredSemesters = useMemo(() => {
    if (!transcript) return []
    return transcript.semesters.filter((sem) => {
      const matchesSemester = semesterFilter === 'all' || sem.semester_type === semesterFilter
      const matchesYear = yearFilter === 'all' || sem.academic_year.toString() === yearFilter
      return matchesSemester && matchesYear
    })
  }, [transcript, semesterFilter, yearFilter])

  const uniqueYears = useMemo(
    () =>
      Array.from(new Set((transcript?.semesters || []).map((s) => s.academic_year))).sort(
        (a, b) => b - a
      ),
    [transcript]
  )
  const uniqueSemesters = useMemo(
    () => Array.from(new Set((transcript?.semesters || []).map((s) => s.semester_type))),
    [transcript]
  )

  const historyRows = useMemo(() => {
    return gradeHistory.map((h) => {
      const enrollment = enrollmentById.get(h.enrollment_id)
      const course = enrollment?.course
      return {
        ...h,
        courseCode: course?.code || '—',
        courseName: course?.name || 'Unknown course',
        fieldLabel: GRADE_FIELD_LABELS[h.field_name] || h.field_name,
      }
    })
  }, [gradeHistory, enrollmentById])

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your grades...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Could not load grades</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Grades & GPA</h1>
          <p className="text-slate-600">
            View midterm, final, and assignment scores, semester history, and academic standing.
          </p>
        </div>
        {standing && (
          <div className="flex flex-col items-start sm:items-end gap-1">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Academic standing
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ${STANDING_STYLES[standing]}`}
            >
              {standing === 'good_standing' || standing === 'graduated' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              {ACADEMIC_STANDING_LABELS[standing]}
            </span>
            {profile?.academic_standing_notes && (
              <p className="text-xs text-slate-500 max-w-xs text-right">{profile.academic_standing_notes}</p>
            )}
          </div>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-purple-600 mb-2">
            <TrendingUp className="w-5 h-5" />
            <span className="text-sm font-medium text-slate-600">CGPA</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{cgpa.toFixed(2)}</p>
          <p className="text-xs text-slate-500 mt-1">Cumulative grade point average</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-blue-600 mb-2">
            <Award className="w-5 h-5" />
            <span className="text-sm font-medium text-slate-600">Semester GPA</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {semesterGpa != null ? semesterGpa.toFixed(2) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile?.current_semester
              ? `Current semester ${profile.current_semester}`
              : 'From academic record'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-green-600 mb-2">
            <BookOpen className="w-5 h-5" />
            <span className="text-sm font-medium text-slate-600">Credits earned</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{transcript?.totalCreditsEarned ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">
            of {transcript?.totalCreditsAttempted ?? 0} attempted
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-amber-600 mb-2">
            <GraduationCap className="w-5 h-5" />
            <span className="text-sm font-medium text-slate-600">Graduation status</span>
          </div>
          {profile?.graduation_status ? (
            <span
              className={`inline-block mt-1 px-2.5 py-1 rounded-full text-sm font-semibold ${GRADUATION_STYLES[profile.graduation_status]}`}
            >
              {GRADUATION_STATUS_LABELS[profile.graduation_status]}
            </span>
          ) : (
            <p className="text-3xl font-bold text-slate-900">—</p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('transcript')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
            activeTab === 'transcript'
              ? 'border-primary-600 text-primary-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Grade history by semester
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
            activeTab === 'history'
              ? 'border-primary-600 text-primary-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <History className="w-4 h-4" />
            Grade changes
            {historyRows.length > 0 && (
              <span className="px-1.5 py-0.5 text-xs rounded-full bg-slate-200">{historyRows.length}</span>
            )}
          </span>
        </button>
      </div>

      {activeTab === 'transcript' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-slate-500" />
              <select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="all">All terms</option>
                {uniqueSemesters.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem.charAt(0).toUpperCase() + sem.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="all">All years</option>
              {uniqueYears.map((year) => (
                <option key={year} value={year.toString()}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          {filteredSemesters.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <Award className="w-14 h-14 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No grades yet</h3>
              <p className="text-slate-600 text-sm">
                Completed courses and recorded scores will appear here by semester.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredSemesters.map((semester) => (
                <div
                  key={`${semester.academic_year}-${semester.semester_type}-${semester.semester_number}`}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"
                >
                  <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 capitalize">
                        {semester.semester_type} {semester.academic_year}
                      </h2>
                      <p className="text-sm text-slate-600">
                        Semester {semester.semester_number} · {semester.courses.length} course
                        {semester.courses.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex gap-6 text-sm">
                      <div>
                        <span className="text-slate-500">Semester GPA </span>
                        <span className="font-bold text-slate-900">{semester.semesterGpa.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Credits </span>
                        <span className="font-bold text-slate-900">
                          {semester.earnedCredits}/{semester.totalCredits}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50/80 border-b border-slate-100">
                        <tr>
                          <th className="text-left p-3 font-semibold text-slate-600">Course</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Midterm</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Final</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Assignment</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Letter</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Points</th>
                          <th className="text-center p-3 font-semibold text-slate-600">Credits</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {semester.courses.map((enrollment) => {
                          const course = enrollment.course
                          if (!course) return null
                          return (
                            <tr key={enrollment.id} className="hover:bg-slate-50/50">
                              <td className="p-3">
                                <span className="font-semibold text-primary-700">{course.code}</span>
                                <span className="text-slate-600 ml-2">{course.name}</span>
                              </td>
                              <td className="p-3 text-center text-slate-700">
                                {formatScore(enrollment.midterm_score)}
                              </td>
                              <td className="p-3 text-center text-slate-700">
                                {formatScore(enrollment.final_score)}
                              </td>
                              <td className="p-3 text-center text-slate-700">
                                {formatScore(enrollment.assignment_score)}
                              </td>
                              <td className="p-3 text-center">
                                {enrollment.grade ? (
                                  <span
                                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${getGradeBadgeColor(enrollment.grade)}`}
                                  >
                                    {enrollment.grade}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="p-3 text-center text-slate-700">
                                {enrollment.grade_points != null
                                  ? enrollment.grade_points.toFixed(2)
                                  : '—'}
                              </td>
                              <td className="p-3 text-center text-slate-700">{course.credits}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          {historyRows.length === 0 ? (
            <div className="p-12 text-center">
              <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 text-sm">No grade changes recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left p-3 font-semibold text-slate-600">Date</th>
                    <th className="text-left p-3 font-semibold text-slate-600">Course</th>
                    <th className="text-left p-3 font-semibold text-slate-600">Field</th>
                    <th className="text-center p-3 font-semibold text-slate-600">Previous</th>
                    <th className="text-center p-3 font-semibold text-slate-600">New</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/50">
                      <td className="p-3 text-slate-600 whitespace-nowrap">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                      <td className="p-3">
                        <span className="font-medium text-slate-900">{row.courseCode}</span>
                        <span className="text-slate-500 text-xs block">{row.courseName}</span>
                      </td>
                      <td className="p-3 text-slate-700">{row.fieldLabel}</td>
                      <td className="p-3 text-center text-slate-500">{row.old_value ?? '—'}</td>
                      <td className="p-3 text-center font-medium text-slate-900">{row.new_value ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
