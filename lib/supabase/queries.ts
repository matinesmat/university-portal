import { createSupabaseClient } from './client'
import type {
  Faculty,
  Department,
  Course,
  Enrollment,
  Notification,
  UserProfile,
  Timetable,
  DayOfWeek,
  AdvisorAssignment,
  AcademicSemester,
} from './types'
import { isSemesterRegistrationActive } from '@/lib/semester/registration-window'
import { detectTimetableConflicts } from '@/lib/timetable/conflicts'

// Fetch all faculties
export async function getFaculties(): Promise<Faculty[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('faculties')
    .select('*')
    .order('name')

  if (error) {
    console.error('Error fetching faculties:', error)
    console.error('Error details:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code
    })
    throw error // Re-throw to let the component handle it
  }

  return data || []
}

// Fetch departments by faculty
export async function getDepartmentsByFaculty(facultyId: string): Promise<Department[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .eq('faculty_id', facultyId)
    .order('name')

  if (error) {
    console.error('Error fetching departments:', error)
    return []
  }

  return data || []
}

// Fetch all departments
export async function getAllDepartments(): Promise<Department[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .order('name')

  if (error) {
    console.error('Error fetching departments:', error)
    return []
  }

  return data || []
}

// Fetch courses with filters
export async function getCourses(filters?: {
  departmentId?: string
  facultyId?: string
  academicLevel?: string
  semesterType?: string
  search?: string
}): Promise<Course[]> {
  const supabase = createSupabaseClient()
  let query = supabase
    .from('courses')
    .select('*')
    .eq('status', 'published')
    .order('code')

  if (filters?.departmentId) {
    query = query.eq('department_id', filters.departmentId)
  }

  if (filters?.facultyId) {
    query = query.eq('faculty_id', filters.facultyId)
  }

  if (filters?.academicLevel) {
    query = query.eq('academic_level', filters.academicLevel)
  }

  if (filters?.semesterType) {
    query = query.eq('semester_type', filters.semesterType)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching courses:', error)
    return []
  }

  let courses = data || []

  // Client-side search filter
  if (filters?.search) {
    const searchLower = filters.search.toLowerCase()
    courses = courses.filter(
      (course) =>
        course.name.toLowerCase().includes(searchLower) ||
        course.code.toLowerCase().includes(searchLower) ||
        course.description?.toLowerCase().includes(searchLower)
    )
  }

  return courses
}

// Fetch course with details
export async function getCourseById(courseId: string): Promise<Course | null> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .single()

  if (error) {
    console.error('Error fetching course:', error)
    return null
  }

  return data
}

// Fetch student enrollments with course details
export async function getStudentEnrollmentsWithCourses(studentId: string): Promise<Array<Enrollment & { course: Course }>> {
  const supabase = createSupabaseClient()
  
  // First get enrollments
  const { data: enrollments, error: enrollmentsError } = await supabase
    .from('enrollments')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })

  if (enrollmentsError) {
    console.error('Error fetching enrollments:', enrollmentsError)
    return []
  }

  if (!enrollments || enrollments.length === 0) {
    return []
  }

  // Get course IDs
  const courseIds = enrollments.map(e => e.course_id).filter(Boolean)

  // Fetch courses
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('*')
    .in('id', courseIds)

  if (coursesError) {
    console.error('Error fetching courses:', coursesError)
    return enrollments.map(e => ({ ...e, course: null as any }))
  }

  // Combine enrollments with courses
  const courseMap = new Map<string, Course>((courses || []).map((c) => [c.id as string, c as Course]))

  return enrollments
    .map((enrollment) => ({
      ...enrollment,
      course: courseMap.get(enrollment.course_id as string) as Course,
    }))
    .filter((item) => item.course !== undefined)
}

// Fetch student enrollments
export async function getStudentEnrollments(studentId: string): Promise<Enrollment[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('enrollments')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching enrollments:', error)
    return []
  }

  return data || []
}

// Drop a course (update enrollment status to dropped)
export async function dropCourse(enrollmentId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()
  
  const { error } = await supabase
    .from('enrollments')
    .update({
      status: 'dropped',
      dropped_at: new Date().toISOString()
    })
    .eq('id', enrollmentId)

  if (error) {
    console.error('Error dropping course:', error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

export async function getAcademicSemesters(): Promise<AcademicSemester[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('academic_semesters')
    .select('*')
    .order('academic_year', { ascending: false })

  if (error) {
    console.error('Error fetching academic semesters:', error)
    return []
  }
  return (data || []) as AcademicSemester[]
}

export async function isStudentRegistrationOpen(): Promise<boolean> {
  const semesters = await getAcademicSemesters()
  return semesters.some(isSemesterRegistrationActive)
}

// Enroll in a course
export async function enrollInCourse(studentId: string, courseId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()

  const registrationOpen = await isStudentRegistrationOpen()
  if (!registrationOpen) {
    return {
      success: false,
      error: 'Semester registration is closed. Contact the registration office.',
    }
  }

  // Check if already enrolled
  const { data: existing } = await supabase
    .from('enrollments')
    .select('id')
    .eq('student_id', studentId)
    .eq('course_id', courseId)
    .single()

  if (existing) {
    return { success: false, error: 'You are already enrolled in this course' }
  }

  const { error } = await supabase
    .from('enrollments')
    .insert([
      {
        student_id: studentId,
        course_id: courseId,
        status: 'pending',
      },
    ])

  if (error) {
    console.error('Error enrolling in course:', error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Fetch timetable entries for student's enrolled courses
export async function getStudentTimetable(studentId: string): Promise<Array<{
  timetable: any
  course: Course
}>> {
  const supabase = createSupabaseClient()
  
  // Get approved enrollments
  const { data: enrollments, error: enrollmentsError } = await supabase
    .from('enrollments')
    .select('course_id')
    .eq('student_id', studentId)
    .in('status', ['approved', 'completed'])

  if (enrollmentsError) {
    console.error('Error fetching enrollments:', enrollmentsError)
    return []
  }

  if (!enrollments || enrollments.length === 0) {
    return []
  }

  const courseIds = enrollments.map(e => e.course_id).filter(Boolean)

  // Fetch timetable entries for enrolled courses
  const { data: timetables, error: timetablesError } = await supabase
    .from('timetables')
    .select('*')
    .in('course_id', courseIds)
    .order('day_of_week')
    .order('start_time')

  if (timetablesError) {
    console.error('Error fetching timetables:', timetablesError)
    return []
  }

  if (!timetables || timetables.length === 0) {
    return []
  }

  // Fetch course details
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('*')
    .in('id', courseIds)

  if (coursesError) {
    console.error('Error fetching courses:', coursesError)
    return []
  }

  // Combine timetable with course data
  const courseMap = new Map<string, Course>((courses || []).map((c) => [c.id as string, c as Course]))

  return timetables
    .map((timetable) => ({
      timetable,
      course: courseMap.get(timetable.course_id as string) as Course,
    }))
    .filter((item) => item.course !== undefined)
}

// Fetch unread notifications count for a user
export async function getUnreadNotificationsCount(userId: string): Promise<number> {
  const supabase = createSupabaseClient()
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) {
    console.error('Error fetching unread notifications count:', error)
    return 0
  }

  return count || 0
}

// Fetch notifications for a user
export async function getUserNotifications(userId: string, limit: number = 10): Promise<Notification[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching notifications:', error)
    return []
  }

  return data || []
}

// Mark notification as read
export async function markNotificationAsRead(notificationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)

  if (error) {
    console.error('Error marking notification as read:', error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Mark all notifications as read for a user
export async function markAllNotificationsAsRead(userId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) {
    console.error('Error marking all notifications as read:', error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Dashboard statistics functions

// Get student active courses count
export async function getStudentActiveCoursesCount(studentId: string): Promise<number> {
  const supabase = createSupabaseClient()
  const { count, error } = await supabase
    .from('enrollments')
    .select('*', { count: 'exact', head: true })
    .eq('student_id', studentId)
    .in('status', ['approved', 'pending'])

  if (error) {
    console.error('Error fetching active courses count:', error)
    return 0
  }

  return count || 0
}

// Calculate weekly hours from timetable
export async function getStudentWeeklyHours(studentId: string): Promise<number> {
  const timetableData = await getStudentTimetable(studentId)
  
  return timetableData.reduce((sum, entry) => {
    const [startHours, startMinutes] = entry.timetable.start_time.split(':').map(Number)
    const [endHours, endMinutes] = entry.timetable.end_time.split(':').map(Number)
    const start = startHours * 60 + (startMinutes || 0)
    const end = endHours * 60 + (endMinutes || 0)
    return sum + (end - start) / 60
  }, 0)
}

// Calculate cumulative GPA
export async function getStudentGPA(studentId: string): Promise<number> {
  const enrollments = await getStudentEnrollmentsWithCourses(studentId)
  const gradedEnrollments = enrollments.filter(
    e => e.grade_points !== null && e.grade_points !== undefined && e.course
  )
  
  if (gradedEnrollments.length === 0) return 0

  const totalPoints = gradedEnrollments.reduce((sum, e) => {
    return sum + (e.grade_points || 0) * (e.course?.credits || 0)
  }, 0)
  
  const totalCredits = gradedEnrollments.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
  
  return totalCredits > 0 ? totalPoints / totalCredits : 0
}

// Get faculty active courses count
export async function getFacultyActiveCoursesCount(instructorId: string): Promise<number> {
  const supabase = createSupabaseClient()
  const { count, error } = await supabase
    .from('courses')
    .select('*', { count: 'exact', head: true })
    .eq('instructor_id', instructorId)
    .eq('status', 'published')

  if (error) {
    console.error('Error fetching faculty courses count:', error)
    return 0
  }

  return count || 0
}

// Get total students for faculty (enrollments in their courses)
export async function getFacultyTotalStudents(instructorId: string): Promise<number> {
  const supabase = createSupabaseClient()
  
  // Get course IDs taught by this faculty
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('id')
    .eq('instructor_id', instructorId)
    .eq('status', 'published')

  if (coursesError || !courses || courses.length === 0) {
    return 0
  }

  const courseIds = courses.map(c => c.id)

  // Count unique students enrolled in these courses
  const { count, error } = await supabase
    .from('enrollments')
    .select('student_id', { count: 'exact', head: true })
    .in('course_id', courseIds)
    .in('status', ['approved', 'completed'])

  if (error) {
    console.error('Error fetching faculty students count:', error)
    return 0
  }

  return count || 0
}

// Get faculty weekly classes count
export async function getFacultyWeeklyClasses(instructorId: string): Promise<number> {
  const supabase = createSupabaseClient()
  
  // Get course IDs taught by this faculty
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('id')
    .eq('instructor_id', instructorId)
    .eq('status', 'published')

  if (coursesError || !courses || courses.length === 0) {
    return 0
  }

  const courseIds = courses.map(c => c.id)

  // Count timetable entries for this week
  const { count, error } = await supabase
    .from('timetables')
    .select('*', { count: 'exact', head: true })
    .in('course_id', courseIds)

  if (error) {
    console.error('Error fetching faculty classes count:', error)
    return 0
  }

  return count || 0
}

// Get faculty grading tasks (enrollments without grades)
export async function getFacultyGradingTasks(instructorId: string): Promise<number> {
  const supabase = createSupabaseClient()
  
  // Get course IDs taught by this faculty
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('id')
    .eq('instructor_id', instructorId)
    .eq('status', 'published')

  if (coursesError || !courses || courses.length === 0) {
    return 0
  }

  const courseIds = courses.map(c => c.id)

  // Count enrollments without grades
  const { count, error } = await supabase
    .from('enrollments')
    .select('*', { count: 'exact', head: true })
    .in('course_id', courseIds)
    .eq('status', 'approved')
    .is('grade', null)

  if (error) {
    console.error('Error fetching grading tasks count:', error)
    return 0
  }

  return count || 0
}

// Admin statistics

// Get active users count
export async function getActiveUsersCount(): Promise<number> {
  const supabase = createSupabaseClient()
  const { count, error } = await supabase
    .from('user_profiles')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true)

  if (error) {
    console.error('Error fetching active users count:', error)
    return 0
  }

  return count || 0
}

// Get available courses count
export async function getAvailableCoursesCount(): Promise<number> {
  const supabase = createSupabaseClient()
  const { count, error } = await supabase
    .from('courses')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'published')

  if (error) {
    console.error('Error fetching courses count:', error)
    return 0
  }

  return count || 0
}

// Get semester enrollments count
export async function getSemesterEnrollmentsCount(): Promise<number> {
  const supabase = createSupabaseClient()
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth()
  // Determine current semester (rough estimate: Jan-Jun = Spring, Jul-Dec = Fall)
  const currentSemester = currentMonth < 6 ? 'spring' : 'fall'

  const { count, error } = await supabase
    .from('enrollments')
    .select('*', { count: 'exact', head: true })
    .in('status', ['approved', 'pending', 'completed'])

  if (error) {
    console.error('Error fetching enrollments count:', error)
    return 0
  }

  return count || 0
}

// --- Admin & faculty management ---

export async function getAllUserProfiles(): Promise<UserProfile[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .order('last_name')

  if (error) {
    console.error('Error fetching users:', error)
    return []
  }
  return data || []
}

export async function getUsersByRole(role: 'student' | 'faculty' | 'admin'): Promise<UserProfile[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('role', role)
    .order('last_name')

  if (error) return []
  return data || []
}

export async function getAdvisorAssignmentsForAdvisor(
  advisorId: string
): Promise<AdvisorAssignment[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('advisor_assignments')
    .select('*')
    .eq('advisor_id', advisorId)
    .order('created_at', { ascending: false })

  if (error || !data?.length) return []

  const studentIds = [...new Set(data.map((a) => a.student_id))]
  const { data: students } = await supabase.from('user_profiles').select('*').in('id', studentIds)
  const studentMap = new Map((students || []).map((s) => [s.id, s]))

  return data.map((row) => ({
    ...row,
    student: studentMap.get(row.student_id),
  }))
}

export async function getAdvisorCountsByFaculty(): Promise<Map<string, number>> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.from('advisor_assignments').select('advisor_id')

  const counts = new Map<string, number>()
  if (error || !data) return counts
  for (const row of data) {
    counts.set(row.advisor_id, (counts.get(row.advisor_id) || 0) + 1)
  }
  return counts
}

export async function getAllCoursesAdmin(): Promise<Course[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.from('courses').select('*').order('code')

  if (error) return []
  return data || []
}

export async function getFacultyCourses(instructorId: string): Promise<Course[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('instructor_id', instructorId)
    .order('code')

  if (error) return []
  return data || []
}

export async function updateCourseInstructor(
  courseId: string,
  instructorId: string | null
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()
  const { error } = await supabase
    .from('courses')
    .update({ instructor_id: instructorId })
    .eq('id', courseId)

  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function assignStudentToCourse(
  studentId: string,
  courseId: string,
  approvedById: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()

  const { data: existing } = await supabase
    .from('enrollments')
    .select('id, status')
    .eq('student_id', studentId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (existing && existing.status !== 'dropped') {
    return { success: false, error: 'Student is already enrolled in this course' }
  }

  if (existing) {
    const { error } = await supabase
      .from('enrollments')
      .update({
        status: 'approved',
        approved_by: approvedById,
        approved_at: new Date().toISOString(),
        dropped_at: null,
      })
      .eq('id', existing.id)
    if (error) return { success: false, error: error.message }
    return { success: true }
  }

  const { error } = await supabase.from('enrollments').insert([
    {
      student_id: studentId,
      course_id: courseId,
      status: 'approved',
      approved_by: approvedById,
      approved_at: new Date().toISOString(),
    },
  ])

  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function getEnrollmentsForCourses(courseIds: string[]): Promise<
  Array<Enrollment & { student?: UserProfile; course?: Course }>
> {
  if (courseIds.length === 0) return []

  const supabase = createSupabaseClient()
  const { data: enrollments, error } = await supabase
    .from('enrollments')
    .select('*')
    .in('course_id', courseIds)
    .neq('status', 'dropped')
    .order('created_at', { ascending: false })

  if (error || !enrollments?.length) return []

  const studentIds = [...new Set(enrollments.map((e) => e.student_id))]
  const { data: students } = await supabase
    .from('user_profiles')
    .select('*')
    .in('id', studentIds)

  const studentMap = new Map((students || []).map((s) => [s.id, s]))
  const { data: courses } = await supabase.from('courses').select('*').in('id', courseIds)
  const courseMap = new Map((courses || []).map((c) => [c.id, c]))

  return enrollments.map((e) => ({
    ...e,
    student: studentMap.get(e.student_id),
    course: courseMap.get(e.course_id),
  }))
}

export async function getFacultyTimetable(instructorId: string): Promise<
  Array<{ timetable: Record<string, unknown>; course: Course }>
> {
  const courses = await getFacultyCourses(instructorId)
  const courseIds = courses.map((c) => c.id)
  if (courseIds.length === 0) return []

  const supabase = createSupabaseClient()
  const { data: timetables, error } = await supabase
    .from('timetables')
    .select('*')
    .in('course_id', courseIds)
    .order('day_of_week')
    .order('start_time')

  if (error || !timetables) return []

  const courseMap = new Map(courses.map((c) => [c.id, c]))
  return timetables.map((t) => ({
    timetable: t,
    course: courseMap.get(t.course_id as string)!,
  }))
}

// --- Timetable management (admin) ---

export async function getAllTimetablesWithCourses(): Promise<
  Array<Timetable & { course: Course }>
> {
  const supabase = createSupabaseClient()
  const { data: timetables, error } = await supabase
    .from('timetables')
    .select('*')
    .order('day_of_week')
    .order('start_time')

  if (error || !timetables?.length) return []

  const courseIds = [...new Set(timetables.map((t) => t.course_id))]
  const { data: courses } = await supabase.from('courses').select('*').in('id', courseIds)
  const courseMap = new Map((courses || []).map((c) => [c.id, c]))

  return timetables
    .map((t) => ({ ...t, course: courseMap.get(t.course_id) }))
    .filter((row): row is Timetable & { course: Course } => !!row.course)
}

export async function createTimetableEntry(entry: {
  course_id: string
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  room_number?: string
  building?: string
}): Promise<{ success: boolean; error?: string; conflicts?: string[] }> {
  const supabase = createSupabaseClient()
  const normalizeTime = (t: string) => (t.length === 5 ? `${t}:00` : t)

  const startTime = normalizeTime(entry.start_time)
  const endTime = normalizeTime(entry.end_time)

  const [existingRows, courses] = await Promise.all([
    getAllTimetablesWithCourses(),
    getAllCoursesAdmin(),
  ])
  const coursesById = new Map(courses.map((c) => [c.id, c]))

  const conflicts = detectTimetableConflicts(
    {
      course_id: entry.course_id,
      day_of_week: entry.day_of_week,
      start_time: startTime,
      end_time: endTime,
      room_number: entry.room_number,
      building: entry.building,
    },
    existingRows,
    coursesById
  )

  if (conflicts.length > 0) {
    return {
      success: false,
      error: conflicts.map((c) => c.message).join(' '),
      conflicts: conflicts.map((c) => c.message),
    }
  }

  const row: Record<string, unknown> = {
    course_id: entry.course_id,
    day_of_week: entry.day_of_week,
    start_time: startTime,
    end_time: endTime,
  }

  if (entry.room_number?.trim()) row.room_number = entry.room_number.trim()
  if (entry.building?.trim()) row.building = entry.building.trim()

  const { error } = await supabase.from('timetables').insert([row])

  if (error) {
    if (error.message.includes('building')) {
      return {
        success: false,
        error:
          'Missing building column in database. Run database/timetables-schema.sql in Supabase SQL Editor.',
      }
    }
    return { success: false, error: error.message }
  }
  return { success: true }
}

export async function deleteTimetableEntry(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseClient()
  const { error } = await supabase.from('timetables').delete().eq('id', id)
  if (error) return { success: false, error: error.message }
  return { success: true }
}
