'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { studentFetch } from '@/lib/auth/client-session'
import type { AdvisingPlan, CurriculumCourseRow } from '@/lib/advising/plan-engine'
import {
  Loader2,
  GraduationCap,
  Layers,
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  BookOpen,
  Filter,
} from 'lucide-react'

type Tab = 'overview' | 'full' | 'completed' | 'remaining'
type FilterType = 'all' | 'required' | 'elective'
type FilterStatus = 'all' | 'completed' | 'in_progress' | 'remaining'

const STATUS_STYLES: Record<CurriculumCourseRow['status'], string> = {
  completed: 'bg-green-100 text-green-800',
  in_progress: 'bg-blue-100 text-blue-800',
  remaining: 'bg-slate-100 text-slate-700',
}

const STATUS_LABELS: Record<CurriculumCourseRow['status'], string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  remaining: 'Remaining',
}

export default function StudentCurriculumPage() {
  const router = useRouter()
  const [plan, setPlan] = useState<AdvisingPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [typeFilter, setTypeFilter] = useState<FilterType>('all')
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all')
  const [semesterFilter, setSemesterFilter] = useState<string>('all')

  useEffect(() => {
    studentFetch('/api/student/curriculum')
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/auth/login')
            return
          }
          throw new Error(data.error || 'Failed to load curriculum')
        }
        setPlan(data.plan)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [router])

  const progress = plan?.curriculumProgress

  const filteredCourses = useMemo(() => {
    if (!plan) return []
    let rows = plan.fullCurriculum
    if (tab === 'completed') rows = rows.filter((r) => r.status === 'completed')
    if (tab === 'remaining') rows = rows.filter((r) => r.status !== 'completed')
    if (typeFilter !== 'all') rows = rows.filter((r) => r.requirementType === typeFilter)
    if (statusFilter !== 'all') rows = rows.filter((r) => r.status === statusFilter)
    if (semesterFilter !== 'all') {
      rows = rows.filter((r) => r.semesterNumber === Number(semesterFilter))
    }
    return rows
  }, [plan, tab, typeFilter, statusFilter, semesterFilter])

  const semesters = useMemo(
    () => [...new Set(plan?.fullCurriculum.map((c) => c.semesterNumber) || [])].sort((a, b) => a - b),
    [plan]
  )

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-slate-500" />
      </div>
    )
  }

  if (error || !plan) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-6 flex gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>{error || 'Could not load curriculum'}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-8 h-8 text-primary-600" />
          Degree Curriculum
        </h1>
        <p className="text-slate-600 mt-1">
          Track your progress toward graduation — completed, remaining, and required courses.
        </p>
      </div>

      {plan.warnings.noDepartment && (
        <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          Your profile has no department assigned. Contact the registration office to link your degree
          program.
        </div>
      )}

      {plan.warnings.emptyPlanCourses && plan.curriculum && (
        <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          Curriculum <strong>{plan.curriculum.code}</strong> exists but has no courses on the study
          plan yet. Ask registration office to sync the semester plan.
        </div>
      )}

      {plan.curriculum && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Program</p>
              <h2 className="text-xl font-bold text-slate-900">{plan.curriculum.name}</h2>
              <p className="text-sm text-slate-600">
                {plan.curriculum.code} · {plan.curriculum.total_semesters} semesters · Semester{' '}
                {plan.student.current_semester ?? '—'} of {plan.curriculum.total_semesters}
              </p>
            </div>
            {progress && (
              <div className="text-right">
                <p className="text-3xl font-bold text-primary-600">{progress.percentByCredits}%</p>
                <p className="text-sm text-slate-600">Graduation progress (credits)</p>
              </div>
            )}
          </div>

          {progress && (
            <div className="mt-4">
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, progress.percentByCredits)}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {progress.creditsCompleted} of {progress.creditsTotal} curriculum credits completed ·{' '}
                {progress.coursesCompleted} of {progress.coursesTotal} courses
              </p>
            </div>
          )}
        </div>
      )}

      {progress && tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Completed"
            value={plan.summary.passedCount}
            sub={`${progress.creditsCompleted} credits`}
            icon={CheckCircle2}
            color="text-green-600"
          />
          <StatCard
            label="Remaining"
            value={plan.summary.remainingCount}
            sub={`${plan.summary.totalRemainingCredits} credits`}
            icon={Circle}
            color="text-slate-600"
          />
          <StatCard
            label="In progress"
            value={plan.inProgress.length}
            sub="Current enrollments"
            icon={Clock}
            color="text-blue-600"
          />
          <StatCard
            label="Required left"
            value={progress.required.remaining}
            sub={`${progress.elective.remaining} electives left`}
            icon={BookOpen}
            color="text-amber-600"
          />
        </div>
      )}

      {progress && tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BreakdownCard
            title="Required courses"
            completed={progress.required.completed}
            total={progress.required.total}
            creditsDone={progress.required.creditsCompleted}
            creditsTotal={progress.required.creditsTotal}
          />
          <BreakdownCard
            title="Elective courses"
            completed={progress.elective.completed}
            total={progress.elective.total}
            creditsDone={progress.elective.creditsCompleted}
            creditsTotal={progress.elective.creditsTotal}
          />
        </div>
      )}

      {progress && tab === 'overview' && progress.bySemester.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            Progress by semester
          </h3>
          <div className="space-y-3">
            {progress.bySemester.map((sem) => {
              const pct = sem.total > 0 ? Math.round((sem.completed / sem.total) * 100) : 0
              return (
                <div key={sem.semesterNumber}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">Semester {sem.semesterNumber}</span>
                    <span className="text-slate-500">
                      {sem.completed}/{sem.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-1">
        {(
          [
            ['overview', 'Overview'],
            ['full', 'Full plan'],
            ['completed', 'Completed'],
            ['remaining', 'Remaining'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 -mb-px ${
              tab === id
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== 'overview' && (
        <>
          <div className="flex flex-wrap gap-3 bg-white rounded-xl border border-slate-200 p-4">
            <Filter className="w-5 h-5 text-slate-400 self-center" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as FilterType)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="all">All types</option>
              <option value="required">Required</option>
              <option value="elective">Elective</option>
            </select>
            {tab === 'full' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as FilterStatus)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In progress</option>
                <option value="remaining">Remaining</option>
              </select>
            )}
            <select
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="all">All semesters</option>
              {semesters.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <CourseTable courses={filteredCourses} showGrade={tab !== 'remaining'} />
        </>
      )}

      {tab === 'overview' && plan.passed.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-900 mb-3">Recently completed</h3>
          <CourseTable
            courses={plan.fullCurriculum.filter((c) => c.status === 'completed').slice(0, 8)}
            showGrade
          />
        </div>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string
  value: number
  sub: string
  icon: typeof CheckCircle2
  color: string
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className={`flex items-center gap-2 mb-2 ${color}`}>
        <Icon className="w-5 h-5" />
        <span className="text-sm font-medium text-slate-600">{label}</span>
      </div>
      <p className="text-3xl font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{sub}</p>
    </div>
  )
}

function BreakdownCard({
  title,
  completed,
  total,
  creditsDone,
  creditsTotal,
}: {
  title: string
  completed: number
  total: number
  creditsDone: number
  creditsTotal: number
}) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <h3 className="font-semibold text-slate-900 mb-3">{title}</h3>
      <p className="text-2xl font-bold text-slate-900">
        {completed} <span className="text-lg font-normal text-slate-500">/ {total}</span>
      </p>
      <p className="text-sm text-slate-600 mt-1">
        {creditsDone} / {creditsTotal} credits · {pct}% done
      </p>
      <div className="h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
        <div className="h-full bg-primary-500 rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function CourseTable({
  courses,
  showGrade = true,
}: {
  courses: CurriculumCourseRow[]
  showGrade?: boolean
}) {
  if (courses.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
        No courses match your filters.
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left p-3 font-semibold text-slate-600">Code</th>
              <th className="text-left p-3 font-semibold text-slate-600">Course</th>
              <th className="text-center p-3 font-semibold text-slate-600">Sem</th>
              <th className="text-center p-3 font-semibold text-slate-600">Type</th>
              <th className="text-center p-3 font-semibold text-slate-600">Credits</th>
              <th className="text-center p-3 font-semibold text-slate-600">Status</th>
              {showGrade && (
                <th className="text-center p-3 font-semibold text-slate-600">Grade</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {courses.map((c) => (
              <tr key={`${c.courseId}-${c.semesterNumber}`} className="hover:bg-slate-50/50">
                <td className="p-3 font-semibold text-primary-700">{c.code}</td>
                <td className="p-3 text-slate-800">{c.name}</td>
                <td className="p-3 text-center text-slate-600">{c.semesterNumber}</td>
                <td className="p-3 text-center capitalize text-slate-600">{c.requirementType}</td>
                <td className="p-3 text-center text-slate-600">{c.credits}</td>
                <td className="p-3 text-center">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[c.status]}`}
                  >
                    {STATUS_LABELS[c.status]}
                  </span>
                </td>
                {showGrade && (
                  <td className="p-3 text-center font-medium text-slate-800">{c.grade || '—'}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
