import {renderVerbMatrices} from './verb-matrix.js?v=0.1.22';
import {button, card, dataTable, disclosureCard, element, pressed} from '../ui/components.js?v=0.1.20';
import {quizQuestions, trainingQuestions} from '../training.js?v=0.1.21';

export const routes = {
  home: 'Главная',
  sessions: 'Занятия',
  homework: 'Домашка',
  reference: 'Справочник',
  practice: 'Тренажёр',
  matrix: 'Матрица',
  quiz: 'Квизы',
  words: 'Словарь',
  mistakes: 'Ошибки',
  progress: 'Прогресс'
};

function topicCard(root, topic) {
  const panel = card(root);
  element(panel, 'h2', topic.title);
  return panel;
}

function startTopic(topic, onStart, quiz = false) {
  const questions = quiz ? quizQuestions(topic) : trainingQuestions(topic);
  onStart({questions, quiz, repeat: !quiz, topicId: topic.id, practiceGroups: topic.practiceGroups || []});
}

function renderTopicActions(root, {topics, onStart}, {quiz = false, label}) {
  for (const topic of topics) {
    const panel = topicCard(root, topic);
    button(panel, label, () => startTopic(topic, onStart, quiz), {full: true});
  }
}

function matrixLink(root, {catalog}) {
  if (!catalog.verbMatrices?.length) return;
  const panel = card(root);
  element(panel, 'h2', 'Глагольная матрица');
  const link = element(panel, 'a', 'Открыть матрицу', 'button button--secondary button--full');
  link.href = '#matrix';
}

function home(root, context) {
  element(root, 'p', 'Твой персональный курс болгарского языка.');
  renderTopicActions(root, context, {label: 'Тренироваться'});
  matrixLink(root, context);
}

// Short reference-only labels; course titles and data are not changed.
const referenceLabels = {
  pronouns: {title: 'Местоимения', headers: ['Болгарский', 'Русский']},
  sam: {title: 'Глагол съм', headers: ['Местоимение', 'Форма съм']}
};
function reference(root, {topics}) {
  const pronouns = topics.find(topic => topic.id === 'pronouns');
  const normalize = value => value.normalize('NFD').replace(/\u0301/g, '').trim().toLowerCase();
  // The legacy sam reference contains a full pronoun translation list. When
  // its entire content already appears in the pronoun table, avoid duplicating it.
  function duplicatesPronounTable(paragraph) {
    if (!pronouns?.forms?.length) return false;
    const pairs = paragraph.replace(/\.$/, '').split(',').map(pair => pair.split(/\s+—\s+/).map(normalize));
    return pairs.length === pronouns.forms.length && pairs.every(pair => pair.length === 2) &&
      pronouns.forms.every(row => pairs.some(pair => pair[0] === normalize(row[0]) && pair[1] === normalize(row[1])));
  }
  const ordered = pronouns ? [pronouns, ...topics.filter(topic => topic !== pronouns)] : topics;
  for (const topic of ordered) {
    const {title, headers} = referenceLabels[topic.id] || {title: topic.title, headers: []};
    const panel = disclosureCard(root, title, 'reference-card');
    for (const paragraph of topic.theory) {
      if (topic.id === 'sam' && duplicatesPronounTable(paragraph)) continue;
      element(panel, 'p', paragraph);
    }
    const compatibleHeaders = topic.forms.every(row => row.length === headers.length) ? headers : [];
    dataTable(panel, topic.forms, {headers: compatibleHeaders, className: 'reference-table'});
  }
}

function words(root, {topics, progress, onToggleKnown}) {
  for (const topic of topics) {
    for (const [word, translation] of topic.words) {
      const panel = card(root);
      element(panel, 'h2', word);
      const text = element(panel, 'p');
      const controls = element(panel, 'div', '', 'cluster');
      const reveal = button(controls, 'Перевод', () => {
        const visible = !text.textContent;
        text.textContent = visible ? translation : '';
        pressed(reveal, visible);
      }, {variant: 'secondary'});
      pressed(reveal, false);

      const id = topic.id + ':' + word;
      const knownLabel = known => known ? 'Знаю ✓' : 'Знаю';
      const known = button(controls, knownLabel(progress.known.includes(id)), () => {
        const value = onToggleKnown(id);
        known.textContent = knownLabel(value);
        pressed(known, value);
      });
      pressed(known, progress.known.includes(id));
    }
  }
}

function mistakes(root, {progress, currentQuestions, onStart}) {
  const activeIds = new Set(currentQuestions.map(q => q.id));
  const questions = Object.values(progress.mistakes).filter(q => activeIds.has(q.id));
  if (questions.length) {
    button(root, 'Повторить ' + questions.length + ' заданий', () => {
      onStart({questions, quiz: false, repeat: false});
    }, {full: true});
  } else {
    element(root, 'p', 'Пока нет ошибок.');
  }
}

function progressScreen(root, {progress}) {
  element(root, 'p', 'Ответов: ' + progress.answers);
  element(root, 'p', 'Точность: ' + (progress.answers ? Math.round(progress.correct / progress.answers * 100) : 0) + '%');
  element(root, 'p', 'Изучено слов: ' + progress.known.length);
  for (const quiz of progress.quizzes) element(root, 'p', quiz.date.slice(0, 10) + ' · ' + quiz.score + '/' + quiz.total);
}

function entries(root, {catalog, topics, onStart}, route) {
  const items = catalog[route] || [];
  if (!items.length) element(root, 'p', 'Материалы появятся после добавления занятий с репетитором.');
  for (const item of items) {
    const panel = card(root);
    element(panel, 'h2', item.title);
    element(panel, 'p', item.text);
    if (item.status) element(panel, 'p', item.status, 'muted');
    const topic = topics.find(topic => topic.id === item.topicId);
    if (topic) {
      const actions = element(panel, 'div', '', 'stack');
      button(actions, 'Тренироваться', () => startTopic(topic, onStart), {full: true});
      button(actions, 'Квиз · 20 вопросов', () => startTopic(topic, onStart, true), {variant: 'secondary', full: true});
      const reference = element(actions, 'a', 'Теория в справочнике');
      reference.href = '#reference';
    }
  }
}

const screens = {
  home, reference, words, mistakes, progress: progressScreen,
  practice: (root, context) => {
    renderTopicActions(root, context, {label: 'Начать'});
    matrixLink(root, context);
  },
  matrix: renderVerbMatrices,
  quiz: (root, context) => renderTopicActions(root, context, {quiz: true, label: '20 вопросов'})
};

export function renderPage(root, route, context) {
  element(root, 'h1', routes[route] || routes.home);
  const screen = Object.hasOwn(screens, route) ? screens[route] : entries;
  screen(root, context, route);
}
