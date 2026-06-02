import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Course,
  Department,
  Enrollment,
  EnrollmentStatus,
  UserProfile,
} from '@/lib/supabase/types'
import { DEFAULT_CREDIT_HOUR_RATE } from './constants'

const ACTIVE_ENROLLMENT: EnrollmentStatus[] = ['pending', 'approved', 'completed']

export type ReportFilters = {
  departmentId?: string
  creditHourRate?: number
}

async function loadStudents(adminClient: SupabaseClient, departmentId?: string) {
  let q = adminClient.from('user_profiles').select('*').eq('role', 'student')
  if (departmentId) q = q.eq('department_id', departmentId)
  const { data } = await q
  return (data || []) as UserProfile[]
}

async function loadDepartments(adminClient: SupabaseClient) {
  const { data } = await adminClient.from('departments').select('*').order('name')
  return (data || []) as Department[]
}

async function loadEnrollmentsWithCourses(adminClient: SupabaseClient) {
  const { data: enrollments } = await adminClient.from('enrollments').select('*')
  const rows = (enrollments || []) as Enrollment[]
  if (rows.length === 0) return { enrollments: [], courses: [] as Course[] }

  const courseIds = [...new Set(rows.map((e) => e.course_id))]
  const { data: courses } = await adminClient.from('courses').select('*').in('id', courseIds)
  return { enrollments: rows, courses: (courses || []) as Course[] }
}

export async function generateOverviewReport(adminClient: SupabaseClient) {
  const [
    { count: studentCount },
    { count: facultyCount },
    { count: publishedCourses },
    { enrollments },
  ] = await Promise.all([
    adminClient.from('user_profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    adminClient.from('user_profiles').select('id', { count: 'exact', head: true }).eq('role', 'faculty'),
    adminClient.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    loadEnrollmentsWithCourses(adminClient),
  ])

  const activeEnrollments = enrollments.filter((e) => ACTIVE_ENROLLMENT.includes(e.status))

  return {
    generatedAt: new Date().toISOString(),
    students: studentCount ?? 0,
    faculty: facultyCount ?? 0,
    publishedCourses: publishedCourses ?? 0,
    totalEnrollments: enrollments.length,
    activeEnrollments: activeEnrollments.length,
  }
}

export async function generateStudentReport(
  adminClient: SupabaseClient,
  filters: ReportFilters = {}
) {
  const [students, departments] = await Promise.all([
    loadStudents(adminClient, filters.departmentId),
    loadDepartments(adminClient),
  ])

  const deptMap = new Map(departments.map((d) => [d.id, d.name]))

  const byDepartment: Record<string, number> = {}
  const byLevel: Record<string, number> = {}
  let active = 0
  let inactive = 0

  students.forEach((s) => {
    if (s.is_active) active++
    else inactive++
    const dept = s.department_id ? deptMap.get(s.department_id) || 'Unassigned' : 'Unassigned'
    byDepartment[dept] = (byDepartment[dept] || 0) + 1
    const level = s.academic_level || 'unknown'
    byLevel[level] = (byLevel[level] || 0) + 1
  })

  const rows = students.map((s) => ({
    studentId: s.student_id || '—',
    name: `${s.first_name} ${s.last_name}`,
    email: s.email,
    department: s.department_id ? deptMap.get(s.department_id) || '—' : '—',
    level: s.academic_level || '—',
    active: s.is_active,
    cgpa: s.cgpa != null ? Number(s.cgpa).toFixed(2) : '—',
    admissionYear: s.admission_year ?? '—',
  }))

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      total: students.length,
      active,
      inactive,
      byDepartment,
      byLevel,
    },
    rows,
  }
}

export async function generateEnrollmentReport(
  adminClient: SupabaseClient,
  filters: ReportFilters = {}
) {
  const [{ enrollments, courses }, departments, students] = await Promise.all([
    loadEnrollmentsWithCourses(adminClient),
    loadDepartments(adminClient),
    loadStudents(adminClient, filters.departmentId),
  ])

  const studentIds = new Set(students.map((s) => s.id))
  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const deptMap = new Map(departments.map((d) => [d.id, d.name]))

  const filtered = filters.departmentId
    ? enrollments.filter((e) => {
        const c = courseMap.get(e.course_id)
        return c && studentIds.has(e.student_id)
      })
    : enrollments

  const byStatus: Record<string, number> = {}
  const byDepartment: Record<string, number> = {}
  const byCourse: Record<string, number> = {}

  filtered.forEach((e) => {
    byStatus[e.status] = (byStatus[e.status] || 0) + 1
    const course = courseMap.get(e.course_id)
    if (course) {
      const dept = deptMap.get(course.department_id) || 'Unknown'
      byDepartment[dept] = (byDepartment[dept] || 0) + 1
      const key = `${course.code} — ${course.name}`
      byCourse[key] = (byCourse[key] || 0) + 1
    }
  })

  const topCourses = Object.entries(byCourse)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([course, count]) => ({ course, count }))

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      total: filtered.length,
      byStatus,
      byDepartment,
      topCourses,
    },
    rows: filtered.map((e) => {
      const course = courseMap.get(e.course_id)
      return {
        status: e.status,
        course: course ? `${course.code} — ${course.name}` : e.course_id,
        department: course ? deptMap.get(course.department_id) || '—' : '—',
        studentId: e.student_id,
        createdAt: e.created_at,
      }
    }),
  }
}

export async function generateDepartmentReport(adminClient: SupabaseClient) {
  const [departments, students, faculty, { enrollments, courses }] = await Promise.all([
    loadDepartments(adminClient),
    adminClient.from('user_profiles').select('*').eq('role', 'student'),
    adminClient.from('user_profiles').select('*').eq('role', 'faculty'),
    loadEnrollmentsWithCourses(adminClient),
  ])

  const studentList = (students.data || []) as UserProfile[]
  const facultyList = (faculty.data || []) as UserProfile[]
  const courseMap = new Map(courses.map((c) => [c.id, c]))

  const rows = departments.map((d) => {
    const deptStudents = studentList.filter((s) => s.department_id === d.id)
    const deptFaculty = facultyList.filter((f) => f.department_id === d.id)
    const deptCourses = courses.filter((c) => c.department_id === d.id)
    const deptEnrollments = enrollments.filter((e) => {
      const c = courseMap.get(e.course_id)
      return c?.department_id === d.id && ACTIVE_ENROLLMENT.includes(e.status)
    })

    return {
      code: d.code,
      name: d.name,
      head: d.head_name || '—',
      students: deptStudents.length,
      activeStudents: deptStudents.filter((s) => s.is_active).length,
      faculty: deptFaculty.length,
      courses: deptCourses.length,
      activeEnrollments: deptEnrollments.length,
    }
  })

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalDepartments: departments.length,
      totalStudents: studentList.length,
      totalFaculty: facultyList.length,
    },
    rows,
  }
}

export async function generateGraduationReport(
  adminClient: SupabaseClient,
  filters: ReportFilters = {}
) {
  const [students, departments] = await Promise.all([
    loadStudents(adminClient, filters.departmentId),
    loadDepartments(adminClient),
  ])

  const deptMap = new Map(departments.map((d) => [d.id, d.name]))
  const byStatus: Record<string, number> = {}

  students.forEach((s) => {
    const status = s.graduation_status || 'not_eligible'
    byStatus[status] = (byStatus[status] || 0) + 1
  })

  const rows = students.map((s) => ({
    studentId: s.student_id || '—',
    name: `${s.first_name} ${s.last_name}`,
    department: s.department_id ? deptMap.get(s.department_id) || '—' : '—',
    graduationStatus: s.graduation_status || 'not_eligible',
    academicStanding: s.academic_standing || '—',
    cgpa: s.cgpa != null ? Number(s.cgpa).toFixed(2) : '—',
    approvedAt: s.graduation_approved_at || '—',
  }))

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      total: students.length,
      byStatus,
      approved: byStatus.approved || 0,
      eligible: byStatus.eligible || 0,
      pendingReview: byStatus.pending_review || 0,
    },
    rows,
  }
}

export async function generateFinancialReport(
  adminClient: SupabaseClient,
  filters: ReportFilters = {}
) {
  const rate = filters.creditHourRate ?? DEFAULT_CREDIT_HOUR_RATE
  const [{ enrollments, courses }, students, departments] = await Promise.all([
    loadEnrollmentsWithCourses(adminClient),
    loadStudents(adminClient, filters.departmentId),
    loadDepartments(adminClient),
  ])

  const studentIds = new Set(students.map((s) => s.id))
  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const deptMap = new Map(departments.map((d) => [d.id, d.name]))

  const billable = enrollments.filter(
    (e) =>
      ['approved', 'completed'].includes(e.status) &&
      (!filters.departmentId || studentIds.has(e.student_id))
  )

  let totalCredits = 0
  const byDepartment: Record<string, { credits: number; amount: number; enrollments: number }> = {}
  const byStudent: Record<string, { credits: number; amount: number; name: string }> = {}

  billable.forEach((e) => {
    const course = courseMap.get(e.course_id)
    if (!course) return
    const credits = course.credits || 0
    totalCredits += credits

    const deptName = deptMap.get(course.department_id) || 'Unknown'
    if (!byDepartment[deptName]) {
      byDepartment[deptName] = { credits: 0, amount: 0, enrollments: 0 }
    }
    byDepartment[deptName].credits += credits
    byDepartment[deptName].amount += credits * rate
    byDepartment[deptName].enrollments += 1

    const student = students.find((s) => s.id === e.student_id)
    const key = e.student_id
    if (!byStudent[key]) {
      byStudent[key] = {
        credits: 0,
        amount: 0,
        name: student ? `${student.first_name} ${student.last_name}` : key,
      }
    }
    byStudent[key].credits += credits
    byStudent[key].amount += credits * rate
  })

  const departmentRows = Object.entries(byDepartment).map(([department, v]) => ({
    department,
    enrollments: v.enrollments,
    creditHours: v.credits,
    estimatedTuition: v.amount,
  }))

  const studentRows = Object.entries(byStudent)
    .map(([id, v]) => ({
      studentId: id,
      name: v.name,
      creditHours: v.credits,
      estimatedTuition: v.amount,
    }))
    .sort((a, b) => b.estimatedTuition - a.estimatedTuition)
    .slice(0, 50)

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      creditHourRate: rate,
      totalBillableEnrollments: billable.length,
      totalCreditHours: totalCredits,
      estimatedTotalTuition: totalCredits * rate,
      byDepartment: departmentRows,
    },
    rows: studentRows,
  }
}

export async function generateReport(
  adminClient: SupabaseClient,
  type: string,
  filters: ReportFilters
) {
  switch (type) {
    case 'overview':
      return generateOverviewReport(adminClient)
    case 'students':
      return generateStudentReport(adminClient, filters)
    case 'enrollments':
      return generateEnrollmentReport(adminClient, filters)
    case 'departments':
      return generateDepartmentReport(adminClient)
    case 'graduation':
      return generateGraduationReport(adminClient, filters)
    case 'financial':
      return generateFinancialReport(adminClient, filters)
    default:
      return null
  }
}
