// Database types generated from Supabase schema
// These should be updated when the schema changes

export type UserRole = 'student' | 'faculty' | 'admin'
export type AcademicLevel = 'undergraduate' | 'graduate' | 'doctoral'
/** Registration office assigns these roles to teachers */
export type FacultyRole = 'instructor' | 'advisor' | 'instructor_advisor' | 'department_head'
export type SemesterType = 'fall' | 'spring' | 'summer'

export interface AcademicSemester {
  id: string
  name: string
  academic_year: number
  semester_type: SemesterType
  semester_number: number
  term_start?: string
  term_end?: string
  registration_start?: string
  registration_end?: string
  registration_open: boolean
  is_current: boolean
  notes?: string
  created_at: string
  updated_at: string
}
export type EnrollmentStatus = 'pending' | 'approved' | 'rejected' | 'dropped' | 'completed'
export type CourseStatus = 'draft' | 'published' | 'archived' | 'cancelled'
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
export type RequirementType = 'required' | 'elective'
export type AcademicStanding =
  | 'good_standing'
  | 'probation'
  | 'warning'
  | 'suspension'
  | 'dean_list'
  | 'graduated'
export type GraduationStatus =
  | 'not_eligible'
  | 'eligible'
  | 'pending_review'
  | 'approved'
  | 'denied'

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
  head_user_id?: string
  created_at: string
  updated_at: string
  faculty?: Faculty
  head?: UserProfile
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
  faculty_role?: FacultyRole
  academic_level?: AcademicLevel
  current_semester?: number
  admission_year?: number
  title?: string
  office_location?: string
  office_hours?: string
  is_active: boolean
  is_verified: boolean
  account_locked_at?: string
  lock_reason?: string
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
  academic_standing?: AcademicStanding
  graduation_status?: GraduationStatus
  gpa?: number
  cgpa?: number
  graduation_approved_at?: string
  graduation_approved_by?: string
  academic_standing_notes?: string
  graduation_notes?: string
}

export interface Course {
  id: string
  code: string
  name: string
  description?: string
  course_content?: string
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
  prerequisite_course?: Course
}

export interface Curriculum {
  id: string
  department_id: string
  name: string
  code: string
  academic_level: AcademicLevel
  description?: string
  total_semesters: number
  is_active: boolean
  created_at: string
  updated_at: string
  department?: Department
}

export interface CurriculumSemesterPlan {
  id: string
  curriculum_id: string
  semester_number: number
  title?: string
  notes?: string
  created_at: string
  updated_at: string
  courses?: CurriculumPlanCourse[]
}

export interface CurriculumPlanCourse {
  id: string
  semester_plan_id: string
  course_id: string
  requirement_type: RequirementType
  sort_order: number
  created_at: string
  course?: Course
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
  limit_override?: boolean
  grade?: string
  grade_points?: number
  midterm_score?: number
  assignment_score?: number
  final_score?: number
  grades_finalized?: boolean
  grades_submitted_at?: string
  grades_submitted_by?: string
  notes?: string
  created_at: string
  updated_at: string
  student?: UserProfile
  course?: Course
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

export type AnnouncementAudience = 'all' | 'students' | 'faculty'

export interface AuditLog {
  id: string
  actor_id?: string
  actor_email?: string
  action: string
  entity_type?: string
  entity_id?: string
  target_user_id?: string
  details?: Record<string, unknown>
  ip_address?: string
  created_at: string
}

export interface Announcement {
  id: string
  title: string
  message: string
  audience: AnnouncementAudience
  notification_type: string
  created_by?: string
  recipient_count: number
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

export interface GradeHistory {
  id: string
  enrollment_id: string
  changed_by?: string
  field_name: string
  old_value?: string
  new_value?: string
  created_at: string
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export interface AttendanceRecord {
  id: string
  course_id: string
  student_id: string
  attendance_date: string
  status: AttendanceStatus
  marked_by?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface CourseAnnouncement {
  id: string
  course_id: string
  author_id: string
  title: string
  message: string
  announcement_type: 'update' | 'warning' | 'general'
  recipient_count: number
  created_at: string
}

export type AdvisorNoteType = 'note' | 'warning' | 'course_suggestion' | 'plan_approval'

export type AdvisingRecommendationStatus = 'pending' | 'approved' | 'rejected'

export interface AdvisingCourseRecommendation {
  id: string
  advisor_id: string
  student_id: string
  course_id: string
  status: AdvisingRecommendationStatus
  target_semester_number?: number
  advisor_note?: string
  plan_snapshot?: Record<string, unknown>
  reviewed_by?: string
  reviewed_at?: string
  review_note?: string
  created_at: string
  updated_at: string
  student?: UserProfile
  advisor?: UserProfile
  course?: Course
}

export interface AdvisorAcademicNote {
  id: string
  advisor_id: string
  student_id: string
  note_type: AdvisorNoteType
  content: string
  metadata?: Record<string, unknown>
  created_at: string
}

export interface AdvisorAssignment {
  id: string
  advisor_id: string
  student_id: string
  assigned_by?: string
  created_at: string
  student?: UserProfile
  advisor?: UserProfile
}

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected'
export type AccessRequestRole = 'student' | 'faculty'

export interface AccessRequest {
  id: string
  first_name: string
  last_name: string
  email: string
  requested_role: AccessRequestRole
  department_id?: string
  message?: string
  status: AccessRequestStatus
  admin_notes?: string
  reviewed_by?: string
  reviewed_at?: string
  created_at: string
  department?: Department
}

