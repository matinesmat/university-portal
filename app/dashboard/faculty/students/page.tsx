'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { facultyFetch } from '@/lib/auth/client-session'
import type { Course, Enrollment, UserProfile } from '@/lib/supabase/types'
import { computeEnrollmentGrade } from '@/lib/faculty/grades'
import { GraduationCap, Loader2, Info, UserCheck } from 'lucide-react'

type Row = Enrollment & { student?: UserProfile; course?: Course }

export default function FacultyStudentsPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [coursesLoading, setCoursesLoading] = useState(true)

  const load = useCallback(async () => {
    if (!courseId) return
    setLoading(true)
    const res = await facultyFetch(`/api/faculty/courses/${courseId}`)
    const data = await res.json()
    if (res.ok) setRows(data.enrollments || [])
    setLoading(false)
  }, [courseId])

  useEffect(() => {
    setCoursesLoading(true)
    facultyFetch('/api/faculty/courses')
      .then((r) => r.json())
      .then((d) => {
        setCourses(d.courses || [])
        if (d.courses?.[0]) setCourseId(d.courses[0].id)
      })
      .finally(() => setCoursesLoading(false))
  }, [])

  useEffect(() => {
    if (courseId) load()
  }, [courseId, load])

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <GraduationCap className="h-7 w-7" />
          Class Roster
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Students enrolled in courses you teach — grades and attendance only. This list is based on
          course enrollment, not academic advising assignments.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          Looking for students assigned to you as an <strong>advisor</strong> (including those not in
          your classes)? Open{' '}
          <Link href="/dashboard/faculty/advising" className="font-medium underline hover:no-underline inline-flex items-center gap-1">
            <UserCheck className="h-3.5 w-3.5" />
            My Advisees
          </Link>
          . Advisees are assigned by the registration office.
        </p>
      </div>

      {coursesLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white rounded-xl border p-8 text-center text-slate-600 space-y-2">
          <p className="font-medium text-slate-900">No courses assigned to you yet</p>
          <p className="text-sm">
            When you are assigned as instructor, enrolled students will appear here per course.
          </p>
        </div>
      ) : (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Course</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm min-w-[280px]"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="bg-white rounded-xl border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left p-4">Student</th>
                    <th className="text-left p-4">ID</th>
                    <th className="text-left p-4">Status</th>
                    <th className="text-left p-4">Performance</th>
                    <th className="text-left p-4">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => {
                    const perf = computeEnrollmentGrade(
                      e.midterm_score,
                      e.final_score,
                      e.assignment_score
                    )
                    return (
                      <tr key={e.id} className="border-b">
                        <td className="p-4 font-medium">
                          {e.student?.first_name} {e.student?.last_name}
                        </td>
                        <td className="p-4 text-slate-600">{e.student?.student_id || '—'}</td>
                        <td className="p-4 capitalize">{e.status}</td>
                        <td className="p-4 text-slate-600">
                          {perf.percentage != null ? `${perf.percentage}%` : '—'}
                        </td>
                        <td className="p-4 font-medium">{e.grade || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {rows.length === 0 && (
                <p className="p-8 text-center text-slate-500">No students enrolled in this course.</p>
              )}
            </div>
          )}
        </>
      )}

      <p className="text-sm text-slate-500">
        Manage grades in{' '}
        <Link href="/dashboard/faculty/grades" className="text-primary-600 hover:underline">
          Grades
        </Link>
        . Mark attendance in{' '}
        <Link href="/dashboard/faculty/attendance" className="text-primary-600 hover:underline">
          Attendance
        </Link>
        .
      </p>
    </div>
  )
}
