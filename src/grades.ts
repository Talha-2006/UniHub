export interface Grade {
  id: string
  title: string
  score: number
  weight: number
}

// Count hundredths of a percent so decimal weights can add up to exactly 100%.
export function gradeSummary(grades: Grade[]) {
  let weight = 0
  let total = 0
  for (const grade of grades) {
    const units = Math.round(grade.weight * 100)
    weight += units
    total += Math.round(grade.score * 100) * units
  }
  return {
    weight: weight / 100,
    remaining: (10000 - weight) / 100,
    current: weight ? Math.round(total / weight) / 100 : null,
  }
}

export function validPercentage(value: number) {
  return value >= 0 && value <= 100 && Math.round(value * 100) / 100 === value
}
