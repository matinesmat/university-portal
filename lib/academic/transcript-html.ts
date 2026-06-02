import type { Department, UserProfile } from '@/lib/supabase/types'
import type { TranscriptSummary } from './transcript'
import { ACADEMIC_STANDING_LABELS, GRADUATION_STATUS_LABELS } from './constants'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function buildTranscriptHtml(
  student: UserProfile,
  department: Department | null,
  transcript: TranscriptSummary,
  generatedAt: string
): string {
  const name = `${student.first_name} ${student.last_name}`
  const standing = student.academic_standing
    ? ACADEMIC_STANDING_LABELS[student.academic_standing]
    : '—'
  const graduation = student.graduation_status
    ? GRADUATION_STATUS_LABELS[student.graduation_status]
    : '—'

  const semesterBlocks = transcript.semesters
    .map((sem) => {
      const rows = sem.courses
        .map((e) => {
          const c = e.course
          return `<tr>
            <td>${escapeHtml(c.code)}</td>
            <td>${escapeHtml(c.name)}</td>
            <td style="text-align:center">${c.credits}</td>
            <td style="text-align:center">${escapeHtml(e.grade || '—')}</td>
            <td style="text-align:center">${e.grade_points != null ? e.grade_points.toFixed(2) : '—'}</td>
          </tr>`
        })
        .join('')

      const semTitle = `${sem.semester_type.charAt(0).toUpperCase() + sem.semester_type.slice(1)} ${sem.academic_year}`

      return `<section class="semester">
          <h3>${escapeHtml(semTitle)} — Semester ${sem.semester_number}</h3>
          <p class="meta">Semester GPA: <strong>${sem.semesterGpa.toFixed(2)}</strong> · Credits: ${sem.earnedCredits} / ${sem.totalCredits}</p>
          <table>
            <thead>
              <tr><th>Code</th><th>Course</th><th>Credits</th><th>Grade</th><th>Points</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </section>`
    })
    .join('')

  const headerBlock = `<div class="header">
    <h1>Official Academic Transcript</h1>
    <h2>University Portal — Registration Office</h2>
    <p><strong>${escapeHtml(name)}</strong></p>
    <p>Student ID: ${escapeHtml(student.student_id || student.email)}</p>
    <p>Department: ${escapeHtml(department?.name || '—')}</p>
    <p>Program: ${escapeHtml(student.academic_level || '—')}</p>
  </div>`

  const summaryBlock = `<div class="summary">
    <p><span>Cumulative GPA (CGPA):</span> <strong>${transcript.cgpa.toFixed(2)}</strong></p>
    <p><span>Credits earned:</span> <strong>${transcript.totalCreditsEarned}</strong></p>
    <p><span>Credits attempted:</span> <strong>${transcript.totalCreditsAttempted}</strong></p>
    <p><span>Academic standing:</span> <strong>${escapeHtml(standing)}</strong></p>
    <p><span>Graduation status:</span> <strong>${escapeHtml(graduation)}</strong></p>
    <p><span>Graded courses:</span> <strong>${transcript.gradedCourseCount}</strong></p>
  </div>`

  const footerBlock = `<div class="footer">
    <p>Generated: ${escapeHtml(generatedAt)}</p>
    <p>This document is issued by the registration office for academic records purposes.</p>
  </div>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Transcript — ${escapeHtml(name)}</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; max-width: 800px; margin: 40px auto; color: #111; line-height: 1.5; }
    h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
    h2 { font-size: 1.1rem; color: #444; font-weight: normal; margin-top: 0; }
    .header { border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 24px; }
    .summary { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 32px; font-size: 0.95rem; }
    .semester { margin-bottom: 28px; page-break-inside: avoid; }
    .semester h3 { font-size: 1rem; margin-bottom: 4px; }
    .meta { font-size: 0.85rem; color: #555; margin: 0 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
    th { background: #f5f5f5; }
    .footer { margin-top: 40px; font-size: 0.8rem; color: #666; border-top: 1px solid #ddd; padding-top: 12px; }
    @media print { body { margin: 20px; } }
  </style>
</head>
<body>
  ${headerBlock}
  ${summaryBlock}
  ${semesterBlocks}
  ${footerBlock}
</body>
</html>`
}
