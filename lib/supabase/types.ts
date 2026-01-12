// Database types generated from Supabase schema
// These should be updated when the schema changes

export type UserRole = 'student' | 'faculty' | 'admin'
export type AcademicLevel = 'undergraduate' | 'graduate' | 'doctoral'
export type SemesterType = 'fall' | 'spring' | 'summer'
export type EnrollmentStatus = 'pending' | 'approved' | 'rejected' | 'dropped' | 'completed'
export type CourseStatus = 'draft' | 'published' | 'archived' | 'cancelled'
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

export interface Faculty {
  id: string
  name: string
  code: string
  description?: string
  dean_name?: string
  dean_email?: string
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  faculty_id: string
  name: string
  code: string
  description?: string
  head_name?: string
  head_email?: string
  created_at: string
  updated_at: string
}

export interface UserProfile {
  id: string
  email: string
  role: UserRole
  first_name: string
  last_name: string
  phone?: string
  date_of_birth?: string
  student_id?: string
  employee_id?: string
  department_id?: string
  academic_level?: AcademicLevel
  current_semester?: number
  admission_year?: number
  title?: string
  office_location?: string
  office_hours?: string
  is_active: boolean
  is_verified: boolean
  last_login?: string
  created_at: string
  updated_at: string
  // Additional personal information
  photo_url?: string
  passport_no?: string
  mother_name?: string
  father_name?: string
  place_of_birth?: string
  status?: string
  military_service_deferment_history?: string
  trnc_mobile_phone?: string
  trnc_address?: string
  district?: string
  postal_code?: string
  // Additional academic information
  option?: string
  class?: string
  registration_season?: string
  education_year?: number
  education_semester?: number
}

export interface Course {
  id: string
  code: string
  name: string
  description?: string
  credits: number
  department_id: string
  faculty_id: string
  academic_level: AcademicLevel
  status: CourseStatus
  max_enrollment: number
  min_enrollment?: number
  current_enrollment: number
  semester_type: SemesterType
  academic_year: number
  semester_number: number
  instructor_id?: string
  prerequisites_required: boolean
  created_by?: string
  created_at: string
  updated_at: string
}

export interface Prerequisite {
  id: string
  course_id: string
  prerequisite_course_id: string
  is_mandatory: boolean
  minimum_grade: string
  created_at: string
}

export interface Enrollment {
  id: string
  student_id: string
  course_id: string
  status: EnrollmentStatus
  enrolled_at: string
  approved_at?: string
  approved_by?: string
  dropped_at?: string
  grade?: string
  grade_points?: number
  final_score?: number
  notes?: string
  created_at: string
  updated_at: string
}

export interface Timetable {
  id: string
  course_id: string
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  room_number?: string
  building?: string
  created_at: string
  updated_at: string
}

export interface Notification {
  id: string
  user_id: string
  type: string
  title: string
  message: string
  is_read: boolean
  is_email_sent: boolean
  email_sent_at?: string
  metadata?: Record<string, any>
  created_at: string
}

export interface SystemSetting {
  id: string
  key: string
  value?: string
  description?: string
  updated_by?: string
  updated_at: string
}

