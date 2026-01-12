'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { 
  getUnreadNotificationsCount,
  getStudentActiveCoursesCount,
  getStudentWeeklyHours,
  getStudentGPA,
  getFacultyActiveCoursesCount,
  getFacultyTotalStudents,
  getFacultyWeeklyClasses,
  getFacultyGradingTasks,
  getActiveUsersCount,
  getAvailableCoursesCount,
  getSemesterEnrollmentsCount
} from '@/lib/supabase/queries'
import type { UserProfile } from '@/lib/supabase/types'
import {
  ChevronRight,
  Clock,
  Award,
  BookOpen,
  Users,
  Calendar,
  FileText,
  BarChart3,
  ClipboardList
} from 'lucide-react'

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notificationCount, setNotificationCount] = useState(0)
  
  // Student stats
  const [activeCourses, setActiveCourses] = useState(0)
  const [weeklyHours, setWeeklyHours] = useState(0)
  const [gpa, setGpa] = useState<number | null>(null)
  
  // Faculty stats
  const [facultyCourses, setFacultyCourses] = useState(0)
  const [totalStudents, setTotalStudents] = useState(0)
  const [weeklyClasses, setWeeklyClasses] = useState(0)
  const [gradingTasks, setGradingTasks] = useState(0)
  
  // Admin stats
  const [activeUsers, setActiveUsers] = useState(0)
  const [availableCourses, setAvailableCourses] = useState(0)
  const [enrollments, setEnrollments] = useState(0)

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

      // Load notification count
      const count = await getUnreadNotificationsCount(session.user.id)
      setNotificationCount(count)

      // Load role-specific statistics
      if (profileData?.role === 'student') {
        const [coursesCount, hours, studentGPA] = await Promise.all([
          getStudentActiveCoursesCount(session.user.id),
          getStudentWeeklyHours(session.user.id),
          getStudentGPA(session.user.id)
        ])
        setActiveCourses(coursesCount)
        setWeeklyHours(hours)
        setGpa(studentGPA)
      } else if (profileData?.role === 'faculty') {
        const [coursesCount, students, classes, tasks] = await Promise.all([
          getFacultyActiveCoursesCount(session.user.id),
          getFacultyTotalStudents(session.user.id),
          getFacultyWeeklyClasses(session.user.id),
          getFacultyGradingTasks(session.user.id)
        ])
        setFacultyCourses(coursesCount)
        setTotalStudents(students)
        setWeeklyClasses(classes)
        setGradingTasks(tasks)
      } else if (profileData?.role === 'admin') {
        const [users, courses, enrolls] = await Promise.all([
          getActiveUsersCount(),
          getAvailableCoursesCount(),
          getSemesterEnrollmentsCount()
        ])
        setActiveUsers(users)
        setAvailableCourses(courses)
        setEnrollments(enrolls)
      }

      setLoading(false)
    }

    loadUser()
  }, [router])

  // Refresh notification count periodically
  useEffect(() => {
    if (!user?.id) return

    const interval = setInterval(async () => {
      const count = await getUnreadNotificationsCount(user.id)
      setNotificationCount(count)
    }, 30000) // Refresh every 30 seconds

    return () => clearInterval(interval)
  }, [user?.id])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200 border-t-slate-800 mx-auto mb-6"></div>
          <p className="text-slate-600 text-lg font-medium">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  const getNavigationItems = () => {
    if (profile?.role === 'student') {
      return [
        { name: 'Course Registration', href: '/dashboard/courses', icon: BookOpen },
        { name: 'My Courses', href: '/dashboard/my-courses', icon: ClipboardList },
        { name: 'Timetable', href: '/dashboard/timetable', icon: Calendar },
      ]
    } else if (profile?.role === 'faculty') {
      return [
        { name: 'My Courses', href: '/dashboard/courses', icon: BookOpen },
        { name: 'Enrollments', href: '/dashboard/enrollments', icon: Users },
        { name: 'Schedule', href: '/dashboard/schedule', icon: Calendar },
      ]
    } else {
      return [
        { name: 'Users', href: '/dashboard/admin/users', icon: Users },
        { name: 'Courses', href: '/dashboard/admin/courses', icon: BookOpen },
        { name: 'Reports', href: '/dashboard/admin/reports', icon: BarChart3 },
      ]
    }
  }

  const navigationItems = getNavigationItems()

  return (
    <div className="p-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {profile?.role === 'student' && (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-sm text-slate-500">Enrolled</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{activeCourses}</h3>
              <p className="text-sm text-slate-600">Active Courses</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-amber-100 rounded-lg">
                  <Clock className="w-6 h-6 text-amber-600" />
                </div>
                <span className="text-sm text-slate-500">This Week</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{weeklyHours.toFixed(1)}</h3>
              <p className="text-sm text-slate-600">Hours Scheduled</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Award className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-sm text-slate-500">GPA</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">
                {gpa !== null ? gpa.toFixed(2) : '-'}
              </h3>
              <p className="text-sm text-slate-600">Current Grade</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <Calendar className="w-6 h-6 text-purple-600" />
                </div>
                <span className="text-sm text-slate-500">Pending</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{notificationCount}</h3>
              <p className="text-sm text-slate-600">Notifications</p>
            </div>
          </>
        )}

        {profile?.role === 'faculty' && (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-sm text-slate-500">Teaching</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{facultyCourses}</h3>
              <p className="text-sm text-slate-600">Active Courses</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-amber-100 rounded-lg">
                  <Users className="w-6 h-6 text-amber-600" />
                </div>
                <span className="text-sm text-slate-500">Total</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{totalStudents}</h3>
              <p className="text-sm text-slate-600">Students</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Calendar className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-sm text-slate-500">This Week</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{weeklyClasses}</h3>
              <p className="text-sm text-slate-600">Classes Scheduled</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <FileText className="w-6 h-6 text-purple-600" />
                </div>
                <span className="text-sm text-slate-500">Pending</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{gradingTasks}</h3>
              <p className="text-sm text-slate-600">Grading Tasks</p>
            </div>
          </>
        )}

        {profile?.role === 'admin' && (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-sm text-slate-500">Total</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{activeUsers}</h3>
              <p className="text-sm text-slate-600">Active Users</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-amber-100 rounded-lg">
                  <BookOpen className="w-6 h-6 text-amber-600" />
                </div>
                <span className="text-sm text-slate-500">Available</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{availableCourses}</h3>
              <p className="text-sm text-slate-600">Courses</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <ClipboardList className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-sm text-slate-500">This Semester</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">{enrollments}</h3>
              <p className="text-sm text-slate-600">Enrollments</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <BarChart3 className="w-6 h-6 text-purple-600" />
                </div>
                <span className="text-sm text-slate-500">System</span>
              </div>
              <h3 className="text-3xl font-bold text-slate-900 mb-1">100%</h3>
              <p className="text-sm text-slate-600">Uptime</p>
            </div>
          </>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900">Profile Information</h3>
            <button
              onClick={() => router.push('/dashboard/profile')}
              className="text-sm text-slate-600 hover:text-slate-900 flex items-center gap-1"
            >
              Edit <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              {profile?.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={`${profile.first_name} ${profile.last_name}`}
                  className="w-16 h-16 rounded-full object-cover border border-slate-200"
                />
              ) : (
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white text-xl font-semibold">
                  {profile?.first_name?.[0]}
                  {profile?.last_name?.[0]}
              </div>
              )}
              <div>
                <h4 className="text-lg font-semibold text-slate-900">
                  {profile?.first_name} {profile?.last_name}
                </h4>
                <p className="text-sm text-slate-600 capitalize">{profile?.role}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">Email</label>
                <p className="text-sm text-slate-900 mt-1">{profile?.email || user?.email}</p>
              </div>
              {profile?.student_id && (
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">Student ID</label>
                  <p className="text-sm text-slate-900 mt-1">{profile.student_id}</p>
                </div>
              )}
              {profile?.employee_id && (
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">Employee ID</label>
                  <p className="text-sm text-slate-900 mt-1">{profile.employee_id}</p>
                </div>
              )}
              {profile?.academic_level && (
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">Academic Level</label>
                  <p className="text-sm text-slate-900 mt-1 capitalize">{profile.academic_level}</p>
                </div>
              )}
              {profile?.current_semester && (
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">Semester</label>
                  <p className="text-sm text-slate-900 mt-1">Semester {profile.current_semester}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {navigationItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.name}
                  onClick={() => router.push(item.href)}
                  className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-5 h-5 text-slate-600 group-hover:text-slate-900" />
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">{item.name}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600" />
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
