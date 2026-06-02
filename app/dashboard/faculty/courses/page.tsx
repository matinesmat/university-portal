'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { facultyFetch } from '@/lib/auth/client-session'
import type { Course } from '@/lib/supabase/types'
import { BookOpen, ChevronRight, Loader2, Info } from 'lucide-react'

export default function FacultyCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await facultyFetch('/api/faculty/courses')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load courses')
      setCourses(data.courses || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Courses</h1>
            <p className="text-slate-600 text-sm mt-1">
              Courses assigned to you by the registration office. You can view details, update
              course content, see your timetable, and view enrolled students. Creating or deleting
              courses is not available here.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          To add or remove courses, change credits, or reassign instructors, contact the{' '}
          <strong>registration office</strong>.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {courses.length === 0 ? (
        <p className="text-slate-600">No courses assigned yet. Contact the registration office.</p>
      ) : (
        <div className="grid gap-4">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/dashboard/faculty/courses/${course.id}`}
              className="bg-white rounded-xl border border-slate-200 p-5 hover:border-primary-300 hover:shadow-sm transition-all group"
            >
              <div className="flex justify-between items-start gap-4">
                <div>
                  <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-1 rounded">
                    {course.code}
                  </span>
                  <h3 className="text-lg font-semibold mt-2 text-slate-900">{course.name}</h3>
                  <p className="text-sm text-slate-600 capitalize mt-1">
                    {course.semester_type} {course.academic_year} · {course.credits} credits ·{' '}
                    <span className="capitalize">{course.status}</span>
                  </p>
                  <p className="text-sm text-slate-500 mt-2">
                    {course.current_enrollment} / {course.max_enrollment} students enrolled
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-primary-600 shrink-0 mt-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
