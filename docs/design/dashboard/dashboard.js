/* Design-only fixtures; no imports from the application and no storage access. */
const params = new URLSearchParams(location.search);
const state = params.get("state") || "filled";
const root = document.documentElement;
const themeControl = document.querySelector("#theme-control");
function setTheme(theme) {
  root.dataset.theme = theme;
  const label = theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему";
  themeControl.setAttribute("aria-label", label);
  themeControl.title = label;
}
setTheme(params.get("theme") === "dark" ? "dark" : "light");
themeControl.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
const routes = {home:"Главная", sessions:"Занятия", homework:"Домашка", reference:"Справочник", practice:"Тренажёр", matrix:"Матрица", quiz:"Квизы", words:"Словарь", mistakes:"Ошибки", progress:"Прогресс"};
const feedback = document.querySelector("#demo-feedback");
const demoNote = "Макет · статистика демонстрационная. ";
function element(parent, tag, text, cls) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  parent.append(item);
  return item;
}
function action(parent, label, destination, kind = "quiet") {
  const direct = destination === "startTopic(lesson-02)";
  const control = element(parent, direct ? "button" : "a", label, "button button--" + kind);
  if (direct) control.type = "button"; else control.href = destination;
  control.addEventListener("click", event => {
    event.preventDefault();
    feedback.textContent = demoNote + "Целевое действие: " + destination;
  });
  return control;
}
const nav = document.querySelector("#nav");
Object.entries(routes).forEach(([route,label]) => {
  const link = element(nav,"a",label);
  link.href = "#" + route;
  if (route === "home") link.setAttribute("aria-current","page");
  link.addEventListener("click", event => {
    event.preventDefault();
    feedback.textContent = demoNote + "Переход: #" + route;
  });
});
document.querySelector(".brand").addEventListener("click", event => {
  event.preventDefault();
  feedback.textContent = demoNote + "Переход: #home";
});
const dashboard = document.querySelector("#dashboard");
function card(cls, label) {
  const section = element(dashboard,"section",undefined,"card " + cls);
  if (label) element(section,"h2",label);
  return section;
}
const empty = state === "empty";
const catalogUnavailable = state === "unavailable";
const progressUnavailable = catalogUnavailable || state === "progress-unavailable";
const noHomework = empty || state === "no-homework";
const newLearner = empty || state === "new-learner";
const noErrors = newLearner || state === "no-homework";
const noBank = state === "no-bank";
const hero = card("hero");
element(hero,"p",catalogUnavailable || empty ? "Продолжить обучение" : "Последнее занятие","section-kicker");
element(hero,"h2",catalogUnavailable ? "Материалы недоступны" : empty ? "Пока нет занятий" : "Урок 2 · Знакомство, профессии и вопросы (A1)");
element(hero,"p",catalogUnavailable ? "Не удалось загрузить каталог занятий." : empty ? "Здесь появится последнее добавленное занятие." : "Темы занятия: знакомство, профессии, формы съм, ка́звам се и вопросы.");
const heroActions = element(hero,"div",undefined,"actions");
action(heroActions,catalogUnavailable || empty || noBank ? "Открыть тренажёр" : "Тренироваться",catalogUnavailable || empty || noBank ? "#practice" : "startTopic(lesson-02)","primary");
if (!catalogUnavailable && !empty) action(heroActions,"К занятиям","#sessions");
if (catalogUnavailable) {
  element(hero,"p","Доступность заданий пока неизвестна.","status");
}
const homework = card("homework","Домашняя работа");
if (catalogUnavailable) element(homework,"p","Нет данных о домашней работе.");
else if (noHomework) element(homework,"p","Пока нет домашней работы.");
else {
  element(homework,"h3","Домашняя работа №2");
  element(homework,"p","Здравейте A1–A2 · стр. 23, упр. 9, 12; стр. 24, упр. 13, 14, 15 и чтение.");
  element(homework,"p","Ответы пока не получены; не проверена.","status");
}
action(element(homework,"div",undefined,"actions"),"К домашней работе","#homework");
const review = card("review","Повторение");
if (progressUnavailable) element(review,"p","Данные об ошибках недоступны.");
else if (noErrors) {
  element(review,"p","0","review-count");
  element(review,"p","Нет активных ошибок.");
} else {
  element(review,"p","6","review-count");
  element(review,"p","Заданий с ошибками. Повтори их, чтобы закрепить материал.");
}
action(element(review,"div",undefined,"actions"),!progressUnavailable && !noErrors ? "Работа над ошибками" : "К тренировкам",!progressUnavailable && !noErrors ? "#mistakes" : "#practice","secondary");
const progress = card("progress","Твой прогресс");
if (progressUnavailable) element(progress,"p","Данные о прогрессе недоступны.");
else {
  const metrics = element(progress,"dl",undefined,"metrics");
  [["Ответов",newLearner?"0":"48"],["Точность",newLearner?"Нет данных":"83%"],["Изучено слов",newLearner?"0":"12"]].forEach(([label,value]) => {
    const metric = element(metrics,"div",undefined,"metric");
    element(metric,"dt",label);
    element(metric,"dd",value,value === "Нет данных"?"no-data":undefined);
  });
  if (!newLearner) element(progress,"p","Последний квиз: 16/20","status");
}
action(element(progress,"div",undefined,"actions"),"Весь прогресс","#progress");
