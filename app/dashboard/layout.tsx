'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getUnreadNotificationsCount, getUserNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '@/lib/supabase/queries'
import type { UserProfile, Notification } from '@/lib/supabase/types'
import {
  LayoutDashboard,
  BookOpen,
  Calendar,
  User,
  Settings,
  LogOut,
  GraduationCap,
  Users,
  FileText,
  BarChart3,
  Bell,
  Award,
  ClipboardList,
  X,
  Check
} from 'lucide-react'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotifications, setShowNotifications] = useState(false)
  const notificationRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const loadUser = async () => {
      const supabase = createSupabaseClient()
      
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      
      if (sessionError || !session) {
        router.push('/auth/login')
        return
      }

      setUser(session.user)

      const { data: profileData, error: profileError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (profileError) {
        console.error('Error loading profile:', profileError)
      } else {
        setProfile(profileData)
      }

      setLoading(false)
    }

    loadUser()
  }, [router])

  // Load notifications
  useEffect(() => {
    const loadNotifications = async () => {
      if (!user?.id) return

      const count = await getUnreadNotificationsCount(user.id)
      setUnreadCount(count)

      const notifs = await getUserNotifications(user.id, 5)
      setNotifications(notifs)
    }

    if (user?.id) {
      loadNotifications()
      // Refresh notifications every 30 seconds
      const interval = setInterval(loadNotifications, 30000)
      return () => clearInterval(interval)
    }
  }, [user?.id])

  // Close notifications dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false)
      }
    }

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showNotifications])

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      await markNotificationAsRead(notification.id)
      setUnreadCount(prev => Math.max(0, prev - 1))
      setNotifications(prev => 
        prev.map(n => n.id === notification.id ? { ...n, is_read: true } : n)
      )
    }
    setShowNotifications(false)
  }

  const handleMarkAllAsRead = async () => {
    if (!user?.id) return
    const result = await markAllNotificationsAsRead(user.id)
    if (result.success) {
      setUnreadCount(0)
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    }
  }

  const handleLogout = async () => {
    const supabase = createSupabaseClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  const getNavigationItems = () => {
    if (profile?.role === 'student') {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', active: pathname === '/dashboard' },
        { name: 'Course Registration', icon: BookOpen, href: '/dashboard/courses', active: pathname === '/dashboard/courses' },
        { name: 'My Courses', icon: ClipboardList, href: '/dashboard/my-courses', active: pathname === '/dashboard/my-courses' },
        { name: 'Timetable', icon: Calendar, href: '/dashboard/timetable', active: pathname === '/dashboard/timetable' },
        { name: 'Grades', icon: Award, href: '/dashboard/grades', active: pathname === '/dashboard/grades' },
        { name: 'Profile', icon: User, href: '/dashboard/profile', active: pathname === '/dashboard/profile' },
      ]
    } else if (profile?.role === 'faculty') {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', active: pathname === '/dashboard' },
        { name: 'My Courses', icon: BookOpen, href: '/dashboard/courses', active: pathname === '/dashboard/courses' },
        { name: 'Enrollments', icon: Users, href: '/dashboard/enrollments', active: pathname === '/dashboard/enrollments' },
        { name: 'Schedule', icon: Calendar, href: '/dashboard/schedule', active: pathname === '/dashboard/schedule' },
        { name: 'Grades', icon: FileText, href: '/dashboard/grades', active: pathname === '/dashboard/grades' },
        { name: 'Profile', icon: User, href: '/dashboard/profile', active: pathname === '/dashboard/profile' },
      ]
    } else {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', active: pathname === '/dashboard' },
        { name: 'Users', icon: Users, href: '/dashboard/admin/users', active: pathname === '/dashboard/admin/users' },
        { name: 'Courses', icon: BookOpen, href: '/dashboard/admin/courses', active: pathname === '/dashboard/admin/courses' },
        { name: 'Reports', icon: BarChart3, href: '/dashboard/admin/reports', active: pathname === '/dashboard/admin/reports' },
        { name: 'Settings', icon: Settings, href: '/dashboard/admin/settings', active: pathname === '/dashboard/admin/settings' },
      ]
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200 border-t-slate-800 mx-auto mb-6"></div>
          <p className="text-slate-600 text-lg font-medium">Loading...</p>
        </div>
      </div>
    )
  }

  const navigationItems = getNavigationItems()

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-slate-900 text-white transition-all duration-300 flex flex-col`}>
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 p-2 rounded-lg">
              <GraduationCap className="w-6 h-6 text-amber-400" />
            </div>
            {sidebarOpen && (
              <div>
                <h1 className="text-xl font-bold tracking-tight">University Portal</h1>
                <p className="text-xs text-slate-400 mt-0.5">Academic Management</p>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navigationItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.name}
                onClick={() => router.push(item.href)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                  item.active
                    ? 'bg-slate-800 text-white shadow-lg'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span className="text-sm font-medium">{item.name}</span>}
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-slate-800/50">
            {profile?.photo_url ? (
              <img
                src={profile.photo_url}
                alt={`${profile.first_name} ${profile.last_name}`}
                className="w-10 h-10 rounded-full object-cover border border-slate-700 flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5" />
            </div>
            )}
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {profile?.first_name} {profile?.last_name}
                </p>
                <p className="text-xs text-slate-400 capitalize">{profile?.role}</p>
              </div>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 mt-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-all"
          >
            <LogOut className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-slate-200 shadow-sm">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">
                  {navigationItems.find(item => item.active)?.name || 'Dashboard'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {new Date().toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative" ref={notificationRef}>
                  <button 
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                    )}
                  </button>
                  
                  {/* Notifications Dropdown */}
                  {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-slate-200 z-50 max-h-96 overflow-hidden flex flex-col">
                      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-slate-900">Notifications</h3>
                        {unreadCount > 0 && (
                          <button
                            onClick={handleMarkAllAsRead}
                            className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                          >
                            Mark all as read
                          </button>
                        )}
                      </div>
                      <div className="overflow-y-auto flex-1">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center">
                            <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-sm text-slate-600">No notifications</p>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {notifications.map((notification) => (
                              <button
                                key={notification.id}
                                onClick={() => handleNotificationClick(notification)}
                                className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${
                                  !notification.is_read ? 'bg-blue-50/50' : ''
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`flex-shrink-0 w-2 h-2 rounded-full mt-2 ${
                                    !notification.is_read ? 'bg-primary-600' : 'bg-transparent'
                                  }`} />
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-sm font-medium mb-1 ${
                                      !notification.is_read ? 'text-slate-900' : 'text-slate-700'
                                    }`}>
                                      {notification.title}
                                    </p>
                                    <p className="text-xs text-slate-600 line-clamp-2">
                                      {notification.message}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1">
                                      {new Date(notification.created_at).toLocaleDateString('en-US', {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })}
                                    </p>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {notifications.length > 0 && (
                        <div className="p-3 border-t border-slate-200">
                          <button
                            onClick={() => {
                              setShowNotifications(false)
                              router.push('/dashboard/notifications')
                            }}
                            className="w-full text-center text-sm text-primary-600 hover:text-primary-700 font-medium"
                          >
                            View all notifications
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <LayoutDashboard className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}

