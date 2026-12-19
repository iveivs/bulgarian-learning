const key = 'zdravey-progress-v1';

function emptyProgress() {
  return {answers: 0, correct: 0, mistakes: {}, known: [], quizzes: []};
}

export function load() {
  try {
    return JSON.parse(localStorage.getItem(key)) || emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export const state = load();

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
