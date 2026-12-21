import {answerControls} from '../ui/answer-controls.js?v=0.1.17';
import {trainingSettings} from '../ui/training-settings.js?v=0.1.17';
import {button, card, element} from '../ui/components.js?v=0.1.17';
import {shuffle} from '../training.js?v=0.1.15';

export function renderTraining(root, session, {
  title, onReturn, onPreference, onRecord, onQuizCompleted
}) {
  root.replaceChildren();
  const header = element(root, 'div', '', 'training-header');
  const heading = element(header, 'div', '', 'training-heading');
  element(heading, 'h1', title);
  const counter = element(heading, 'p', '', 'muted training-counter');
  if (session.repeat) button(header, 'Завершить', () => renderResult(true), {
    variant: 'quiet', className: 'training-exit'
  });

  // Keep the header, card and every settings button mounted across questions.
  const panel = card(root, 'training-card');
  const prompt = element(panel, 'h2');
  const answerRegion = element(panel, 'div');
  const settings = trainingSettings(panel, session, change);

  let generation = 0;
  let controls = null;
  let hasOptions = false;
  let showingFeedback = false;

  function returnButton() {
    button(root, 'Вернуться', onReturn, {full: true});
  }

  function renderResult(exited = false) {
    generation++;
    root.replaceChildren();
    const {score, completed, total} = session.progress;
    if (exited) {
      element(root, 'h1', 'Тренировка завершена');
      element(root, 'p', title, 'muted');
      element(root, 'p', 'Верных ответов: ' + score + ' из ' + completed);
    } else {
      element(root, 'h1', 'Результат: ' + score + ' / ' + total);
      element(root, 'p', title, 'muted');
      if (session.quiz) {
        onQuizCompleted(score, total);
        for (const result of session.results) {
          element(root, 'p', result.q.prompt + ' — ' + result.answer + ' → ' + result.q.answers[0]);
        }
      }
    }
    returnButton();
  }

  function drawAnswer() {
    const {answerMode, autoCheck} = session.settings;
    settings.sync(hasOptions);
    controls?.draw(answerMode, autoCheck);
  }

  function change(name, value) {
    if (!root.contains(panel)) return;
    if (showingFeedback && ['answerMode', 'autoCheck', 'practiceOrder'].includes(name)) return;
    if (!session.changeSetting(name, value)) return;
    onPreference(name, value);
    if (name === 'answerMode' || name === 'autoCheck') drawAnswer();
    else if (name !== 'practiceOrder') next();
  }

  function isCurrent(version) {
    return root.contains(panel) && generation === version;
  }

  function next() {
    const version = ++generation;
    showingFeedback = false;
    if (session.finished) {
      renderResult();
      return;
    }

    const question = session.nextQuestion();
    if (!question) {
      root.replaceChildren();
      element(root, 'p', title, 'muted');
      element(root, 'p', 'В выбранном наборе пока нет заданий.');
      returnButton();
      return;
    }
    const options = Array.isArray(question.options) ? shuffle([...new Set(question.options)]) : [];
    const {index, total, completed} = session.progress;
    const number = session.repeat ? completed + 1 : (index + 1) + ' / ' + total;
    counter.textContent = (session.quiz ? 'Квиз' : 'Тренировка') + ' · ' + number;

    // As in the approved sketch, the pronoun drill displays only the word.
    prompt.textContent = session.pronounTraining
      ? question.prompt.replace(/^Переведи(?: на русский)?:\s*/, '').replace(/^./u, letter => letter.toUpperCase())
      : question.prompt;
    answerRegion.replaceChildren();
    controls = answerControls(answerRegion, {
      question, options, onSubmit: answer => check(answer, version)
    });
    hasOptions = options.length > 0;
    settings.setLocked(false);
    drawAnswer();
  }

  function check(answer, version) {
    // Switching direction or leaving the page invalidates all old callbacks.
    if (!isCurrent(version)) return;
    const result = session.submit(answer);
    if (!result) return;

    onRecord(result.question, result.ok);
    if (session.quiz) {
      next();
      return;
    }

    showingFeedback = true;
    for (const control of answerRegion.querySelectorAll('button,input')) control.disabled = true;
    settings.setLocked(true);

    const advance = () => {
      if (isCurrent(version)) next();
    };
    controls.showResult(result.ok, advance);
    if (result.ok) setTimeout(advance, 1000);
  }

  next();
}
