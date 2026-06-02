'use client'

import DashboardContent from '@/components/dashboard/DashboardContent'
import { BookOpen, Calendar, Award, ClipboardList } from 'lucide-react'

export default function StudentDashboardPage() {
  return (
    <DashboardContent
      expectedRole="student"
      quickActions={[
        { name: 'Browse Subjects', href: '/dashboard/courses', icon: BookOpen },
        { name: 'My Courses', href: '/dashboard/my-courses', icon: ClipboardList },
        { name: 'Timetable', href: '/dashboard/timetable', icon: Calendar },
        { name: 'Grades & GPA', href: '/dashboard/grades', icon: Award },
      ]}
    />
  )
}
