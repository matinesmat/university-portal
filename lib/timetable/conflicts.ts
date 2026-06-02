import type { Course, Timetable } from '@/lib/supabase/types'

export type TimetableSlot = Pick<
  Timetable,
  'id' | 'course_id' | 'day_of_week' | 'start_time' | 'end_time' | 'room_number' | 'building'
>

export function timeToMinutes(time: string): number {
  const part = time.slice(0, 5)
  const [h, m] = part.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** True if [aStart, aEnd) overlaps [bStart, bEnd) */
export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const a0 = timeToMinutes(aStart)
  const a1 = timeToMinutes(aEnd)
  const b0 = timeToMinutes(bStart)
  const b1 = timeToMinutes(bEnd)
  return a0 < b1 && b0 < a1
}

export function formatSlotTime(time: string): string {
  return time.slice(0, 5)
}

export type TimetableConflict = {
  type: 'room' | 'course' | 'instructor'
  message: string
  conflictingCourseCode?: string
}

export function detectTimetableConflicts(
  proposed: {
    course_id: string
    day_of_week: string
    start_time: string
    end_time: string
    room_number?: string | null
    building?: string | null
  },
  existing: Array<TimetableSlot & { course?: Course }>,
  coursesById: Map<string, Course>,
  excludeId?: string
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = []

  if (timeToMinutes(proposed.start_time) >= timeToMinutes(proposed.end_time)) {
    conflicts.push({
      type: 'course',
      message: 'End time must be after start time.',
    })
    return conflicts
  }

  const proposedCourse = coursesById.get(proposed.course_id)
  const proposedInstructorId = proposedCourse?.instructor_id
  const hasRoom = Boolean(proposed.building?.trim() && proposed.room_number?.trim())

  for (const slot of existing) {
    if (excludeId && slot.id === excludeId) continue
    if (slot.day_of_week !== proposed.day_of_week) continue
    if (!timesOverlap(proposed.start_time, proposed.end_time, slot.start_time, slot.end_time)) {
      continue
    }

    const otherCourse = slot.course ?? coursesById.get(slot.course_id)
    const otherCode = otherCourse?.code ?? 'Unknown'

    if (slot.course_id === proposed.course_id) {
      conflicts.push({
        type: 'course',
        message: `This course already has a class at this time (${formatSlotTime(slot.start_time)}–${formatSlotTime(slot.end_time)}).`,
        conflictingCourseCode: otherCode,
      })
    }

    if (
      hasRoom &&
      slot.building?.trim().toLowerCase() === proposed.building!.trim().toLowerCase() &&
      slot.room_number?.trim().toLowerCase() === proposed.room_number!.trim().toLowerCase()
    ) {
      conflicts.push({
        type: 'room',
        message: `Classroom ${proposed.building} ${proposed.room_number} is already booked (${otherCode}, ${formatSlotTime(slot.start_time)}–${formatSlotTime(slot.end_time)}).`,
        conflictingCourseCode: otherCode,
      })
    }

    if (
      proposedInstructorId &&
      otherCourse?.instructor_id === proposedInstructorId &&
      slot.course_id !== proposed.course_id
    ) {
      conflicts.push({
        type: 'instructor',
        message: `Instructor is already teaching ${otherCode} at this time.`,
        conflictingCourseCode: otherCode,
      })
    }
  }

  return conflicts
}
