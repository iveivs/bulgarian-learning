const key = 'zdravey-progress-v1';

function emptyProgress() {
  return {answers: 0, correct: 0, mistakes: {}, known: [], quizzes: []};
}

// The old fallback and stored schema stay intact. Expose the result of the
// same initial read separately, so a failed read is not shown as zero progress.
function readProgress() {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return {value: emptyProgress(), available: true};
    const value = JSON.parse(raw);
    return {value: value || emptyProgress(), available: value !== null &&
      typeof value === 'object' && !Array.isArray(value)};
  } catch {
    return {value: emptyProgress(), available: false};
  }
}

export function load() {
  return readProgress().value;
}

const initial = readProgress();
export const state = initial.value;
export const progressReadAvailable = initial.available;

export function save() {
  localStorage.setItem(key, JSON.stringify(state));
}

export function record(question, ok) {
  state.answers++;
  if (ok) {
    state.correct++;
    delete state.mistakes[question.id];
  } else {
    state.mistakes[question.id] = question;
  }
  save();
}

export function setPreference(name, value) {
  state[name] = value;
  save();
}

export function recordQuiz(score, total) {
  state.quizzes.push({score, total, date: new Date().toISOString()});
  save();
}

export function toggleKnown(id) {
  const known = !state.known.includes(id);
  state.known = known ? [...state.known, id] : state.known.filter(item => item !== id);
  save();
  return known;
}
