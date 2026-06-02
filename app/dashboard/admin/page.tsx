'use client'

import DashboardContent from '@/components/dashboard/DashboardContent'
import { Users, BookOpen, BarChart3, Calendar, GraduationCap, Layers, ClipboardCheck, FileText, Building2, CalendarRange, Megaphone, Shield, UserCheck } from 'lucide-react'

export default function AdminDashboardPage() {
  return (
    <DashboardContent
      expectedRole="admin"
      quickActions={[
        { name: 'Student Management', href: '/dashboard/admin/students', icon: GraduationCap },
        { name: 'Department Management', href: '/dashboard/admin/departments', icon: Building2 },
        { name: 'Teacher Management', href: '/dashboard/admin/faculty', icon: Users },
        { name: 'Manage Users', href: '/dashboard/admin/users', icon: Users },
        { name: 'Semester Management', href: '/dashboard/admin/semesters', icon: CalendarRange },
        { name: 'Course Management', href: '/dashboard/admin/courses', icon: BookOpen },
        { name: 'Curriculum Management', href: '/dashboard/admin/curriculum', icon: Layers },
        { name: 'Enrollment Management', href: '/dashboard/admin/enrollments', icon: ClipboardCheck },
        { name: 'Advisor Recommendations', href: '/dashboard/admin/advising-recommendations', icon: UserCheck },
        { name: 'Academic Records', href: '/dashboard/admin/academic-records', icon: FileText },
        { name: 'Schedule Management', href: '/dashboard/admin/timetables', icon: Calendar },
        { name: 'Reports & Analytics', href: '/dashboard/admin/reports', icon: BarChart3 },
        { name: 'Announcements', href: '/dashboard/admin/announcements', icon: Megaphone },
        { name: 'Security & Permissions', href: '/dashboard/admin/security', icon: Shield },
      ]}
    />
  )
}
