# Database setup (Supabase)

## 1. Environment variables

Add to `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Get the **service role** key from Supabase → **Settings** → **API** → `service_role` (secret).  
Never commit this key or expose it in client-side code. It is only used in `app/api/admin/users/route.ts`.

Restart `npm run dev` after adding the key.

## 2. Fix admin “Create user” (required if you see “Database error creating new user”)

1. Open **Supabase → SQL Editor**.
2. Paste and run **`database/fix-admin-create-user.sql`**.

This disables the broken auto-profile trigger on `auth.users` and allows the admin API to insert profiles.

## 3. Timetable table & permissions

1. Run **`database/timetables-schema.sql`** (creates table + `building` / `room_number` columns).
2. Run **`database/timetables-rls.sql`** (admin can manage; students/teachers can view).

## 4. Faculty / teacher management

Run **`database/faculty-management.sql`** to add `faculty_role` on profiles and the `advisor_assignments` table for assigning advisers to students.

## 5. Curriculum management

Run **`database/curriculum-management.sql`** to create `curricula`, semester plans, plan courses, and prerequisites tables.

- **Curriculum** → `/dashboard/admin/curriculum` — department curricula, semester plans, required/elective courses, prerequisites

## 6. Enrollment management

Run **`database/enrollment-management.sql`** to add the `limit_override` column on enrollments (for capacity overrides).

- **Enrollments** → `/dashboard/admin/enrollments` — manual enroll, approve, drop, change status, override limits

## 7. Academic records management

Run **`database/academic-records-management.sql`** to add academic standing, graduation status, and CGPA fields on student profiles.

- **Academic Records** → `/dashboard/admin/academic-records` — transcripts, CGPA, graduation approval, academic standing

## 8. Department management

Run **`database/department-management.sql`** to add `head_user_id` on departments (link department head to a faculty profile).

- **Departments** → `/dashboard/admin/departments` — create faculties & departments, assign department heads

## 9. Semester management

Run **`database/semester-management.sql`** to create the `academic_semesters` table (calendar, registration deadlines, open/close registration).

- **Semesters** → `/dashboard/admin/semesters` — academic calendar, registration windows, open/close registration

## 10. Student management permissions

Run **`database/admin-student-rls.sql`** so the registration office can view and update student profiles from the app.

Note: create user, edit student, and reset password API routes use the **service role** key and work even without these policies. The policies help the admin UI load student lists reliably.

## 11. Run RLS policies (optional, for full security)

1. Paste the contents of `database/rls-policies.sql` if you have it.
2. Click **Run**.

## 12. Create your first admin (if needed)

```sql
UPDATE public.user_profiles
SET role = 'admin', is_active = true, is_verified = true
WHERE email = 'your-email@university.edu';
```

## 13. Admin management in the app

- **Courses** → `/dashboard/admin/courses` — create, edit, delete, credit hours, assign instructors, open/close (published/draft)
- **Curriculum** → `/dashboard/admin/curriculum` — department study plans, semesters, required/elective courses, prerequisites
- **Enrollments** → `/dashboard/admin/enrollments` — manual enroll, approve/reject, drop, status changes, override seat limits
- **Academic Records** → `/dashboard/admin/academic-records` — transcripts, CGPA, graduation approval, academic standing
- **Departments** → `/dashboard/admin/departments` — faculties, departments, department heads
- **Semesters** → `/dashboard/admin/semesters` — academic calendar, registration deadlines, open/close registration
- **Reports & Analytics** → `/dashboard/admin/reports` — student, enrollment, department, graduation, and financial reports

## 14. Security & permissions

Run **`database/security-management.sql`** to add audit logs, permission overrides, and account lock metadata.

- **Security** → `/dashboard/admin/security` — change roles, lock/unlock accounts, manage permissions, audit activity

## 15. Faculty abilities (teachers)

Run **`database/faculty-abilities.sql`** for grades breakdown, grade history, attendance, course announcements, and advisor notes.

Run **`database/faculty-course-management.sql`** for course content fields and read access to assigned courses.

Teacher pages (no create/delete courses, no profile/role edits, university-wide student access):

- **My Courses** → `/dashboard/faculty/courses`
- **My Students** → `/dashboard/faculty/students` — enrolled students & performance (read-only profiles)
- **Grades** → `/dashboard/faculty/grades` — midterm/final/assignment, submit final grades
- **Attendance** → `/dashboard/faculty/attendance`
- **Schedule** → `/dashboard/schedule` (view only)
- **Announcements** → `/dashboard/faculty/announcements`
- **Reports** → `/dashboard/faculty/reports` — summaries & CSV export
- **Advising** → `/dashboard/faculty/advising` — advisees, plan engine (passed/remaining/suggested), submit course recommendations (advisor role only)

## 17. Academic advising recommendations

Run **`database/advising-recommendations.sql`** to create `advising_course_recommendations` (advisor suggests → registration office approves → enrollment).

- **Advising (faculty)** → `/dashboard/faculty/advising` — deterministic plan engine; advisors submit recommendations, cannot enroll directly
- **Advisor Recommendations (admin)** → `/dashboard/admin/advising-recommendations` — approve or reject pending recommendations

## 18. Faculty course management (teachers)

Run **`database/faculty-course-management.sql`** for optional `course_content` on courses and RLS so teachers can read/update assigned courses, view enrollments, and view timetables.

- **My Courses** → `/dashboard/faculty/courses` — view assigned courses, edit content, timetable, enrolled students (no create/delete)
- **Teaching Schedule** → `/dashboard/schedule` — all class slots for assigned courses

## 19. Announcements & notifications

Run **`database/announcements-management.sql`** to create the `announcements` log table and notification read/update policies.

- **Security** → `/dashboard/admin/security` — roles, account lock, permissions, audit log
- **Announcements** → `/dashboard/admin/announcements` — send announcements, notify students/faculty, send registration reminders
- **Notifications** → `/dashboard/notifications` — full inbox for all users (also in the header bell)
- **Students** → `/dashboard/admin/students` — add, edit, activate/deactivate, assign student numbers, transfer departments, reset passwords
- **Teachers** → `/dashboard/admin/faculty` — create teachers, assign faculty roles, edit info, remove teachers, assign advisers
- **Users** → `/dashboard/admin/users` — all roles (students, teachers, registration office)

## 20. Portal access requests

Run **`database/access-requests.sql`** to create the `access_requests` table for public access requests (no self-registration).

- **Request Access** → `/auth/signup` — students/teachers submit name, email, role, optional department and message
- **Access Requests (admin)** → `/dashboard/admin/access-requests` — review pending requests, approve (create account), or reject

Public users cannot create accounts directly. After approval, admin creates the account via the pre-filled create-user modal.

