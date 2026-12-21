import {trainingQuestions} from './training.js?v=0.1.21';

const isText = value => typeof value === 'string' && value.trim().length > 0;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function latest(items, valid) {
  return Array.isArray(items) ? items.findLast(valid) || null : null;
}

// Extract the first sentence without rewriting the assignment. In particular,
// abbreviations followed by numbers (стр. 23, упр. 9) are not sentence ends.
function shortAssignment(text) {
  const end = text.match(/[.!?](?=\s+[А-ЯЁA-Z][а-яёa-z])/u);
  return end ? text.slice(0, end.index + 1) : text;
}

function availablePractice(topic) {
  if (!topic) return false;
  try {
    return trainingQuestions(topic).length > 0;
  } catch {
    return false;
  }
}

function reviewCount(progress, currentQuestions, matrixFailures) {
  // Topic-load failure already uses the application's global error state.
  // Unavailable matrices, unlike an empty bank, make the full count unknown.
  if (!isRecord(progress.mistakes) || !Array.isArray(currentQuestions) ||
      !Array.isArray(matrixFailures) || matrixFailures.length > 0) return null;
  const mistakes = Object.values(progress.mistakes);
  if (!mistakes.every(q => isRecord(q) && isText(q.id))) return null;
  const activeIds = new Set(currentQuestions.map(q => q.id));
  return mistakes.filter(q => activeIds.has(q.id)).length;
}

function progressSummary(progress) {
  const answers = isCount(progress.answers) ? progress.answers : null;
  const accuracy = answers > 0 && isCount(progress.correct) && progress.correct <= answers
    ? Math.round(progress.correct / answers * 100) : null;
  const words = Array.isArray(progress.known) ? progress.known.length : null;
  const quiz = latest(progress.quizzes, q => isRecord(q) && isCount(q.score) &&
    isCount(q.total) && q.total > 0 && q.score <= q.total);
  if (answers === null && words === null && !quiz) return null;
  return {answers, accuracy, words, quiz};
}

// Read-only view model derived from existing catalog, loaded banks and state.
// No curriculum inference, persistence, invented dates or resume history.
export function dashboardModel({
  catalog, topics, currentQuestions, matrixFailures, progress, progressReadAvailable
}) {
  const session = latest(catalog.sessions, item => isRecord(item) &&
    isText(item.id) && isText(item.topicId) && isText(item.title) && isText(item.text));
  const topic = session ? topics.find(t => t.id === session.topicId) : null;
  const homework = latest(catalog.homework, item => isRecord(item) &&
    isText(item.title) && isText(item.text));
  const readable = progressReadAvailable && isRecord(progress);

  return {
    session,
    practiceTopic: availablePractice(topic) ? topic : null,
    homework: homework ? {
      title: homework.title,
      text: shortAssignment(homework.text),
      status: isText(homework.status) ? homework.status : 'Статус не указан'
    } : null,
    errors: readable ? reviewCount(progress, currentQuestions, matrixFailures) : null,
    progress: readable ? progressSummary(progress) : null
  };
}
