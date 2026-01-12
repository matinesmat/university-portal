'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getStudentEnrollmentsWithCourses, dropCourse } from '@/lib/supabase/queries'
import type { Enrollment, Course } from '@/lib/supabase/types'
import {
  BookOpen,
  Calendar,
  Award,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Trash2,
  Filter,
  Search,
  GraduationCap,
  FileText
} from 'lucide-react'

interface EnrollmentWithCourse extends Enrollment {
  course: Course
}

export default function MyCoursesPage() {
  const router = useRouter()
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [dropping, setDropping] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const loadEnrollments = async () => {
      const supabase = createSupabaseClient()
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      setUser(session.user)
      const enrollmentsData = await getStudentEnrollmentsWithCourses(session.user.id)
      setEnrollments(enrollmentsData)
      setLoading(false)
    }

    loadEnrollments()
  }, [router])

  const handleDropCourse = async (enrollmentId: string, courseName: string) => {
    if (!confirm(`Are you sure you want to drop "${courseName}"? This action cannot be undone.`)) {
      return
    }

    setDropping(enrollmentId)
    const result = await dropCourse(enrollmentId)

    if (result.success) {
      // Reload enrollments
      const enrollmentsData = await getStudentEnrollmentsWithCourses(user.id)
      setEnrollments(enrollmentsData)
    } else {
      alert(result.error || 'Failed to drop course')
    }

    setDropping(null)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
            <CheckCircle2 className="w-3 h-3" />
            Approved
          </span>
        )
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
            <AlertCircle className="w-3 h-3" />
            Pending
          </span>
        )
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
            <XCircle className="w-3 h-3" />
            Rejected
          </span>
        )
      case 'dropped':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
            <XCircle className="w-3 h-3" />
            Dropped
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
            <GraduationCap className="w-3 h-3" />
            Completed
          </span>
        )
      default:
        return null
    }
  }

  const filteredEnrollments = enrollments.filter((enrollment) => {
    const matchesSearch = 
      enrollment.course?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      enrollment.course?.code?.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesStatus = statusFilter === 'all' || enrollment.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const stats = {
    total: enrollments.length,
    approved: enrollments.filter(e => e.status === 'approved').length,
    pending: enrollments.filter(e => e.status === 'pending').length,
    completed: enrollments.filter(e => e.status === 'completed').length,
    totalCredits: enrollments
      .filter(e => e.status === 'approved' || e.status === 'completed')
      .reduce((sum, e) => sum + (e.course?.credits || 0), 0)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your courses...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">My Courses</h1>
        <p className="text-slate-600">View and manage your course enrollments</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">{stats.total}</h3>
          <p className="text-sm text-slate-600">Total Enrollments</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">{stats.approved}</h3>
          <p className="text-sm text-slate-600">Approved Courses</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-amber-100 rounded-lg">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">{stats.pending}</h3>
          <p className="text-sm text-slate-600">Pending Approval</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Award className="w-5 h-5 text-purple-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">{stats.totalCredits}</h3>
          <p className="text-sm text-slate-600">Total Credits</p>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search courses by name or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-slate-600" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
              <option value="dropped">Dropped</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Courses List */}
      {filteredEnrollments.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">
            {enrollments.length === 0 ? 'No courses enrolled' : 'No courses found'}
          </h3>
          <p className="text-slate-600 mb-6">
            {enrollments.length === 0 
              ? 'Start by registering for courses from the Course Registration page.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {enrollments.length === 0 && (
            <button
              onClick={() => router.push('/dashboard/courses')}
              className="px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
            >
              Browse Courses
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEnrollments.map((enrollment) => {
            const course = enrollment.course
            if (!course) return null

            return (
              <div
                key={enrollment.id}
                className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  {/* Course Info */}
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="px-2.5 py-1 bg-primary-100 text-primary-700 text-sm font-semibold rounded">
                            {course.code}
                          </span>
                          {getStatusBadge(enrollment.status)}
                          <span className="px-2 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded capitalize">
                            {course.academic_level}
                          </span>
                        </div>
                        <h3 className="text-xl font-semibold text-slate-900 mb-2">
                          {course.name}
                        </h3>
                        {course.description && (
                          <p className="text-sm text-slate-600 mb-4 line-clamp-2">
                            {course.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Course Details Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Award className="w-4 h-4 text-slate-400" />
                        <span>{course.credits} Credits</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <span className="capitalize">
                          {course.semester_type} {course.academic_year}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Users className="w-4 h-4 text-slate-400" />
                        <span>
                          {course.current_enrollment} / {course.max_enrollment}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span>
                          Enrolled {new Date(enrollment.enrolled_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Grade Information */}
                    {enrollment.grade && (
                      <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-slate-600" />
                            <span className="text-sm font-medium text-slate-700">Grade:</span>
                            <span className="text-lg font-bold text-slate-900">{enrollment.grade}</span>
                            {enrollment.grade_points && (
                              <span className="text-sm text-slate-600">
                                ({enrollment.grade_points.toFixed(2)} GPA points)
                              </span>
                            )}
                          </div>
                          {enrollment.final_score !== null && enrollment.final_score !== undefined && (
                            <span className="text-sm text-slate-600">
                              Final Score: {enrollment.final_score}%
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Enrollment Dates */}
                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
                      {enrollment.approved_at && (
                        <span>Approved: {new Date(enrollment.approved_at).toLocaleDateString()}</span>
                      )}
                      {enrollment.dropped_at && (
                        <span>Dropped: {new Date(enrollment.dropped_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-2 lg:min-w-[120px]">
                    {(enrollment.status === 'approved' || enrollment.status === 'pending') && (
                      <button
                        onClick={() => handleDropCourse(enrollment.id, course.name)}
                        disabled={dropping === enrollment.id}
                        className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {dropping === enrollment.id ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Dropping...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4" />
                            Drop Course
                          </>
                        )}
                      </button>
                    )}
                    <button
                      onClick={() => router.push(`/dashboard/courses/${course.id}`)}
                      className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Results Count */}
      {filteredEnrollments.length > 0 && (
        <div className="mt-6 text-center text-sm text-slate-600">
          Showing {filteredEnrollments.length} of {enrollments.length} course{enrollments.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  )
}














