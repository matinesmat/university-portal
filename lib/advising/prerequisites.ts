export type PrerequisiteRow = {
  course_id: string
  prerequisite_course_id: string
  is_mandatory: boolean
}

export function prerequisitesMet(
  courseId: string,
  passedCourseIds: Set<string>,
  prereqRows: PrerequisiteRow[],
  options?: {
    passedCourseCodes?: Set<string>
    courseCodeById?: Map<string, string>
  }
): { met: boolean; missing: string[] } {
  const passedCodes = options?.passedCourseCodes ?? new Set<string>()
  const codeById = options?.courseCodeById ?? new Map<string, string>()

  const required = prereqRows.filter((p) => p.course_id === courseId && p.is_mandatory)
  const missing: string[] = []

  for (const p of required) {
    const prereqId = p.prerequisite_course_id
    const prereqCode = codeById.get(prereqId)
    const metById = passedCourseIds.has(prereqId)
    const metByCode = prereqCode ? passedCodes.has(prereqCode) : false
    if (!metById && !metByCode) {
      missing.push(prereqId)
    }
  }

  return { met: missing.length === 0, missing }
}
