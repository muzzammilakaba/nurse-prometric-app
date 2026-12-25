const assert = require('node:assert/strict');
const test = require('node:test');
const {
  splitSourceIntoBatches,
  createPdfQuestionBatches,
  hasPrometricQuestionBlueprint,
  parseGeminiQuestions,
  normalizeQuestionClassification,
  getGeminiApiFailureMessage,
  requestGeminiWithRetry,
} = require('./index');

test('splits the complete normalized PDF text into overlapping bounded batches', () => {
  const source = 'alpha beta '.repeat(5000).trim();
  const batches = splitSourceIntoBatches(source);
  const reconstructed = batches[0] + batches.slice(1).map((batch) => batch.slice(500)).join('');

  assert.ok(batches.length > 1);
  assert.ok(batches.every((batch) => batch.length <= 12000));
  assert.equal(reconstructed, source);
});

test('returns no batches for empty or whitespace-only source text', () => {
  assert.deepEqual(splitSourceIntoBatches(''), []);
  assert.deepEqual(splitSourceIntoBatches(' \n\t '), []);
});

test('accepts only unique question sets matching the full Prometric category blueprint', () => {
  const questions = [
    ...Array.from({ length: 30 }, (_, index) => ({ id: `fundamentals-${index}`, material: 'Nursing Fundamentals' })),
    ...Array.from({ length: 60 }, (_, index) => ({ id: `adult-${index}`, material: 'Adult Nursing' })),
    ...Array.from({ length: 45 }, (_, index) => ({ id: `maternal-child-${index}`, material: 'Maternal Child Nursing' })),
    ...Array.from({ length: 15 }, (_, index) => ({ id: `leadership-${index}`, material: 'Nursing Management' })),
  ];

  const duplicateIdQuestions = [...questions];
  duplicateIdQuestions[1] = { ...duplicateIdQuestions[1], id: questions[0].id };
  const wrongCategoryMix = [...questions];
  wrongCategoryMix[0] = { ...wrongCategoryMix[0], material: 'Adult Nursing' };

  assert.equal(hasPrometricQuestionBlueprint(questions), true);
  assert.equal(hasPrometricQuestionBlueprint(questions.slice(1)), false);
  assert.equal(hasPrometricQuestionBlueprint(duplicateIdQuestions), false);
  assert.equal(hasPrometricQuestionBlueprint(wrongCategoryMix), false);

  const categorizedQuestions = questions.map((question) => ({
    ...question,
    category: question.material,
    material: 'Imported Nursing PDF',
  }));
  assert.equal(hasPrometricQuestionBlueprint(categorizedQuestions), true);
});

test('batches page text together and retains its PDF pages for visual answer review', () => {
  const pages = [
    { num: 1, text: 'first page content' },
    { num: 2, text: 'second page content' },
  ];

  assert.deepEqual(createPdfQuestionBatches(pages, 'unused'), [{
    text: 'first page content\nsecond page content',
    pageNumbers: [1, 2],
  }]);
});

test('parses flat categorized questions with answer explanations and no subcategory', () => {
  const sourceText = [
    'A nurse is preparing to administer digoxin. Which finding should be reported?',
    'A. Heart rate 58 bpm',
    'B. Blood pressure 128/76 mmHg',
    'C. Respiratory rate 18/min',
    'D. Temperature 37.2 C',
    'Answer: A',
  ].join('\n');
  const response = {
    questions: [{
      category: 'Adult Nursing',
      question_text: 'A nurse is preparing to administer digoxin. Which finding should be reported?',
      options: [
        'Heart rate 58 bpm',
        'Blood pressure 128/76 mmHg',
        'Respiratory rate 18/min',
        'Temperature 37.2 C',
      ],
      correct_answer: 'A',
      explanation: 'The correct answer is supported by a low pulse. Option analysis: the remaining values are not the immediate concern. Based on general nursing principles.',
    }],
  };
  const result = parseGeminiQuestions(
    JSON.stringify(response),
    { id: 'material-1', title: 'Cardiac Nursing PDF' },
    sourceText,
  );

  assert.equal(result.questions.length, 1);
  assert.equal(result.rejectedCount, 0);
  const [question] = result.questions;
  assert.equal(question.category, 'Adult Nursing');
  assert.equal(question.studyTopic, null);
  assert.equal(question.material, 'Cardiac Nursing PDF');
  assert.equal(question.correctIndex, 0);
  assert.equal(question.question, response.questions[0].question_text);
  assert.equal(question.reviewStatus, 'needs_review');
});

test('allows admins to edit categorized AI questions without a study topic', () => {
  assert.deepEqual(normalizeQuestionClassification({
    category: 'Adult Nursing',
    studyTopic: '',
  }), {
    category: 'Adult Nursing',
    studyTopic: null,
  });
  assert.deepEqual(normalizeQuestionClassification({
    category: 'Adult Nursing',
  }), {
    category: 'Adult Nursing',
    studyTopic: null,
  });
  assert.deepEqual(normalizeQuestionClassification({
    category: 'Adult Nursing',
    studyTopic: ' Cardiac pharmacology ',
  }), {
    category: 'Adult Nursing',
    studyTopic: 'Cardiac pharmacology',
  });
  assert.equal(normalizeQuestionClassification({ category: 'Other' }), null);
});

test('skips invalid generated questions without discarding valid questions from the same response', () => {
  const response = {
    questions: [{
      category: 'Adult Nursing',
      question_text: 'Invented question stem',
      options: ['A', 'B', 'C', 'D'],
      correct_answer: 'A',
      explanation: 'Based on general nursing principles.',
    }, {
      category: 'Other',
      question_text: 'Invented question stem',
      options: ['A', 'B', 'C', 'D'],
      correct_answer: 'A',
      explanation: 'Based on general nursing principles.',
    }],
  };

  const result = parseGeminiQuestions(
    JSON.stringify(response),
    { id: 'id', title: 'PDF' },
    'Original PDF text',
  );
  assert.deepEqual(result.questions, []);
  assert.equal(result.rejectedCount, 2);
});

test('maps Gemini HTTP errors to actionable, credential-safe messages', () => {
  assert.match(getGeminiApiFailureMessage(400), /structured JSON output/i);
  assert.match(getGeminiApiFailureMessage(401), /GEMINI_API_KEY/i);
  assert.match(getGeminiApiFailureMessage(403), /key restrictions/i);
  assert.match(getGeminiApiFailureMessage(404), /GEMINI_MODEL/i);
  assert.match(getGeminiApiFailureMessage(429), /quota or rate limit/i);
  assert.match(getGeminiApiFailureMessage(503), /temporarily unavailable/i);
  assert.doesNotMatch(getGeminiApiFailureMessage(401), /AQ\.|AIza/);
});

test('retries transient Gemini server failures twice and stops after recovery', async () => {
  let requestCount = 0;
  const delays = [];
  const result = await requestGeminiWithRetry(
    'https://gemini.test/generate',
    {},
    async () => {
      requestCount += 1;
      return {
        status: requestCount < 3 ? 503 : 200,
        headers: { get: () => null },
      };
    },
    async (delay) => delays.push(delay),
  );

  assert.equal(result.status, 200);
  assert.equal(requestCount, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test('does not retry Gemini quota or client errors', async () => {
  let requestCount = 0;
  const result = await requestGeminiWithRetry(
    'https://gemini.test/generate',
    {},
    async () => {
      requestCount += 1;
      return {
        status: 429,
        headers: { get: () => null },
      };
    },
    async () => assert.fail('Quota errors should not be retried'),
  );

  assert.equal(result.status, 429);
  assert.equal(requestCount, 1);
});
