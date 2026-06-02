'use client'

import { useCallback, useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import {
  getUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/lib/supabase/queries'
import type { Notification } from '@/lib/supabase/types'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  const load = useCallback(async (uid: string) => {
    const list = await getUserNotifications(uid, 100)
    setNotifications(list)
  }, [])

  useEffect(() => {
    const supabase = createSupabaseClient()
    supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.id
      setUserId(id || null)
      if (id) load(id).finally(() => setLoading(false))
      else setLoading(false)
    })
  }, [load])

  const handleMarkRead = async (n: Notification) => {
    if (n.is_read || !userId) return
    const result = await markNotificationAsRead(n.id)
    if (result.success) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      )
    }
  }

  const handleMarkAll = async () => {
    if (!userId) return
    const result = await markAllNotificationsAsRead(userId)
    if (result.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    }
  }

  const unread = notifications.filter((n) => !n.is_read).length

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="h-7 w-7 text-primary-600" />
            Notifications
          </h1>
          <p className="text-slate-600 mt-1">
            {unread > 0 ? `${unread} unread` : 'You are all caught up'}
          </p>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500">
          No notifications yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => handleMarkRead(n)}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  n.is_read
                    ? 'border-slate-200 bg-white'
                    : 'border-primary-200 bg-primary-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={`font-medium ${n.is_read ? 'text-slate-700' : 'text-slate-900'}`}>
                      {n.title}
                    </p>
                    <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{n.message}</p>
                    {n.type && (
                      <span className="inline-block mt-2 text-xs rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                        {n.type.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
