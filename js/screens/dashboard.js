import {dashboardModel} from '../dashboard.js?v=0.1.25';
import {button, card, element} from '../ui/components.js?v=0.1.20';

function link(parent, text, route, variant = 'quiet') {
  const control = element(parent, 'a', text, 'button button--' + variant);
  control.href = '#' + route;
  return control;
}

function actions(parent) {
  return element(parent, 'div', '', 'actions');
}

function metric(parent, label, value, suffix = '') {
  const item = element(parent, 'div', '', 'metric');
  element(item, 'dt', label);
  element(item, 'dd', value === null ? 'Нет данных' : String(value) + suffix, value === null ? 'no-data' : '');
}

export function renderDashboard(root, context, startTopic) {
  const {session, practiceTopic, homework, errors, progress} = dashboardModel(context);
  const dashboard = element(root, 'div', '', 'dashboard');

  const hero = card(dashboard, 'hero');
  element(hero, 'p', session ? 'Последнее занятие' : 'Продолжить обучение', 'section-kicker');
  element(hero, 'h2', session?.title || 'Пока нет занятий');
  element(hero, 'p', session?.text || 'Здесь появится последнее добавленное занятие.');
  const heroActions = actions(hero);
  if (practiceTopic) {
    button(heroActions, 'Тренироваться', () => startTopic(practiceTopic, context.onStart), {variant: 'primary'});
  } else {
    link(heroActions, 'Открыть тренажёр', 'practice', 'primary');
  }
  if (session) link(heroActions, 'К занятиям', 'sessions');

  const assignment = card(dashboard, 'homework');
  element(assignment, 'h2', 'Домашняя работа');
  if (homework) {
    element(assignment, 'h3', homework.title);
    element(assignment, 'p', homework.text);
    element(assignment, 'p', homework.status, 'status');
  } else element(assignment, 'p', 'Пока нет домашней работы.');
  link(actions(assignment), 'К домашней работе', 'homework');

  const review = card(dashboard, 'review');
  element(review, 'h2', 'Повторение');
  if (errors === null) element(review, 'p', 'Данные об ошибках недоступны.');
  else {
    element(review, 'p', String(errors), 'review-count');
    element(review, 'p', errors === 0 ? 'Нет активных ошибок.' : 'Заданий с ошибками. Повтори их, чтобы закрепить материал.');
  }
  if (errors > 0) link(actions(review), 'Работа над ошибками', 'mistakes', 'secondary');
  else link(actions(review), 'К тренировкам', 'practice', 'secondary');

  const statistics = card(dashboard, 'progress');
  element(statistics, 'h2', 'Твой прогресс');
  if (progress === null) element(statistics, 'p', 'Данные о прогрессе недоступны.');
  else {
    const metrics = element(statistics, 'dl', '', 'metrics');
    metric(metrics, 'Ответов', progress.answers);
    metric(metrics, 'Точность', progress.accuracy, '%');
    metric(metrics, 'Изучено слов', progress.words);
    if (progress.quiz) element(statistics, 'p', 'Последний квиз: ' + progress.quiz.score + '/' + progress.quiz.total, 'status');
  }
  link(actions(statistics), 'Весь прогресс', 'progress');
}
