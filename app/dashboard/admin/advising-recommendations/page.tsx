'use client'

import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import type { AdvisingCourseRecommendation } from '@/lib/supabase/types'
import { UserCheck, Loader2, CheckCircle, XCircle } from 'lucide-react'

type RecRow = AdvisingCourseRecommendation & {
  student?: { first_name: string; last_name: string; student_id?: string; email: string }
  advisor?: { first_name: string; last_name: string }
  course?: { code: string; name: string; max_enrollment: number; current_enrollment: number }
}

export default function AdminAdvisingRecommendationsPage() {
  const [recs, setRecs] = useState<RecRow[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminFetch(`/api/admin/advising-recommendations?status=${filter}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load')
      setRecs(data.recommendations || [])
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  const process = async (id: string, action: 'approve' | 'reject') => {
    const override =
      action === 'approve' &&
      confirm('Approve and enroll student? Check "OK" to override seat limit if course is full.')
        ? true
        : action === 'approve'
          ? false
          : undefined

    if (action === 'reject' && !confirm('Reject this recommendation?')) return

    setActingId(id)
    try {
      const res = await adminFetch(`/api/admin/advising-recommendations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action,
          overrideLimit: action === 'approve' ? override : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      showMsg('success', data.message || `Recommendation ${action}d.`)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed')
    } finally {
      setActingId(null)
    }
  }

  const pending = recs.filter((r) => r.status === 'pending')

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="h-7 w-7" />
          Advisor course recommendations
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Review and approve course suggestions from advisors. Approval enrolls the student; advisors
          cannot enroll directly.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex gap-2">
        {(['pending', 'all'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              filter === f ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700'
            }`}
          >
            {f === 'pending' ? `Pending (${pending.length})` : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : recs.length === 0 ? (
        <p className="text-slate-500 text-sm">No recommendations found.</p>
      ) : (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left p-4">Student</th>
                <th className="text-left p-4">Advisor</th>
                <th className="text-left p-4">Course</th>
                <th className="text-left p-4">Status</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {recs.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="p-4">
                    <p className="font-medium">
                      {r.student?.first_name} {r.student?.last_name}
                    </p>
                    <p className="text-xs text-slate-500">{r.student?.student_id}</p>
                  </td>
                  <td className="p-4 text-slate-600">
                    {r.advisor?.first_name} {r.advisor?.last_name}
                  </td>
                  <td className="p-4">
                    <p className="font-medium">
                      {r.course?.code} — {r.course?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Seats: {r.course?.current_enrollment}/{r.course?.max_enrollment}
                    </p>
                    {r.advisor_note && (
                      <p className="text-xs text-slate-600 mt-1 italic">{r.advisor_note}</p>
                    )}
                  </td>
                  <td className="p-4 capitalize">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        r.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : r.status === 'approved'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {r.status === 'pending' ? (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={actingId === r.id}
                          onClick={() => process(r.id, 'approve')}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-green-700 border border-green-300 rounded-lg hover:bg-green-50"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={actingId === r.id}
                          onClick={() => process(r.id, 'reject')}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 border border-red-300 rounded-lg hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">
                        {r.reviewed_at ? new Date(r.reviewed_at).toLocaleDateString() : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
