/** Scores are typically entered on a 0–20 scale per component (midterm, final, assignment). */

export function normalizeScore(value: number | null | undefined): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null
  return Math.max(0, Math.min(100, value))
}

export function computePercentage(
  midterm: number | null | undefined,
  final: number | null | undefined,
  assignment: number | null | undefined
): number | null {
  const parts: { score: number; weight: number }[] = []
  const m = normalizeScore(midterm)
  const f = normalizeScore(final)
  const a = normalizeScore(assignment)

  if (m != null) parts.push({ score: m <= 20 ? m * 5 : m, weight: 0.35 })
  if (f != null) parts.push({ score: f <= 20 ? f * 5 : f, weight: 0.45 })
  if (a != null) parts.push({ score: a <= 20 ? a * 5 : a, weight: 0.2 })

  if (parts.length === 0) return null
  const weightSum = parts.reduce((s, p) => s + p.weight, 0)
  const total = parts.reduce((s, p) => s + p.score * p.weight, 0)
  return Math.round((total / weightSum) * 10) / 10
}

export function percentageToLetter(pct: number | null): string | null {
  if (pct === null) return null
  if (pct >= 90) return 'A'
  if (pct >= 85) return 'A-'
  if (pct >= 80) return 'B+'
  if (pct >= 75) return 'B'
  if (pct >= 70) return 'B-'
  if (pct >= 65) return 'C+'
  if (pct >= 60) return 'C'
  if (pct >= 55) return 'C-'
  if (pct >= 50) return 'D'
  return 'F'
}

export function letterToGradePoints(letter: string | null): number | null {
  if (!letter) return null
  const map: Record<string, number> = {
    A: 4.0,
    'A-': 3.7,
    'B+': 3.3,
    B: 3.0,
    'B-': 2.7,
    'C+': 2.3,
    C: 2.0,
    'C-': 1.7,
    D: 1.0,
    F: 0.0,
  }
  return map[letter.toUpperCase()] ?? map[letter] ?? null
}

export function computeEnrollmentGrade(
  midterm: number | null | undefined,
  final: number | null | undefined,
  assignment: number | null | undefined
): { percentage: number | null; letter: string | null; gradePoints: number | null } {
  const percentage = computePercentage(midterm, final, assignment)
  const letter = percentageToLetter(percentage)
  return {
    percentage,
    letter,
    gradePoints: letterToGradePoints(letter),
  }
}
