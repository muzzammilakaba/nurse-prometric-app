import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROMETRIC_EXAM_BLUEPRINT,
  PROMETRIC_EXAM_DURATION_SECONDS,
  PROMETRIC_EXAM_QUESTION_COUNT,
  getPrometricExamAvailability,
  selectPrometricExamQuestions,
} from './prometricExam.js'

const getCategoryId = (value) => PROMETRIC_EXAM_BLUEPRINT.find(
  ({ id, title }) => id === value || title === value,
)?.id || value

function makeQuestionBank() {
  return PROMETRIC_EXAM_BLUEPRINT.flatMap(({ id, questionCount }) =>
    Array.from({ length: questionCount + 4 }, (_, index) => ({
      id: `${id}-${index}`,
      material: id,
    })),
  )
}

test('builds a 150-question exam with the requested category mix and no duplicate IDs', () => {
  const { questions, shortages } = selectPrometricExamQuestions(makeQuestionBank(), getCategoryId, () => 0.5)
  const counts = new Map(PROMETRIC_EXAM_BLUEPRINT.map(({ id }) => [id, 0]))

  questions.forEach((question) => counts.set(question.material, counts.get(question.material) + 1))

  assert.deepEqual(shortages, [])
  assert.equal(questions.length, PROMETRIC_EXAM_QUESTION_COUNT)
  assert.equal(new Set(questions.map((question) => question.id)).size, questions.length)
  PROMETRIC_EXAM_BLUEPRINT.forEach(({ id, questionCount }) => assert.equal(counts.get(id), questionCount))
  assert.equal(PROMETRIC_EXAM_DURATION_SECONDS, 11700)
})

test('reports category shortages and selects nothing until every quota can be met', () => {
  const questionBank = makeQuestionBank().filter((question) => question.material !== 'adult')
  const result = selectPrometricExamQuestions(questionBank, getCategoryId)
  const availability = getPrometricExamAvailability(questionBank, getCategoryId)

  assert.deepEqual(result.questions, [])
  assert.deepEqual(result.shortages.map(({ id, questionCount, available }) => ({ id, questionCount, available })), [
    { id: 'adult', questionCount: 60, available: 0 },
  ])
  assert.equal(availability.length, PROMETRIC_EXAM_BLUEPRINT.length)
})

test('uses the classified Prometric category when selecting questions from a PDF', () => {
  const questionBank = makeQuestionBank().map((question) => ({
    ...question,
    category: question.material,
    material: 'Imported Nursing PDF',
  }))
  const availability = getPrometricExamAvailability(questionBank, getCategoryId)

  assert.deepEqual(
    availability.map(({ id, available }) => ({ id, available })),
    PROMETRIC_EXAM_BLUEPRINT.map(({ id, questionCount }) => ({ id, available: questionCount + 4 })),
  )
})
