export const PROMETRIC_EXAM_NAME = 'UAE, Qatar, Saudi Arabia Prometric Mock Exam'

export const PROMETRIC_EXAM_BLUEPRINT = [
  { id: 'fundamentals', title: 'Nursing Fundamentals', questionCount: 30 },
  { id: 'adult', title: 'Adult Nursing', questionCount: 60 },
  { id: 'maternal-child', title: 'Maternal-Child Nursing', questionCount: 45 },
  { id: 'leadership', title: 'Nursing Management and Leadership', questionCount: 15 },
]

export const PROMETRIC_EXAM_QUESTION_COUNT = PROMETRIC_EXAM_BLUEPRINT.reduce(
  (total, category) => total + category.questionCount,
  0,
)

export const PROMETRIC_EXAM_DURATION_SECONDS = 3 * 60 * 60 + 15 * 60

function uniqueCategoryQuestions(questionBank, categoryId, getCategoryId) {
  const seenIds = new Set()
  return questionBank.filter((question) => {
    if (getCategoryId(question.category || question.material) !== categoryId || seenIds.has(question.id)) return false
    seenIds.add(question.id)
    return true
  })
}

function shuffle(items, random) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const item = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = item
  }
  return shuffled
}

export function getPrometricExamAvailability(questionBank, getCategoryId) {
  return PROMETRIC_EXAM_BLUEPRINT.map((category) => ({
    ...category,
    available: uniqueCategoryQuestions(questionBank, category.id, getCategoryId).length,
  }))
}

export function selectPrometricExamQuestions(questionBank, getCategoryId, random = Math.random) {
  const availability = getPrometricExamAvailability(questionBank, getCategoryId)
  const shortages = availability.filter((category) => category.available < category.questionCount)

  if (shortages.length) return { questions: [], shortages }

  const selectedQuestions = availability.flatMap((category) => {
    const categoryQuestions = uniqueCategoryQuestions(questionBank, category.id, getCategoryId)
    return shuffle(categoryQuestions, random).slice(0, category.questionCount)
  })

  return { questions: shuffle(selectedQuestions, random), shortages: [] }
}
