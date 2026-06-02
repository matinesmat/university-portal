import type { AttendanceRecord, AttendanceStatus } from '@/lib/supabase/types'

export type AttendanceSummary = {
  total: number
  present: number
  absent: number
  late: number
  excused: number
  attended: number
  percentage: number
}

const COUNTED: AttendanceStatus[] = ['present', 'absent', 'late', 'excused']

export function summarizeAttendance(records: AttendanceRecord[]): AttendanceSummary {
  const present = records.filter((r) => r.status === 'present').length
  const absent = records.filter((r) => r.status === 'absent').length
  const late = records.filter((r) => r.status === 'late').length
  const excused = records.filter((r) => r.status === 'excused').length
  const total = records.filter((r) => COUNTED.includes(r.status)).length
  const attended = present + late + excused
  const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0

  return { total, present, absent, late, excused, attended, percentage }
}

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
  excused: 'Excused',
}

export const STATUS_STYLES: Record<AttendanceStatus, string> = {
  present: 'bg-green-100 text-green-800',
  absent: 'bg-red-100 text-red-800',
  late: 'bg-amber-100 text-amber-800',
  excused: 'bg-blue-100 text-blue-800',
}
