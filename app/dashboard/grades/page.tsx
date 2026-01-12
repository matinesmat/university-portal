'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getStudentEnrollmentsWithCourses } from '@/lib/supabase/queries'
import type { Enrollment, Course, SemesterType } from '@/lib/supabase/types'
import {
  Award,
  BookOpen,
  TrendingUp,
  FileText,
  Loader2,
  Filter,
  Download,
  GraduationCap,
  Calendar,
  BarChart3,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'

interface EnrollmentWithCourse extends Enrollment {
  course: Course
}

interface SemesterGrades {
  semester_type: SemesterType
  academic_year: number
  semester_number: number
  courses: EnrollmentWithCourse[]
  totalCredits: number
  earnedCredits: number
  gpa: number
}

export default function GradesPage() {
  const router = useRouter()
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [semesterFilter, setSemesterFilter] = useState<string>('all')
  const [yearFilter, setYearFilter] = useState<string>('all')

  useEffect(() => {
    const loadGrades = async () => {
      const supabase = createSupabaseClient()
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      const enrollmentsData = await getStudentEnrollmentsWithCourses(session.user.id)
      // Only show completed courses or courses with grades
      const gradedEnrollments = enrollmentsData.filter(
        e => e.status === 'completed' || (e.grade && e.status === 'approved')
      )
      setEnrollments(gradedEnrollments)
      setLoading(false)
    }

    loadGrades()
  }, [router])

  // Calculate GPA from grade points
  const calculateGPA = (courses: EnrollmentWithCourse[]): number => {
    const gradedCourses = courses.filter(c => c.grade_points !== null && c.grade_points !== undefined && c.course)
    if (gradedCourses.length === 0) return 0

    const totalPoints = gradedCourses.reduce((sum, e) => {
      return sum + (e.grade_points || 0) * (e.course?.credits || 0)
    }, 0)
    
    const totalCredits = gradedCourses.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
    
    return totalCredits > 0 ? totalPoints / totalCredits : 0
  }

  // Group enrollments by semester
  const groupBySemester = (): SemesterGrades[] => {
    const semesterMap = new Map<string, EnrollmentWithCourse[]>()

    enrollments.forEach(enrollment => {
      if (!enrollment.course) return
      
      const key = `${enrollment.course.academic_year}-${enrollment.course.semester_type}-${enrollment.course.semester_number}`
      if (!semesterMap.has(key)) {
        semesterMap.set(key, [])
      }
      semesterMap.get(key)!.push(enrollment)
    })

    const semesters: SemesterGrades[] = Array.from(semesterMap.entries()).map(([key, courses]) => {
      const firstCourse = courses[0].course
      const totalCredits = courses.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
      const earnedCredits = courses
        .filter(e => e.grade && e.grade_points && (e.grade_points >= 1.0))
        .reduce((sum, e) => sum + (e.course?.credits || 0), 0)
      const gpa = calculateGPA(courses)

      return {
        semester_type: firstCourse.semester_type,
        academic_year: firstCourse.academic_year,
        semester_number: firstCourse.semester_number,
        courses: courses.sort((a, b) => {
          // Sort by course code
          return (a.course?.code || '').localeCompare(b.course?.code || '')
        }),
        totalCredits,
        earnedCredits,
        gpa
      }
    })

    // Sort by academic year (descending) and semester
    return semesters.sort((a, b) => {
      if (b.academic_year !== a.academic_year) {
        return b.academic_year - a.academic_year
      }
      const semesterOrder = { fall: 3, spring: 1, summer: 2 }
      return (semesterOrder[b.semester_type] || 0) - (semesterOrder[a.semester_type] || 0)
    })
  }

  const getGradeColor = (grade?: string) => {
    if (!grade) return 'text-slate-500'
    
    const gradeUpper = grade.toUpperCase()
    if (['A', 'A+', 'A-'].includes(gradeUpper)) return 'text-green-600'
    if (['B', 'B+', 'B-'].includes(gradeUpper)) return 'text-blue-600'
    if (['C', 'C+', 'C-'].includes(gradeUpper)) return 'text-amber-600'
    if (['D', 'D+', 'D-'].includes(gradeUpper)) return 'text-orange-600'
    if (['F'].includes(gradeUpper)) return 'text-red-600'
    return 'text-slate-600'
  }

  const getGradeBadgeColor = (grade?: string) => {
    if (!grade) return 'bg-slate-100 text-slate-700'
    
    const gradeUpper = grade.toUpperCase()
    if (['A', 'A+', 'A-'].includes(gradeUpper)) return 'bg-green-100 text-green-700'
    if (['B', 'B+', 'B-'].includes(gradeUpper)) return 'bg-blue-100 text-blue-700'
    if (['C', 'C+', 'C-'].includes(gradeUpper)) return 'bg-amber-100 text-amber-700'
    if (['D', 'D+', 'D-'].includes(gradeUpper)) return 'bg-orange-100 text-orange-700'
    if (['F'].includes(gradeUpper)) return 'bg-red-100 text-red-700'
    return 'bg-slate-100 text-slate-700'
  }

  const semesters = groupBySemester()
  const cumulativeGPA = calculateGPA(enrollments)
  const totalCredits = enrollments.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
  const earnedCredits = enrollments
    .filter(e => e.grade && e.grade_points && (e.grade_points >= 1.0))
    .reduce((sum, e) => sum + (e.course?.credits || 0), 0)

  // Filter semesters
  const filteredSemesters = semesters.filter(sem => {
    const matchesSemester = semesterFilter === 'all' || sem.semester_type === semesterFilter
    const matchesYear = yearFilter === 'all' || sem.academic_year.toString() === yearFilter
    return matchesSemester && matchesYear
  })

  // Get unique years and semesters for filters
  const uniqueYears = Array.from(new Set(semesters.map(s => s.academic_year))).sort((a, b) => b - a)
  const uniqueSemesters = Array.from(new Set(semesters.map(s => s.semester_type)))

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your grades...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">My Grades</h1>
        <p className="text-slate-600">View your academic transcript and GPA</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-purple-100 rounded-lg">
              <TrendingUp className="w-5 h-5 text-purple-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {cumulativeGPA.toFixed(2)}
          </h3>
          <p className="text-sm text-slate-600">Cumulative GPA</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {earnedCredits}
          </h3>
          <p className="text-sm text-slate-600">Earned Credits</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-green-100 rounded-lg">
              <GraduationCap className="w-5 h-5 text-green-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {totalCredits}
          </h3>
          <p className="text-sm text-slate-600">Total Credits</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-amber-100 rounded-lg">
              <Award className="w-5 h-5 text-amber-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {enrollments.filter(e => e.grade).length}
          </h3>
          <p className="text-sm text-slate-600">Graded Courses</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-slate-600" />
            <select
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">All Semesters</option>
              {uniqueSemesters.map(sem => (
                <option key={sem} value={sem}>
                  {sem.charAt(0).toUpperCase() + sem.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-slate-600" />
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">All Years</option>
              {uniqueYears.map(year => (
                <option key={year} value={year.toString()}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grades List */}
      {filteredSemesters.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Award className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No grades available</h3>
          <p className="text-slate-600 mb-6">
            {enrollments.length === 0
              ? 'You haven\'t completed any courses yet. Grades will appear here once they are recorded.'
              : 'No grades match your selected filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredSemesters.map((semester, index) => (
            <div key={`${semester.academic_year}-${semester.semester_type}-${semester.semester_number}`} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              {/* Semester Header */}
              <div className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 mb-1">
                      {semester.semester_type.charAt(0).toUpperCase() + semester.semester_type.slice(1)} {semester.academic_year}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Semester {semester.semester_number} • {semester.courses.length} course{semester.courses.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="text-sm text-slate-600">Semester GPA</div>
                      <div className="text-2xl font-bold text-slate-900">{semester.gpa.toFixed(2)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-slate-600">Credits</div>
                      <div className="text-2xl font-bold text-slate-900">
                        {semester.earnedCredits} / {semester.totalCredits}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Courses Table */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">Course</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">Course Name</th>
                      <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">Credits</th>
                      <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">Grade</th>
                      <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">Points</th>
                      <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {semester.courses.map((enrollment) => {
                      const course = enrollment.course
                      if (!course) return null

                      return (
                        <tr key={enrollment.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 bg-primary-100 text-primary-700 text-sm font-semibold rounded">
                                {course.code}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-slate-900">{course.name}</div>
                            <div className="text-xs text-slate-500 capitalize">{course.academic_level}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <span className="text-sm text-slate-900">{course.credits}</span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {enrollment.grade ? (
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${getGradeBadgeColor(enrollment.grade)}`}>
                                {enrollment.grade}
                              </span>
                            ) : (
                              <span className="text-sm text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {enrollment.grade_points !== null && enrollment.grade_points !== undefined ? (
                              <span className={`text-sm font-semibold ${getGradeColor(enrollment.grade)}`}>
                                {enrollment.grade_points.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-sm text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {enrollment.final_score !== null && enrollment.final_score !== undefined ? (
                              <span className="text-sm text-slate-600">{enrollment.final_score}%</span>
                            ) : (
                              <span className="text-sm text-slate-400">—</span>
                            )}
                          </td>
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

      {/* Summary Card */}
      {enrollments.length > 0 && (
        <div className="mt-6 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Academic Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-medium text-slate-700 mb-2">Overall Performance</h4>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Cumulative GPA:</span>
                  <span className="font-semibold text-slate-900">{cumulativeGPA.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Total Credits Earned:</span>
                  <span className="font-semibold text-slate-900">{earnedCredits}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Total Credits Attempted:</span>
                  <span className="font-semibold text-slate-900">{totalCredits}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Completion Rate:</span>
                  <span className="font-semibold text-slate-900">
                    {totalCredits > 0 ? ((earnedCredits / totalCredits) * 100).toFixed(1) : 0}%
                  </span>
                </div>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-medium text-slate-700 mb-2">Grade Distribution</h4>
              <div className="space-y-2">
                {['A', 'B', 'C', 'D', 'F'].map(grade => {
                  const count = enrollments.filter(e => e.grade && e.grade.toUpperCase().startsWith(grade)).length
                  return (
                    <div key={grade} className="flex items-center gap-2">
                      <span className="text-sm text-slate-600 w-8">{grade}:</span>
                      <div className="flex-1 bg-slate-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            grade === 'A' ? 'bg-green-500' :
                            grade === 'B' ? 'bg-blue-500' :
                            grade === 'C' ? 'bg-amber-500' :
                            grade === 'D' ? 'bg-orange-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${enrollments.length > 0 ? (count / enrollments.length) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-sm text-slate-600 w-8 text-right">{count}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}










