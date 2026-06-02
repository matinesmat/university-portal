'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import {
  getFacultyCourses,
  getUsersByRole,
  assignStudentToCourse,
  getEnrollmentsForCourses,
} from '@/lib/supabase/queries'
import type { Course, UserProfile, Enrollment } from '@/lib/supabase/types'
import { Users, Loader2 } from 'lucide-react'

export default function FacultyEnrollmentsPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [students, setStudents] = useState<UserProfile[]>([])
  const [enrollments, setEnrollments] = useState<
    Array<Enrollment & { student?: UserProfile; course?: Course }>
  >([])
  const [userId, setUserId] = useState('')
  const [selectedCourse, setSelectedCourse] = useState('')
  const [selectedStudent, setSelectedStudent] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    const supabase = createSupabaseClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) return

    setUserId(session.user.id)
    const myCourses = await getFacultyCourses(session.user.id)
    setCourses(myCourses)
    setStudents(await getUsersByRole('student'))
    setEnrollments(await getEnrollmentsForCourses(myCourses.map((c) => c.id)))
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCourse || !selectedStudent) return

    const course = courses.find((c) => c.id === selectedCourse)
    if (!course || course.instructor_id !== userId) {
      setMessage('You can only enroll students in your own courses.')
      return
    }

    const result = await assignStudentToCourse(selectedStudent, selectedCourse, userId)
    if (result.success) {
      setMessage('Student enrolled successfully.')
      setSelectedStudent('')
      load()
    } else {
      setMessage(result.error || 'Failed to enroll student')
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center gap-3">
        <Users className="w-8 h-8 text-slate-700" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Enroll Students</h1>
          <p className="text-slate-600">
            Assign students to your courses when permitted by registration office policy
          </p>
        </div>
      </div>

      {message && (
        <div className="p-4 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg text-sm">
          {message}
        </div>
      )}

      {courses.length === 0 ? (
        <p className="text-slate-600">No courses assigned to you yet. Contact the registration office.</p>
      ) : (
        <>
          <form onSubmit={handleAssign} className="bg-white rounded-xl border p-6 grid md:grid-cols-3 gap-4">
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              required
              className="px-3 py-2 border rounded-lg"
            >
              <option value="">Your course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <select
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
              required
              className="px-3 py-2 border rounded-lg"
            >
              <option value="">Student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.first_name} {s.last_name}
                </option>
              ))}
            </select>
            <button type="submit" className="bg-primary-600 text-white py-2 rounded-lg font-medium">
              Assign to course
            </button>
          </form>

          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="text-left p-4">Student</th>
                  <th className="text-left p-4">Course</th>
                  <th className="text-left p-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((e) => (
                  <tr key={e.id} className="border-b">
                    <td className="p-4">
                      {e.student?.first_name} {e.student?.last_name}
                    </td>
                    <td className="p-4">
                      {e.course?.code} — {e.course?.name}
                    </td>
                    <td className="p-4 capitalize">{e.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
