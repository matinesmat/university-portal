'use client'

import { useEffect, useState, useCallback } from 'react'
import { getAllDepartments, getAllCoursesAdmin } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import type {
  Curriculum,
  CurriculumSemesterPlan,
  CurriculumPlanCourse,
  Course,
  Department,
  Prerequisite,
  AcademicLevel,
  RequirementType,
} from '@/lib/supabase/types'
import {
  Loader2,
  Layers,
  Plus,
  Pencil,
  Trash2,
  BookMarked,
  GitBranch,
} from 'lucide-react'

type SemesterWithCourses = CurriculumSemesterPlan & { courses: Array<CurriculumPlanCourse & { course?: Course }> }

export default function AdminCurriculumPage() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [allCourses, setAllCourses] = useState<Course[]>([])
  const [curricula, setCurricula] = useState<Curriculum[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<{
    curriculum: Curriculum
    semesters: SemesterWithCourses[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [deptFilter, setDeptFilter] = useState('')
  const [syncingCe, setSyncingCe] = useState(false)

  const [showCurriculumForm, setShowCurriculumForm] = useState(false)
  const [editCurriculum, setEditCurriculum] = useState<Curriculum | null>(null)
  const [curriculumForm, setCurriculumForm] = useState({
    departmentId: '',
    name: '',
    code: '',
    academicLevel: 'undergraduate' as AcademicLevel,
    description: '',
    totalSemesters: 8,
  })

  const [selectedSemesterId, setSelectedSemesterId] = useState<string | null>(null)
  const [newSemesterNum, setNewSemesterNum] = useState(1)
  const [addCourseId, setAddCourseId] = useState('')
  const [addCourseType, setAddCourseType] = useState<RequirementType>('required')

  const [prereqCourseId, setPrereqCourseId] = useState('')
  const [prerequisites, setPrerequisites] = useState<Array<Prerequisite & { prerequisite_course?: Course }>>([])
  const [prereqLoading, setPrereqLoading] = useState(false)
  const [addPrereqId, setAddPrereqId] = useState('')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const loadList = useCallback(async () => {
    const url = deptFilter ? `/api/admin/curricula?departmentId=${deptFilter}` : '/api/admin/curricula'
    const res = await adminFetch(url)
    const data = await res.json()
    if (res.ok) setCurricula(data.curricula || [])
    else showMsg('error', data.error || 'Failed to load curricula')
  }, [deptFilter])

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true)
    const res = await adminFetch(`/api/admin/curricula/${id}`)
    const data = await res.json()
    if (res.ok) {
      setDetail({ curriculum: data.curriculum, semesters: data.semesters || [] })
      const first = data.semesters?.[0]?.id
      setSelectedSemesterId(first || null)
    } else {
      showMsg('error', data.error || 'Failed to load study plan')
    }
    setDetailLoading(false)
  }, [])

  const loadPrerequisites = useCallback(async (courseId: string) => {
    if (!courseId) {
      setPrerequisites([])
      return
    }
    setPrereqLoading(true)
    const res = await adminFetch(`/api/admin/courses/${courseId}/prerequisites`)
    const data = await res.json()
    if (res.ok) setPrerequisites(data.prerequisites || [])
    setPrereqLoading(false)
  }, [])

  useEffect(() => {
    Promise.all([getAllDepartments(), getAllCoursesAdmin()]).then(([d, c]) => {
      setDepartments(d)
      setAllCourses(c)
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!loading) loadList()
  }, [loading, loadList])

  useEffect(() => {
    if (selectedId) loadDetail(selectedId)
    else setDetail(null)
  }, [selectedId, loadDetail])

  useEffect(() => {
    loadPrerequisites(prereqCourseId)
  }, [prereqCourseId, loadPrerequisites])

  const openCreateCurriculum = () => {
    setEditCurriculum(null)
    setCurriculumForm({
      departmentId: deptFilter || '',
      name: '',
      code: '',
      academicLevel: 'undergraduate',
      description: '',
      totalSemesters: 8,
    })
    setShowCurriculumForm(true)
  }

  const openEditCurriculum = (c: Curriculum) => {
    setEditCurriculum(c)
    setCurriculumForm({
      departmentId: c.department_id,
      name: c.name,
      code: c.code,
      academicLevel: c.academic_level,
      description: c.description || '',
      totalSemesters: c.total_semesters,
    })
    setShowCurriculumForm(true)
  }

  const saveCurriculum = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      departmentId: curriculumForm.departmentId,
      name: curriculumForm.name,
      code: curriculumForm.code,
      academicLevel: curriculumForm.academicLevel,
      description: curriculumForm.description,
      totalSemesters: curriculumForm.totalSemesters,
    }
    const res = editCurriculum
      ? await adminFetch(`/api/admin/curricula/${editCurriculum.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/api/admin/curricula', { method: 'POST', body: JSON.stringify(payload) })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to save curriculum')
      return
    }
    setShowCurriculumForm(false)
    showMsg('success', editCurriculum ? 'Study plan updated.' : 'Curriculum created.')
    await loadList()
    if (data.curriculum?.id) setSelectedId(data.curriculum.id)
    else if (editCurriculum) await loadDetail(editCurriculum.id)
  }

  const deleteCurriculum = async (id: string) => {
    if (!confirm('Delete this curriculum and all semester plans?')) return
    const res = await adminFetch(`/api/admin/curricula/${id}`, { method: 'DELETE' })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to delete')
      return
    }
    if (selectedId === id) setSelectedId(null)
    showMsg('success', 'Curriculum deleted.')
    loadList()
  }

  const addSemesterPlan = async () => {
    if (!selectedId) return
    const res = await adminFetch(`/api/admin/curricula/${selectedId}/semester-plans`, {
      method: 'POST',
      body: JSON.stringify({ semesterNumber: newSemesterNum, title: `Semester ${newSemesterNum}` }),
    })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to add semester')
      return
    }
    showMsg('success', 'Semester plan added.')
    loadDetail(selectedId)
  }

  const addCourseToPlan = async () => {
    if (!selectedSemesterId || !addCourseId) return
    const res = await adminFetch(`/api/admin/semester-plans/${selectedSemesterId}/courses`, {
      method: 'POST',
      body: JSON.stringify({ courseId: addCourseId, requirementType: addCourseType }),
    })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to add course')
      return
    }
    setAddCourseId('')
    showMsg('success', 'Course added to semester plan.')
    if (selectedId) loadDetail(selectedId)
  }

  const toggleRequirementType = async (pc: CurriculumPlanCourse & { course?: Course }) => {
    const next: RequirementType = pc.requirement_type === 'required' ? 'elective' : 'required'
    const res = await adminFetch(`/api/admin/plan-courses/${pc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ requirementType: next }),
    })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to update')
      return
    }
    if (selectedId) loadDetail(selectedId)
  }

  const removePlanCourse = async (planCourseId: string) => {
    const res = await adminFetch(`/api/admin/plan-courses/${planCourseId}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json()
      showMsg('error', data.error || 'Failed to remove')
      return
    }
    if (selectedId) loadDetail(selectedId)
  }

  const addPrerequisite = async () => {
    if (!prereqCourseId || !addPrereqId) return
    const res = await adminFetch(`/api/admin/courses/${prereqCourseId}/prerequisites`, {
      method: 'POST',
      body: JSON.stringify({ prerequisiteCourseId: addPrereqId }),
    })
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to add prerequisite')
      return
    }
    setAddPrereqId('')
    showMsg('success', 'Prerequisite added.')
    loadPrerequisites(prereqCourseId)
  }

  const removePrerequisite = async (prereqRowId: string) => {
    if (!prereqCourseId) return
    const res = await adminFetch(
      `/api/admin/courses/${prereqCourseId}/prerequisites?prerequisiteId=${prereqRowId}`,
      { method: 'DELETE' }
    )
    if (!res.ok) {
      const data = await res.json()
      showMsg('error', data.error || 'Failed to remove')
      return
    }
    loadPrerequisites(prereqCourseId)
  }

  const syncCeCurriculum = async () => {
    setSyncingCe(true)
    try {
      const res = await adminFetch('/api/admin/curricula/backfill-computer-engineering', {
        method: 'POST',
        body: JSON.stringify({
          departmentId: deptFilter || undefined,
          publishOfferings: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Sync failed')
      showMsg('success', data.message || 'CE curriculum synced.')
      await loadList()
      if (data.result?.curriculumId) setSelectedId(data.result.curriculumId)
      else if (selectedId) await loadDetail(selectedId)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Sync failed')
    } finally {
      setSyncingCe(false)
    }
  }

  const selectedSemester = detail?.semesters.find((s) => s.id === selectedSemesterId)
  const deptCourses = detail
    ? allCourses.filter((c) => c.department_id === detail.curriculum.department_id)
    : allCourses

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  const deptName = (id: string) => departments.find((d) => d.id === id)?.name || '—'

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Layers className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Curriculum Management</h1>
            <p className="text-slate-600">
              Department curricula, semester plans, required/elective courses, and prerequisites
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={syncCeCurriculum}
          disabled={syncingCe}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 rounded-lg font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          {syncingCe ? <Loader2 className="w-5 h-5 animate-spin" /> : <BookMarked className="w-5 h-5" />}
          Sync CE study plan
        </button>
        <button
          type="button"
          onClick={openCreateCurriculum}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
        >
          <Plus className="w-5 h-5" />
          New curriculum
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex gap-2 mb-4">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <h2 className="font-semibold text-slate-900 mb-3">Curricula</h2>
          <ul className="space-y-2 max-h-[480px] overflow-y-auto">
            {curricula.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-3 rounded-lg border text-sm ${
                    selectedId === c.id ? 'border-primary-500 bg-primary-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-mono font-medium">{c.code}</span>
                  <span className="block text-slate-700">{c.name}</span>
                  <span className="text-xs text-slate-500">{deptName(c.department_id)}</span>
                </button>
              </li>
            ))}
          </ul>
          {curricula.length === 0 && <p className="text-sm text-slate-500">No curricula yet.</p>}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {!selectedId ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              Select or create a curriculum to manage semester plans.
            </div>
          ) : detailLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : detail ? (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{detail.curriculum.name}</h2>
                  <p className="text-sm text-slate-600">
                    {detail.curriculum.code} · {deptName(detail.curriculum.department_id)} ·{' '}
                    {detail.curriculum.total_semesters} semesters
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => openEditCurriculum(detail.curriculum)} className="px-3 py-1.5 text-sm border rounded-lg hover:bg-slate-50">
                    <Pencil className="w-4 h-4 inline" /> Edit
                  </button>
                  <button type="button" onClick={() => deleteCurriculum(detail.curriculum.id)} className="px-3 py-1.5 text-sm border border-red-200 text-red-700 rounded-lg hover:bg-red-50">
                    <Trash2 className="w-4 h-4 inline" /> Delete
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <BookMarked className="w-4 h-4" /> Semester plans
                </h3>
                <div className="flex flex-wrap gap-2 mb-4">
                  {detail.semesters.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSemesterId(s.id)}
                      className={`px-3 py-1.5 rounded-lg text-sm border ${
                        selectedSemesterId === s.id ? 'bg-slate-900 text-white' : 'bg-white'
                      }`}
                    >
                      {s.title || `Sem ${s.semester_number}`}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 items-end border-t pt-4">
                  <div>
                    <label className="text-xs text-slate-600">Add semester #</label>
                    <input type="number" min={1} max={detail.curriculum.total_semesters} value={newSemesterNum} onChange={(e) => setNewSemesterNum(Number(e.target.value))} className="block w-20 px-2 py-1 border rounded-lg" />
                  </div>
                  <button type="button" onClick={addSemesterPlan} className="px-3 py-2 bg-slate-800 text-white rounded-lg text-sm">Add semester</button>
                </div>
              </div>

              {selectedSemester && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="font-semibold mb-3">
                    {selectedSemester.title} — courses
                  </h3>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <select value={addCourseId} onChange={(e) => setAddCourseId(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 border rounded-lg text-sm">
                      <option value="">Add course...</option>
                      {deptCourses.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                      ))}
                    </select>
                    <select value={addCourseType} onChange={(e) => setAddCourseType(e.target.value as RequirementType)} className="px-3 py-2 border rounded-lg text-sm">
                      <option value="required">Required</option>
                      <option value="elective">Elective</option>
                    </select>
                    <button type="button" onClick={addCourseToPlan} className="px-3 py-2 bg-primary-600 text-white rounded-lg text-sm">Add</button>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left p-2">Course</th>
                        <th className="text-left p-2">Type</th>
                        <th className="text-right p-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSemester.courses?.map((pc) => (
                        <tr key={pc.id} className="border-t">
                          <td className="p-2 font-mono">{pc.course?.code} — {pc.course?.name}</td>
                          <td className="p-2">
                            <button type="button" onClick={() => toggleRequirementType(pc)} className={`px-2 py-0.5 rounded text-xs capitalize ${pc.requirement_type === 'required' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}>
                              {pc.requirement_type}
                            </button>
                          </td>
                          <td className="p-2 text-right">
                            <button type="button" onClick={() => removePlanCourse(pc.id)} className="text-red-600 text-xs">Remove</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!selectedSemester.courses?.length && <p className="text-sm text-slate-500 mt-2">No courses in this semester yet.</p>}
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <GitBranch className="w-4 h-4" /> Course prerequisites
                </h3>
                <select value={prereqCourseId} onChange={(e) => setPrereqCourseId(e.target.value)} className="w-full mb-3 px-3 py-2 border rounded-lg text-sm">
                  <option value="">Select course to manage prerequisites...</option>
                  {deptCourses.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                  ))}
                </select>
                {prereqCourseId && (
                  <>
                    {prereqLoading ? (
                      <div className="flex justify-center py-4">
                        <Loader2 className="w-6 h-6 animate-spin text-slate-600" />
                      </div>
                    ) : (
                      <ul className="space-y-2 mb-4">
                        {prerequisites.map((p) => (
                          <li
                            key={p.id}
                            className="flex justify-between items-center text-sm border rounded-lg px-3 py-2"
                          >
                            <span className="font-mono">
                              {p.prerequisite_course?.code} — {p.prerequisite_course?.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePrerequisite(p.id)}
                              className="text-red-600 text-xs"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                        {prerequisites.length === 0 && (
                          <p className="text-sm text-slate-500">No prerequisites yet.</p>
                        )}
                      </ul>
                    )}
                    <div className="flex gap-2">
                      <select
                        value={addPrereqId}
                        onChange={(e) => setAddPrereqId(e.target.value)}
                        className="flex-1 px-3 py-2 border rounded-lg text-sm"
                      >
                        <option value="">Add prerequisite course...</option>
                        {deptCourses
                          .filter((c) => c.id !== prereqCourseId)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.code} — {c.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={addPrerequisite}
                        className="px-3 py-2 bg-primary-600 text-white rounded-lg text-sm"
                      >
                        Add
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {showCurriculumForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form onSubmit={saveCurriculum} className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-semibold">{editCurriculum ? 'Edit curriculum' : 'New curriculum'}</h2>
            <select required value={curriculumForm.departmentId} onChange={(e) => setCurriculumForm({ ...curriculumForm, departmentId: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
              <option value="">Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input required placeholder="Name" value={curriculumForm.name} onChange={(e) => setCurriculumForm({ ...curriculumForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
            <input required placeholder="Code" value={curriculumForm.code} onChange={(e) => setCurriculumForm({ ...curriculumForm, code: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
            <select value={curriculumForm.academicLevel} onChange={(e) => setCurriculumForm({ ...curriculumForm, academicLevel: e.target.value as AcademicLevel })} className="w-full px-3 py-2 border rounded-lg">
              <option value="undergraduate">Undergraduate</option>
              <option value="graduate">Graduate</option>
              <option value="doctoral">Doctoral</option>
            </select>
            <input type="number" min={1} max={16} value={curriculumForm.totalSemesters} onChange={(e) => setCurriculumForm({ ...curriculumForm, totalSemesters: Number(e.target.value) })} className="w-full px-3 py-2 border rounded-lg" placeholder="Total semesters" />
            <textarea placeholder="Description" value={curriculumForm.description} onChange={(e) => setCurriculumForm({ ...curriculumForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg min-h-[80px]" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCurriculumForm(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
