'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getCourses, getFaculties, getAllDepartments, enrollInCourse, getStudentEnrollments } from '@/lib/supabase/queries'
import type { Course, Faculty, Department, Enrollment } from '@/lib/supabase/types'
import {
  Search,
  Filter,
  BookOpen,
  Users,
  Clock,
  GraduationCap,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Calendar,
  Award
} from 'lucide-react'

export default function CourseRegistrationPage() {
  const router = useRouter()
  const [courses, setCourses] = useState<Course[]>([])
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [enrolling, setEnrolling] = useState<string | null>(null)
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFaculty, setSelectedFaculty] = useState('')
  const [selectedDepartment, setSelectedDepartment] = useState('')
  const [selectedLevel, setSelectedLevel] = useState('')
  const [selectedSemester, setSelectedSemester] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      const supabase = createSupabaseClient()
      
      // Get user session
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      setUser(session.user)

      // Get user profile
      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (profileData) {
        setProfile(profileData)
        // Load enrollments if student
        if (profileData.role === 'student') {
          const enrolls = await getStudentEnrollments(session.user.id)
          setEnrollments(enrolls)
        }
      }

      // Load faculties and departments
      const [facultiesData, departmentsData] = await Promise.all([
        getFaculties(),
        getAllDepartments()
      ])
      setFaculties(facultiesData)
      setDepartments(departmentsData)

      // Load courses
      await loadCourses()
      setLoading(false)
    }

    loadData()
  }, [router])

  const loadCourses = async () => {
    const filters: any = {
      search: searchQuery || undefined,
      facultyId: selectedFaculty || undefined,
      departmentId: selectedDepartment || undefined,
      academicLevel: selectedLevel || undefined,
      semesterType: selectedSemester || undefined,
    }

    const coursesData = await getCourses(filters)
    setCourses(coursesData)
  }

  useEffect(() => {
    loadCourses()
  }, [searchQuery, selectedFaculty, selectedDepartment, selectedLevel, selectedSemester])

  const handleEnroll = async (courseId: string) => {
    if (!user || profile?.role !== 'student') return

    setEnrolling(courseId)
    const result = await enrollInCourse(user.id, courseId)

    if (result.success) {
      // Reload enrollments
      const enrolls = await getStudentEnrollments(user.id)
      setEnrollments(enrolls)
      // Reload courses to update enrollment counts
      await loadCourses()
    } else {
      alert(result.error || 'Failed to enroll in course')
    }

    setEnrolling(null)
  }

  const isEnrolled = (courseId: string) => {
    return enrollments.some(e => e.course_id === courseId && e.status !== 'dropped')
  }

  const getEnrollmentStatus = (courseId: string) => {
    const enrollment = enrollments.find(e => e.course_id === courseId)
    return enrollment?.status
  }

  const getAvailableSeats = (course: Course) => {
    return course.max_enrollment - course.current_enrollment
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading courses...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">Course Registration</h1>
              <p className="text-slate-600 mt-1">Browse and register for available courses</p>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <Filter className="w-5 h-5" />
              <span>Filters</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search courses by name, code, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          {/* Filters */}
          {showFilters && (
            <div className="mt-4 p-4 bg-slate-50 rounded-lg grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Faculty</label>
                <select
                  value={selectedFaculty}
                  onChange={(e) => {
                    setSelectedFaculty(e.target.value)
                    setSelectedDepartment('')
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">All Faculties</option>
                  {faculties.map((faculty) => (
                    <option key={faculty.id} value={faculty.id}>
                      {faculty.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Department</label>
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  disabled={!selectedFaculty}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 disabled:bg-slate-100"
                >
                  <option value="">All Departments</option>
                  {departments
                    .filter((dept) => !selectedFaculty || dept.faculty_id === selectedFaculty)
                    .map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Academic Level</label>
                <select
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">All Levels</option>
                  <option value="undergraduate">Undergraduate</option>
                  <option value="graduate">Graduate</option>
                  <option value="doctoral">Doctoral</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Semester</label>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">All Semesters</option>
                  <option value="fall">Fall</option>
                  <option value="spring">Spring</option>
                  <option value="summer">Summer</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Courses Grid */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {courses.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-slate-900 mb-2">No courses found</h3>
            <p className="text-slate-600">Try adjusting your filters or search query</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => {
              const enrolled = isEnrolled(course.id)
              const status = getEnrollmentStatus(course.id)
              const availableSeats = getAvailableSeats(course)
              const isFull = availableSeats <= 0

              return (
                <div
                  key={course.id}
                  className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all"
                >
                  {/* Course Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-1 bg-primary-100 text-primary-700 text-xs font-semibold rounded">
                          {course.code}
                        </span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded capitalize">
                          {course.academic_level}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 mb-1">{course.name}</h3>
                    </div>
                    {enrolled && (
                      <div className="flex-shrink-0">
                        {status === 'approved' && (
                          <CheckCircle2 className="w-6 h-6 text-green-600" />
                        )}
                        {status === 'pending' && (
                          <AlertCircle className="w-6 h-6 text-amber-600" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Course Description */}
                  {course.description && (
                    <p className="text-sm text-slate-600 mb-4 line-clamp-2">{course.description}</p>
                  )}

                  {/* Course Details */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Award className="w-4 h-4" />
                      <span>{course.credits} Credits</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Users className="w-4 h-4" />
                      <span>
                        {course.current_enrollment} / {course.max_enrollment} enrolled
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Calendar className="w-4 h-4" />
                      <span className="capitalize">
                        {course.semester_type} {course.academic_year}
                      </span>
                    </div>
                    {course.prerequisites_required && (
                      <div className="flex items-center gap-2 text-sm text-amber-600">
                        <AlertCircle className="w-4 h-4" />
                        <span>Prerequisites required</span>
                      </div>
                    )}
                  </div>

                  {/* Enrollment Status */}
                  <div className="pt-4 border-t border-slate-200">
                    {enrolled ? (
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-700 capitalize">
                          Status: {status}
                        </span>
                        <button
                          onClick={() => router.push('/dashboard/my-courses')}
                          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                        >
                          View Details
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div>
                          {isFull ? (
                            <span className="text-sm text-red-600 font-medium">Course Full</span>
                          ) : (
                            <span className="text-sm text-slate-600">
                              {availableSeats} seats available
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleEnroll(course.id)}
                          disabled={isFull || enrolling === course.id}
                          className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                        >
                          {enrolling === course.id ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Enrolling...
                            </>
                          ) : (
                            'Enroll'
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Results Count */}
        {courses.length > 0 && (
          <div className="mt-8 text-center text-sm text-slate-600">
            Showing {courses.length} course{courses.length !== 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  )
}

