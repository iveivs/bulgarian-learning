// Keep the existing evaluation rules exactly; Unicode/stress policy is FEATURE-002.
export function normalizeAnswer(value) {
  return value.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
}

export function matchesAnswer(question, answer) {
  const normalized = normalizeAnswer(answer);
  return question.answers.some(candidate => normalizeAnswer(candidate) === normalized);
}
