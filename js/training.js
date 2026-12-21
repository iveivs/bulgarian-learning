// Only explicitly approved topics gain reverse translation in practice.
// Original grammar questions and all existing question IDs stay unchanged.
export function trainingQuestions(topic) {
  if (Array.isArray(topic.practiceQuestions)) return [...topic.practiceQuestions];
  if (!['pronouns', 'sam'].includes(topic.id)) return [...topic.questions];

  const translations = topic.questions.filter(q => q.prompt.startsWith('Переведи: ') && q.answers?.length);
  const russian = q => q.prompt.slice('Переведи: '.length).trim();
  const options = [...new Set(translations.map(russian))];
  const accents = new Map();
  const unaccent = word => word.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').toLowerCase();

  for (const q of topic.questions) {
    for (const word of q.prompt.match(/[\p{L}\u0301]+/gu) || []) {
      if (word.includes('\u0301')) accents.set(unaccent(word), word.toLowerCase());
    }
  }

  const withKnownStress = text => text.replace(/[\p{L}\u0301]+/gu, word => {
    const marked = accents.get(unaccent(word));
    if (!marked || word.includes('\u0301')) return word;
    return word[0] === word[0].toUpperCase() ? marked[0].toUpperCase() + marked.slice(1) : marked;
  });

  return [...topic.questions, ...translations.map(q => ({
    id: q.id + '-reverse',
    prompt: 'Переведи на русский: ' + withKnownStress(q.answers[0]),
    answers: [russian(q)],
    options,
    answerLang: 'ru'
  }))];
}

// Keep each topic's quiz independent of its training bank; legacy quizzes
// continue to use their existing 20 questions.
export function quizQuestions(topic) {
  return shuffle([...topic.questions]).slice(0, 20);
}

export function allTopicQuestions(topic) {
  return [...new Map([...trainingQuestions(topic), ...topic.questions].map(q => [q.id, q])).values()];
}

// For metadata-based topics, a concrete group may expose its own translation
// directions; the combined group always contains the entire approved bank.
export function groupDirections(questions, group) {
  return [...new Set(questions.filter(q => q.group === group).map(q => q.direction)
    .filter(direction => ['ru-bg', 'bg-ru'].includes(direction)))];
}

export function groupedPracticeQuestions(questions, group, direction) {
  if (group === 'all') return questions;
  const directions = groupDirections(questions, group);
  return questions.filter(q => q.group === group &&
    (!directions.length || direction === 'both' || q.direction === direction));
}

// Format a sequence answer for feedback without changing its stored ID code.
export function sequenceAnswerText(question, answer) {
  const texts = new Map(question.items.map(item => [item.id, item.text]));
  return answer.trim().split(/[-,\s]+/).map(id => texts.get(id) || id).join(' → ');
}

export function isReverseTranslation(question) {
  return question.answerLang === 'ru' && question.id.endsWith('-reverse');
}

// Personal pronoun practice is a vocabulary drill, not a grammar quiz.
// Keep both translation directions and exclude gap/context questions.
export function pronounPracticeQuestions(questions) {
  return questions.filter(question => /^pron-translate-\d+(?:-reverse)?$/.test(question.id));
}

export function shuffle(items) {
  for (let j = items.length - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    [items[j], items[k]] = [items[k], items[j]];
  }
  return items;
}

// One shuffled pass through unresolved questions; mistakes stay in the round.
export function practiceOrder(questions) {
  let remaining = new Set(questions);
  let queue = [];
  let last = null;
  let previousMode = null;
  let previousCount = null;

  return {
    next(mode, active = questions) {
      if (!active.length) return null;
      const allowed = new Set(active);

      if (mode === 'ordered') {
        let index = questions.indexOf(last);
        do {
          index = (index + 1) % questions.length;
        } while (!allowed.has(questions[index]));
        last = questions[index];
      } else {
        if (!active.some(q => remaining.has(q))) {
          remaining = new Set(questions);
          queue = [];
        }
        if (previousMode !== mode || previousCount !== active.length) queue = [];
        queue = queue.filter(q => allowed.has(q) && remaining.has(q));
        if (!queue.length) queue = shuffle(active.filter(q => remaining.has(q)));
        if (queue[0] === last && queue.length > 1) [queue[0], queue[1]] = [queue[1], queue[0]];
        last = queue.shift();
      }

      previousMode = mode;
      previousCount = active.length;
      return last;
    },
    answer(question, ok) {
      if (ok) remaining.delete(question);
    }
  };
}

export const samGroups = [
  ['forms', 'Без контекста'], ['context', 'С контекстом'], ['translation', 'Перевод'], ['all', 'Все']
];
export const samDirections = [
  ['ru-bg', 'RU → BG'], ['bg-ru', 'BG → RU'], ['both', 'Оба']
];

export function samGroupSetting(value) {
  return samGroups.some(([id]) => id === value) ? value : 'forms';
}

export function samDirectionSetting(value) {
  return samDirections.some(([id]) => id === value) ? value : 'ru-bg';
}

// Existing sam exercise types are mapped by their stable IDs. Do not rewrite their data.
export function samPracticeQuestions(questions, group, direction) {
  group = samGroupSetting(group);
  direction = samDirectionSetting(direction);
  return questions.filter(q => {
    if (q.id.startsWith('sam-')) return group === 'forms' || group === 'all';
    if (q.id.startsWith('affirm-')) return group === 'context' || group === 'all';
    if (!q.id.startsWith('tr-') || (group !== 'translation' && group !== 'all')) return false;
    return direction === 'both' || (direction === 'bg-ru' ? isReverseTranslation(q) : !isReverseTranslation(q));
  });
}
