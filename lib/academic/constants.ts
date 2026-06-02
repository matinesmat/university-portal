import type { AcademicStanding, GraduationStatus } from '@/lib/supabase/types'

export const ACADEMIC_STANDING_LABELS: Record<AcademicStanding, string> = {
  good_standing: 'Good standing',
  probation: 'Academic probation',
  warning: 'Academic warning',
  suspension: 'Suspension',
  dean_list: "Dean's list",
  graduated: 'Graduated',
}

export const GRADUATION_STATUS_LABELS: Record<GraduationStatus, string> = {
  not_eligible: 'Not eligible',
  eligible: 'Eligible',
  pending_review: 'Pending review',
  approved: 'Approved',
  denied: 'Denied',
}

export const STANDING_STYLES: Record<AcademicStanding, string> = {
  good_standing: 'bg-green-100 text-green-800',
  probation: 'bg-amber-100 text-amber-800',
  warning: 'bg-orange-100 text-orange-800',
  suspension: 'bg-red-100 text-red-800',
  dean_list: 'bg-purple-100 text-purple-800',
  graduated: 'bg-blue-100 text-blue-800',
}

export const GRADUATION_STYLES: Record<GraduationStatus, string> = {
  not_eligible: 'bg-slate-100 text-slate-600',
  eligible: 'bg-blue-100 text-blue-800',
  pending_review: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  denied: 'bg-red-100 text-red-800',
}
