import {renderVerbMatrices} from './verb-matrix.js?v=0.1.22';
import {renderReference, renderReferenceLinks} from './reference.js?v=0.1.23';
import {button, card, dataTable, element, pressed} from '../ui/components.js?v=0.1.20';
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

function words(root, {topics, progress, onToggleKnown}, topicId) {
  const selected = topicId ? topics.filter(topic => topic.id === topicId) : topics;
  if (topicId) {
    const link = element(root, 'a', 'Весь словарь', 'button button--secondary');
    link.href = '#words';
    if (!selected.length) element(root, 'p', 'Словарь темы не найден.');
  }
  for (const topic of selected) {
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

function entries(root, {catalog, topics, onStart, reference}, route) {
  const items = catalog[route] || [];
  if (!items.length) element(root, 'p', 'Материалы появятся после добавления занятий с репетитором.');
  for (const item of items) {
    const panel = card(root);
    element(panel, 'h2', item.title);
    element(panel, 'p', item.text);
    if (item.status) element(panel, 'p', item.status, 'muted');
    const topic = topics.find(topic => topic.id === item.topicId);
    const entry = reference?.getEntry(route, item.id);
    // The catalog entry and approved link must identify the same container.
    const linked = entry?.topicId === item.topicId ? entry : null;
    if (topic && route === 'sessions') {
      element(panel, 'h3', 'Конспект занятия');
      for (const paragraph of linked?.note?.theory || topic.theory || []) element(panel, 'p', paragraph);
      if (topic.forms?.length) dataTable(panel, topic.forms);
      if (topic.words?.length) {
        const vocabulary = element(panel, 'a', 'Словарь занятия · ' + topic.words.length, 'button button--secondary');
        vocabulary.href = '#words/' + topic.id;
      }
    }
    if (linked) renderReferenceLinks(panel, reference, linked.referenceIds);
    if (topic) {
      const actions = element(panel, 'div', '', 'stack');
      button(actions, 'Тренироваться', () => startTopic(topic, onStart), {full: true});
      button(actions, 'Квиз · 20 вопросов', () => startTopic(topic, onStart, true), {variant: 'secondary', full: true});
    }
  }
}

const screens = {
  home, reference: renderReference, words, mistakes, progress: progressScreen,
  practice: (root, context) => {
    renderTopicActions(root, context, {label: 'Начать'});
    matrixLink(root, context);
  },
  matrix: renderVerbMatrices,
  quiz: (root, context) => renderTopicActions(root, context, {quiz: true, label: '20 вопросов'})
};

export function renderPage(root, route, context) {
  const [section, selectedId] = route.split('/');
  element(root, 'h1', routes[section] || routes.home);
  if (Object.hasOwn(screens, section)) {
    screens[section](root, context, selectedId);
  } else {
    entries(root, context, section);
  }
}
