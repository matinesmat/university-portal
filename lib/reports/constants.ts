/** Default tuition per credit hour for estimated financial summaries (USD). */
export const DEFAULT_CREDIT_HOUR_RATE = 200

export type ReportType =
  | 'overview'
  | 'students'
  | 'enrollments'
  | 'departments'
  | 'graduation'
  | 'financial'

export const REPORT_LABELS: Record<ReportType, string> = {
  overview: 'Overview',
  students: 'Student report',
  enrollments: 'Enrollment statistics',
  departments: 'Department report',
  graduation: 'Graduation report',
  financial: 'Financial summary',
}
