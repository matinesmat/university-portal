import type { SupabaseClient } from '@supabase/supabase-js'

/** BSC-CE semester plan: course codes per semester (required unless noted) */
export const CE_SEMESTER_PLAN: Record<
  number,
  Array<{ code: string; requirementType: 'required' | 'elective' }>
> = {
  1: [
    { code: 'MATH121', requirementType: 'required' },
    { code: 'MATH123', requirementType: 'required' },
    { code: 'PHYS121', requirementType: 'required' },
    { code: 'ENGR101', requirementType: 'required' },
    { code: 'ENGR103', requirementType: 'required' },
    { code: 'ENGL121', requirementType: 'required' },
    { code: 'TUOG101', requirementType: 'required' },
    { code: 'TURK131', requirementType: 'required' },
  ],
  2: [
    { code: 'MATH122', requirementType: 'required' },
    { code: 'MATH124', requirementType: 'required' },
    { code: 'PHYS122', requirementType: 'required' },
    { code: 'ENGR104', requirementType: 'required' },
    { code: 'ENGL122', requirementType: 'required' },
    { code: 'TARH101', requirementType: 'required' },
    { code: 'HIST111', requirementType: 'required' },
    { code: 'TUOG102', requirementType: 'required' },
    { code: 'TURK132', requirementType: 'required' },
  ],
  3: [
    { code: 'ELEE211', requirementType: 'required' },
    { code: 'ELEE231', requirementType: 'required' },
    { code: 'CMPE215', requirementType: 'required' },
    { code: 'MATH225', requirementType: 'required' },
    { code: 'TARH102', requirementType: 'required' },
    { code: 'HIST112', requirementType: 'required' },
    { code: 'UNIEXX1', requirementType: 'elective' },
  ],
  4: [
    { code: 'STAT226', requirementType: 'required' },
    { code: 'CMPE216', requirementType: 'required' },
    { code: 'CMPE232', requirementType: 'required' },
    { code: 'CMPE252', requirementType: 'required' },
    { code: 'ENGR215', requirementType: 'required' },
    { code: 'OHSA206', requirementType: 'required' },
  ],
  5: [
    { code: 'CMPE321', requirementType: 'required' },
    { code: 'CMPE341', requirementType: 'required' },
    { code: 'ELEE341', requirementType: 'required' },
    { code: 'SFWE343', requirementType: 'required' },
    { code: 'ENGRXX1', requirementType: 'elective' },
    { code: 'UNIEXX2', requirementType: 'elective' },
  ],
  6: [
    { code: 'MATH328', requirementType: 'required' },
    { code: 'CMPE324', requirementType: 'required' },
    { code: 'CMPE322', requirementType: 'required' },
    { code: 'ENGRXX2', requirementType: 'elective' },
    { code: 'ENGRXX3', requirementType: 'elective' },
    { code: 'UNIEXX3', requirementType: 'elective' },
  ],
  7: [
    { code: 'CMPE403', requirementType: 'required' },
    { code: 'ENGR401', requirementType: 'required' },
    { code: 'CMPE421', requirementType: 'required' },
    { code: 'CMPEXX1', requirementType: 'elective' },
    { code: 'CMPEXX2', requirementType: 'elective' },
    { code: 'UNIEXX4', requirementType: 'elective' },
  ],
  8: [
    { code: 'ENGR402', requirementType: 'required' },
    { code: 'ENGR404', requirementType: 'required' },
    { code: 'ENGRXX4', requirementType: 'elective' },
    { code: 'CMPEXX3', requirementType: 'elective' },
    { code: 'CMPEXX4', requirementType: 'elective' },
  ],
}

export const CE_PUBLISH_FOR_ADVISING = [
  'ELEE211',
  'ELEE231',
  'CMPE215',
  'MATH225',
  'TARH102',
  'HIST112',
  'UNIEXX1',
  'STAT226',
  'CMPE216',
  'CMPE232',
  'CMPE252',
]

export type BackfillResult = {
  curriculumId: string
  departmentId: string
  semestersEnsured: number
  planCoursesAdded: number
  coursesPublished: number
  totalPlanCourses: number
  missingCourseCodes: string[]
}

export async function backfillComputerEngineeringCurriculum(
  adminClient: SupabaseClient,
  options?: { departmentId?: string; publishOfferings?: boolean }
): Promise<BackfillResult> {
  let departmentId = options?.departmentId

  if (!departmentId) {
    const { data: dept } = await adminClient
      .from('departments')
      .select('id')
      .eq('code', 'CMPE')
      .maybeSingle()
    if (!dept) {
      throw new Error('Computer Engineering department (CMPE) not found. Create it first.')
    }
    departmentId = dept.id as string
  }

  let { data: curriculum } = await adminClient
    .from('curricula')
    .select('*')
    .eq('department_id', departmentId)
    .eq('code', 'BSC-CE')
    .maybeSingle()

  if (!curriculum) {
    const { data: created, error } = await adminClient
      .from('curricula')
      .insert([
        {
          department_id: departmentId,
          name: 'Bachelor of Science in Computer Engineering',
          code: 'BSC-CE',
          academic_level: 'undergraduate',
          description: 'Faculty of Engineering — Computer Engineering program (148 credits)',
          total_semesters: 8,
          is_active: true,
        },
      ])
      .select('*')
      .single()
    if (error) throw new Error(error.message)
    curriculum = created
  }

  const curriculumId = curriculum.id as string
  let planCoursesAdded = 0

  const { data: deptCourses } = await adminClient
    .from('courses')
    .select('id, code')
    .eq('department_id', departmentId)

  const courseByCode = new Map((deptCourses || []).map((c) => [c.code as string, c.id as string]))

  for (let sem = 1; sem <= 8; sem++) {
    let { data: plan } = await adminClient
      .from('curriculum_semester_plans')
      .select('id')
      .eq('curriculum_id', curriculumId)
      .eq('semester_number', sem)
      .maybeSingle()

    if (!plan) {
      const { data: created, error } = await adminClient
        .from('curriculum_semester_plans')
        .insert([
          {
            curriculum_id: curriculumId,
            semester_number: sem,
            title: `Semester ${sem}`,
          },
        ])
        .select('id')
        .single()
      if (error) throw new Error(error.message)
      plan = created
    }

    const planId = plan!.id as string
    const entries = CE_SEMESTER_PLAN[sem] || []

    for (let i = 0; i < entries.length; i++) {
      const { code, requirementType } = entries[i]
      const courseId = courseByCode.get(code)
      if (!courseId) continue

      const { data: existing } = await adminClient
        .from('curriculum_plan_courses')
        .select('id')
        .eq('semester_plan_id', planId)
        .eq('course_id', courseId)
        .maybeSingle()

      if (!existing) {
        const { error } = await adminClient.from('curriculum_plan_courses').insert([
          {
            semester_plan_id: planId,
            course_id: courseId,
            requirement_type: requirementType,
            sort_order: i + 1,
          },
        ])
        if (!error) planCoursesAdded++
      }
    }
  }

  let coursesPublished = 0
  if (options?.publishOfferings !== false) {
    for (const code of CE_PUBLISH_FOR_ADVISING) {
      const courseId = courseByCode.get(code)
      if (!courseId) continue
      const { error } = await adminClient
        .from('courses')
        .update({ status: 'published' })
        .eq('id', courseId)
      if (!error) coursesPublished++
    }
  }

  const { data: planRows } = await adminClient
    .from('curriculum_semester_plans')
    .select('id')
    .eq('curriculum_id', curriculumId)

  const planIds = (planRows || []).map((p) => p.id as string)
  let totalPlanCourses = 0
  if (planIds.length > 0) {
    const { count } = await adminClient
      .from('curriculum_plan_courses')
      .select('*', { count: 'exact', head: true })
      .in('semester_plan_id', planIds)
    totalPlanCourses = count || 0
  }

  const missingCodes: string[] = []
  for (const sem of Object.keys(CE_SEMESTER_PLAN)) {
    for (const { code } of CE_SEMESTER_PLAN[Number(sem)]) {
      if (!courseByCode.has(code)) missingCodes.push(code)
    }
  }

  return {
    curriculumId,
    departmentId,
    semestersEnsured: 8,
    planCoursesAdded,
    coursesPublished,
    totalPlanCourses,
    missingCourseCodes: [...new Set(missingCodes)],
  }
}
