import {button, card, dataTable, element, pressed} from '../ui/components.js';
import {shuffle, trainingQuestions} from '../training.js';

export const routes = {
  home: 'Главная',
  sessions: 'Занятия',
  homework: 'Домашка',
  reference: 'Справочник',
  practice: 'Тренажёр',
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

function renderTopicActions(root, {topics, onStart}, {quiz = false, label}) {
  for (const topic of topics) {
    const panel = topicCard(root, topic);
    button(panel, label, () => {
      const questions = quiz ? shuffle([...topic.questions]).slice(0, 20) : trainingQuestions(topic);
      onStart({questions, quiz, repeat: !quiz, topicId: topic.id});
    }, {full: true});
  }
}

function home(root, context) {
  element(root, 'p', 'Твой персональный курс болгарского языка.');
  renderTopicActions(root, context, {label: 'Тренироваться'});
  const release = context.catalog.release;
  if (release) {
    const stamp = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short'
    }).format(new Date(release.updatedAt));
    element(root, 'footer', 'Версия ' + release.version + ' · ' + stamp + ' МСК', 'release-footer muted');
  }
}

function reference(root, {topics}) {
  for (const topic of topics) {
    const panel = topicCard(root, topic);
    for (const paragraph of topic.theory) element(panel, 'p', paragraph);
    dataTable(panel, topic.forms);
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

function entries(root, {catalog}, route) {
  const items = catalog[route] || [];
  if (!items.length) element(root, 'p', 'Материалы появятся после добавления занятий с репетитором.');
  for (const item of items) {
    const panel = card(root);
    element(panel, 'h2', item.title);
    element(panel, 'p', item.text);
  }
}

const screens = {
  home, reference, words, mistakes, progress: progressScreen,
  practice: (root, context) => renderTopicActions(root, context, {label: 'Начать'}),
  quiz: (root, context) => renderTopicActions(root, context, {quiz: true, label: '20 вопросов'})
};

export function renderPage(root, route, context) {
  element(root, 'h1', routes[route] || routes.home);
  const screen = Object.hasOwn(screens, route) ? screens[route] : entries;
  screen(root, context, route);
}

export function renderNavigation(root, route) {
  root.replaceChildren();
  for (const [id, title] of Object.entries(routes)) {
    const link = element(root, 'a', title);
    link.href = '#' + id;
    if (id === route) link.setAttribute('aria-current', 'page');
  }
}
