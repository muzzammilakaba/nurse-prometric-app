const PRACTICE_QUESTION_LIMIT = 20

function getPracticeQuestionQuota(answeredCount, alreadyAnswered = false, unlimited = false) {
  const count = Math.max(0, Math.floor(Number(answeredCount) || 0))
  const remaining = Math.max(0, PRACTICE_QUESTION_LIMIT - count)

  return {
    limit: unlimited ? null : PRACTICE_QUESTION_LIMIT,
    answeredCount: count,
    remaining: unlimited ? null : remaining,
    reached: !unlimited && remaining === 0,
    allowed: unlimited || alreadyAnswered || remaining > 0,
    unlimited,
  }
}

module.exports = { PRACTICE_QUESTION_LIMIT, getPracticeQuestionQuota }
