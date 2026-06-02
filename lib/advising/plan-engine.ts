import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  AcademicSemester,
  Course,
  Curriculum,
  CurriculumPlanCourse,
  CurriculumSemesterPlan,
  Enrollment,
  UserProfile,
} from '@/lib/supabase/types'
import { GPA_WARNING_THRESHOLD, PASSING_GRADE_POINTS } from '@/lib/advising/constants'
import { prerequisitesMet, type PrerequisiteRow } from '@/lib/advising/prerequisites'
import { isSemesterRegistrationActive } from '@/lib/semester/registration-window'
import { ACTIVE_ENROLLMENT_STATUSES } from '@/lib/enrollment/helpers'
import { buildTranscript, type EnrollmentWithCourse } from '@/lib/academic/transcript'

export type CourseSummary = {
  courseId: string
  code: string
  name: string
  credits: number
  grade?: string
  gradePoints?: number
  status: string
  semesterLabel?: string
}

export type PlanCourseItem = {
  courseId: string
  code: string
  name: string
  credits: number
  requirementType: 'required' | 'elective'
  semesterNumber: number
  prerequisitesMet: boolean
  missingPrerequisiteIds: string[]
}

export type CurriculumCourseStatus = 'completed' | 'in_progress' | 'remaining'

export type CurriculumCourseRow = PlanCourseItem & {
  status: CurriculumCourseStatus
  grade?: string
}

export type CurriculumProgress = {
  percentByCredits: number
  percentByCourses: number
  creditsCompleted: number
  creditsTotal: number
  coursesCompleted: number
  coursesTotal: number
  required: {
    completed: number
    remaining: number
    total: number
    creditsCompleted: number
    creditsTotal: number
  }
  elective: {
    completed: number
    remaining: number
    total: number
    creditsCompleted: number
    creditsTotal: number
  }
  bySemester: Array<{ semesterNumber: number; completed: number; total: number }>
}

export type SuggestedCourse = PlanCourseItem & {
  offeredCourseId: string
  isPublished: boolean
  maxEnrollment: number
  currentEnrollment: number
  seatsLeft: number
  registrationOpen: boolean
  alreadyEnrolled: boolean
  pendingRecommendation: boolean
}

export type AdvisingPlan = {
  student: Pick<
    UserProfile,
    | 'id'
    | 'first_name'
    | 'last_name'
    | 'email'
    | 'student_id'
    | 'department_id'
    | 'academic_level'
    | 'current_semester'
    | 'cgpa'
    | 'gpa'
    | 'academic_standing'
  >
  curriculum: Curriculum | null
  targetSemesterNumber: number
  registrationSemester: AcademicSemester | null
  passed: CourseSummary[]
  inProgress: CourseSummary[]
  remaining: PlanCourseItem[]
  eligible: PlanCourseItem[]
  suggested: SuggestedCourse[]
  nextSemesterEligible: PlanCourseItem[]
  nextSemesterSuggested: SuggestedCourse[]
  warnings: {
    lowGpa: boolean
    gpa: number | null
    gpaThreshold: number
    noCurriculum: boolean
    noDepartment: boolean
    emptyPlanCourses: boolean
    noPublishedOfferings: boolean
  }
  summary: {
    passedCount: number
    remainingCount: number
    eligibleCount: number
    suggestedCount: number
    planCoursesCount: number
    totalPassedCredits: number
    totalRemainingCredits: number
  }
  curriculumProgress: CurriculumProgress | null
  fullCurriculum: CurriculumCourseRow[]
}

type PlanCourseRow = CurriculumPlanCourse & { course?: Course; semesterNumber: number }

async function loadCurriculumPlan(
  adminClient: SupabaseClient,
  curriculumId: string
): Promise<PlanCourseRow[]> {
  const { data: plans } = await adminClient
    .from('curriculum_semester_plans')
    .select('*')
    .eq('curriculum_id', curriculumId)
    .order('semester_number')

  const semesterPlans = (plans || []) as CurriculumSemesterPlan[]
  const planIds = semesterPlans.map((p) => p.id)
  if (planIds.length === 0) return []

  const { data: pcRows } = await adminClient
    .from('curriculum_plan_courses')
    .select('*')
    .in('semester_plan_id', planIds)

  const planCourseRows = (pcRows || []) as CurriculumPlanCourse[]
  const catalogIds = [...new Set(planCourseRows.map((pc) => pc.course_id))]

  let catalog: Course[] = []
  if (catalogIds.length > 0) {
    const { data: cat } = await adminClient.from('courses').select('*').in('id', catalogIds)
    catalog = (cat || []) as Course[]
  }
  const catMap = new Map(catalog.map((c) => [c.id, c]))

  const rows: PlanCourseRow[] = []
  for (const plan of semesterPlans) {
    for (const pc of planCourseRows.filter((x) => x.semester_plan_id === plan.id)) {
      rows.push({
        ...pc,
        course: catMap.get(pc.course_id),
        semesterNumber: plan.semester_number,
      })
    }
  }
  return rows
}

function isPassedEnrollment(e: Enrollment): boolean {
  if (e.status === 'completed') {
    if (e.grade_points != null) return e.grade_points >= PASSING_GRADE_POINTS
    if (e.grade) return e.grade.toUpperCase() !== 'F'
    return true
  }
  if (e.grade && e.grade_points != null && e.grade_points >= PASSING_GRADE_POINTS) {
    return e.status === 'approved'
  }
  return false
}

function isInProgressEnrollment(e: Enrollment): boolean {
  return ACTIVE_ENROLLMENT_STATUSES.includes(e.status) && !isPassedEnrollment(e)
}

function planCoursePassed(
  pc: PlanCourseRow,
  passedIds: Set<string>,
  passedCodes: Set<string>,
  catalogByCode: Map<string, Course>
): boolean {
  if (passedIds.has(pc.course_id)) return true
  const code = pc.course?.code
  if (code && passedCodes.has(code)) return true
  return false
}

function resolveCatalogCourse(
  pc: PlanCourseRow,
  catalogById: Map<string, Course>,
  catalogByCode: Map<string, Course>
): Course | undefined {
  return pc.course ?? catalogById.get(pc.course_id) ?? undefined
}

export async function buildAdvisingPlan(
  adminClient: SupabaseClient,
  studentId: string
): Promise<AdvisingPlan | null> {
  const { data: student, error: studentError } = await adminClient
    .from('user_profiles')
    .select('*')
    .eq('id', studentId)
    .eq('role', 'student')
    .single()

  if (studentError || !student) return null

  const currentSemester = student.current_semester ?? 1
  const targetSemesterNumber = currentSemester + 1
  const gpa = student.cgpa ?? student.gpa ?? null

  let deptCatalog: Course[] = []
  if (student.department_id) {
    const { data: deptCourses } = await adminClient
      .from('courses')
      .select('*')
      .eq('department_id', student.department_id)
    deptCatalog = (deptCourses || []) as Course[]
  }

  const catalogById = new Map(deptCatalog.map((c) => [c.id, c]))
  const catalogByCode = new Map(deptCatalog.map((c) => [c.code, c]))
  const courseCodeById = new Map(deptCatalog.map((c) => [c.id, c.code]))

  const { data: enrollmentRows } = await adminClient
    .from('enrollments')
    .select('*')
    .eq('student_id', studentId)

  const enrollments = (enrollmentRows || []) as Enrollment[]
  const courseIds = [...new Set(enrollments.map((e) => e.course_id))]

  let courses: Course[] = []
  if (courseIds.length > 0) {
    const { data: courseRows } = await adminClient.from('courses').select('*').in('id', courseIds)
    courses = (courseRows || []) as Course[]
  }

  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const withCourses: EnrollmentWithCourse[] = enrollments
    .map((e) => {
      const course = courseMap.get(e.course_id)
      if (!course) return null
      return { ...e, course }
    })
    .filter((e): e is EnrollmentWithCourse => e !== null)

  buildTranscript(withCourses)

  const passedIds = new Set<string>()
  const passedCodes = new Set<string>()
  const passed: CourseSummary[] = []
  const inProgress: CourseSummary[] = []

  for (const e of withCourses) {
    const c = e.course!
    const item: CourseSummary = {
      courseId: c.id,
      code: c.code,
      name: c.name,
      credits: c.credits,
      grade: e.grade,
      gradePoints: e.grade_points,
      status: e.status,
      semesterLabel: `${c.semester_type} ${c.academic_year}`,
    }
    if (isPassedEnrollment(e)) {
      passedIds.add(c.id)
      passedCodes.add(c.code)
      passed.push(item)
    } else if (isInProgressEnrollment(e)) {
      inProgress.push(item)
    }
  }

  // Expand passed IDs for prerequisite checks (same code, different catalog row)
  const passedIdsForPrereqs = new Set(passedIds)
  for (const code of passedCodes) {
    const cat = catalogByCode.get(code)
    if (cat) passedIdsForPrereqs.add(cat.id)
  }

  passed.sort((a, b) => a.code.localeCompare(b.code))

  let curriculum: Curriculum | null = null
  let planCourses: PlanCourseRow[] = []

  if (student.department_id && student.academic_level) {
    const { data: curriculaList } = await adminClient
      .from('curricula')
      .select('*')
      .eq('department_id', student.department_id)
      .eq('academic_level', student.academic_level)
      .eq('is_active', true)
      .order('code')

    const candidates = (curriculaList || []) as Curriculum[]

    // Prefer BSC-CE, otherwise the curriculum with the most plan courses
    let bestCount = -1
    for (const cur of candidates) {
      const rows = await loadCurriculumPlan(adminClient, cur.id)
      const score = rows.length + (cur.code === 'BSC-CE' ? 10000 : 0)
      if (score > bestCount) {
        bestCount = score
        curriculum = cur
        planCourses = rows
      }
    }
  }

  // Resolve catalog course on each plan row (handles stale course_id links via code)
  for (const pc of planCourses) {
    if (!pc.course) {
      const byId = catalogById.get(pc.course_id)
      if (byId) pc.course = byId
    }
  }

  const allPlanCourseIds = [...new Set(planCourses.map((pc) => pc.course_id))]
  let prereqRows: PrerequisiteRow[] = []
  if (allPlanCourseIds.length > 0) {
    const { data: prereqs } = await adminClient
      .from('prerequisites')
      .select('course_id, prerequisite_course_id, is_mandatory')
      .in('course_id', allPlanCourseIds)
    prereqRows = (prereqs || []) as PrerequisiteRow[]
  }

  const remaining: PlanCourseItem[] = []
  const eligible: PlanCourseItem[] = []

  for (const pc of planCourses) {
    if (planCoursePassed(pc, passedIds, passedCodes, catalogByCode)) continue

    const c = resolveCatalogCourse(pc, catalogById, catalogByCode)
    if (!c) continue

    const { met, missing } = prerequisitesMet(pc.course_id, passedIdsForPrereqs, prereqRows, {
      passedCourseCodes: passedCodes,
      courseCodeById,
    })

    const item: PlanCourseItem = {
      courseId: c.id,
      code: c.code,
      name: c.name,
      credits: c.credits,
      requirementType: pc.requirement_type,
      semesterNumber: pc.semesterNumber,
      prerequisitesMet: met,
      missingPrerequisiteIds: missing,
    }
    remaining.push(item)
    if (met) eligible.push(item)
  }

  remaining.sort((a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code))
  eligible.sort((a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code))

  const activeEnrollmentCourseIds = new Set(
    enrollments.filter((e) => ACTIVE_ENROLLMENT_STATUSES.includes(e.status)).map((e) => e.course_id)
  )
  const activeEnrollmentCodes = new Set(
    enrollments
      .map((e) => courseMap.get(e.course_id)?.code)
      .filter((code): code is string => !!code)
  )

  const { data: pendingRecs } = await adminClient
    .from('advising_course_recommendations')
    .select('course_id')
    .eq('student_id', studentId)
    .eq('status', 'pending')

  const pendingRecIds = new Set((pendingRecs || []).map((r) => r.course_id as string))

  const { data: openSemesters } = await adminClient
    .from('academic_semesters')
    .select('*')
    .eq('registration_open', true)

  const registrationSemester =
    ((openSemesters || []) as AcademicSemester[]).find(isSemesterRegistrationActive) || null

  const suggested: SuggestedCourse[] = []

  for (const item of eligible) {
    const catalog =
      catalogById.get(item.courseId) ?? catalogByCode.get(item.code)
    if (!catalog) continue

    const isPublished = catalog.status === 'published'
    const alreadyEnrolled =
      activeEnrollmentCourseIds.has(catalog.id) || activeEnrollmentCodes.has(catalog.code)
    const pendingRecommendation = pendingRecIds.has(catalog.id)

    suggested.push({
      ...item,
      courseId: item.courseId,
      offeredCourseId: catalog.id,
      isPublished,
      maxEnrollment: catalog.max_enrollment,
      currentEnrollment: catalog.current_enrollment,
      seatsLeft: Math.max(0, catalog.max_enrollment - catalog.current_enrollment),
      registrationOpen: !!registrationSemester,
      alreadyEnrolled,
      pendingRecommendation,
    })
  }

  suggested.sort((a, b) => {
    if (a.semesterNumber !== b.semesterNumber) return a.semesterNumber - b.semesterNumber
    if (a.requirementType === 'required' && b.requirementType !== 'required') return -1
    if (b.requirementType === 'required' && a.requirementType !== 'required') return 1
    if (a.isPublished !== b.isPublished) return a.isPublished ? -1 : 1
    return a.code.localeCompare(b.code)
  })

  const nextSemesterEligible = eligible.filter(
    (e) => e.semesterNumber === targetSemesterNumber || e.semesterNumber <= currentSemester
  )
  const nextSemesterSuggested = suggested.filter(
    (s) => s.semesterNumber === targetSemesterNumber || s.semesterNumber <= currentSemester
  )

  const hasPublished = suggested.some((s) => s.isPublished)

  const inProgressCodes = new Set(inProgress.map((p) => p.code))
  const passedGradeByCode = new Map(passed.map((p) => [p.code, p.grade]))

  const fullCurriculum: CurriculumCourseRow[] = []
  let creditsTotal = 0
  let creditsCompleted = 0
  let coursesTotal = 0
  let coursesCompleted = 0
  const req = { completed: 0, remaining: 0, total: 0, creditsCompleted: 0, creditsTotal: 0 }
  const elec = { completed: 0, remaining: 0, total: 0, creditsCompleted: 0, creditsTotal: 0 }
  const semesterStats = new Map<number, { completed: number; total: number }>()

  for (const pc of planCourses) {
    const c = resolveCatalogCourse(pc, catalogById, catalogByCode)
    if (!c) continue

    const isCompleted = planCoursePassed(pc, passedIds, passedCodes, catalogByCode)
    const isInProg = !isCompleted && inProgressCodes.has(c.code)
    const status: CurriculumCourseStatus = isCompleted
      ? 'completed'
      : isInProg
        ? 'in_progress'
        : 'remaining'

    const { met, missing } = prerequisitesMet(pc.course_id, passedIdsForPrereqs, prereqRows, {
      passedCourseCodes: passedCodes,
      courseCodeById,
    })

    const row: CurriculumCourseRow = {
      courseId: c.id,
      code: c.code,
      name: c.name,
      credits: c.credits,
      requirementType: pc.requirement_type,
      semesterNumber: pc.semesterNumber,
      prerequisitesMet: met,
      missingPrerequisiteIds: missing,
      status,
      grade: passedGradeByCode.get(c.code),
    }
    fullCurriculum.push(row)

    coursesTotal++
    creditsTotal += c.credits
    const bucket = pc.requirement_type === 'required' ? req : elec
    bucket.total++
    bucket.creditsTotal += c.credits

    const sem = semesterStats.get(pc.semesterNumber) || { completed: 0, total: 0 }
    sem.total++
    if (isCompleted) {
      coursesCompleted++
      creditsCompleted += c.credits
      bucket.completed++
      bucket.creditsCompleted += c.credits
      sem.completed++
    } else {
      bucket.remaining++
    }
    semesterStats.set(pc.semesterNumber, sem)
  }

  fullCurriculum.sort(
    (a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code)
  )

  const curriculumProgress: CurriculumProgress | null =
    coursesTotal > 0
      ? {
          percentByCredits:
            creditsTotal > 0 ? Math.round((creditsCompleted / creditsTotal) * 1000) / 10 : 0,
          percentByCourses:
            Math.round((coursesCompleted / coursesTotal) * 1000) / 10,
          creditsCompleted,
          creditsTotal,
          coursesCompleted,
          coursesTotal,
          required: req,
          elective: elec,
          bySemester: [...semesterStats.entries()]
            .sort(([a], [b]) => a - b)
            .map(([semesterNumber, s]) => ({ semesterNumber, ...s })),
        }
      : null

  return {
    student: student as AdvisingPlan['student'],
    curriculum,
    targetSemesterNumber,
    registrationSemester,
    passed,
    inProgress,
    remaining,
    eligible,
    suggested,
    nextSemesterEligible,
    nextSemesterSuggested,
    warnings: {
      lowGpa: gpa != null && gpa < GPA_WARNING_THRESHOLD,
      gpa,
      gpaThreshold: GPA_WARNING_THRESHOLD,
      noCurriculum: !curriculum && !!student.department_id,
      noDepartment: !student.department_id,
      emptyPlanCourses: !!curriculum && planCourses.length === 0,
      noPublishedOfferings: eligible.length > 0 && !hasPublished,
    },
    summary: {
      passedCount: passed.length,
      remainingCount: remaining.length,
      eligibleCount: eligible.length,
      suggestedCount: nextSemesterSuggested.filter((s) => s.isPublished).length,
      planCoursesCount: planCourses.length,
      totalPassedCredits: passed.reduce((s, p) => s + p.credits, 0),
      totalRemainingCredits: remaining.reduce((s, p) => s + p.credits, 0),
    },
    curriculumProgress,
    fullCurriculum,
  }
}
