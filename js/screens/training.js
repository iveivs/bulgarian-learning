import {answerControls} from '../ui/answer-controls.js';
import {button, card, element, modeGroup, pressed, segmented} from '../ui/components.js';
import {isReverseTranslation, samDirections, samGroups, shuffle} from '../training.js';

const answerModes = [['choose', 'Выбрать'], ['write', 'Написать']];
const orderModes = [['ordered', 'По порядку'], ['random', 'Случайно']];

export function renderTraining(root, session, {
  onReturn, onPreference, onRecord, onQuizCompleted
}) {
  function returnButton() {
    button(root, 'Вернуться', onReturn, {full: true});
  }

  function renderResult(exited = false) {
    root.replaceChildren();
    const {score, completed, total} = session.progress;
    if (exited) {
      element(root, 'h1', 'Тренировка завершена');
      element(root, 'p', 'Верных ответов: ' + score + ' из ' + completed);
    } else {
      element(root, 'h1', 'Результат: ' + score + ' / ' + total);
      if (session.quiz) {
        onQuizCompleted(score, total);
        for (const result of session.results) {
          element(root, 'p', result.q.prompt + ' — ' + result.answer + ' → ' + result.q.answers[0]);
        }
      }
    }
    returnButton();
  }

  function change(name, value) {
    if (!session.changeSetting(name, value)) return false;
    onPreference(name, value);
    return true;
  }

  function next() {
    if (session.finished) {
      renderResult();
      return;
    }
    root.replaceChildren();

    const question = session.nextQuestion();
    if (!question) {
      element(root, 'p', 'В выбранном наборе пока нет заданий.');
      returnButton();
      return;
    }
    const options = Array.isArray(question.options) ? shuffle([...new Set(question.options)]) : [];
    const {index, total, completed} = session.progress;
    const number = session.repeat ? completed + 1 : (index + 1) + ' / ' + total;

    const header = element(root, 'div', '', 'training-header');
    element(header, 'h1', (session.quiz ? 'Квиз' : 'Тренировка') + ' · ' + number);
    if (session.repeat) button(header, 'Завершить', () => renderResult(true), {
      variant: 'quiet', className: 'training-exit'
    });
    const panel = card(root, 'training-card');
    element(panel, 'h2', question.prompt);

    const controls = answerControls(panel, {question, options, onSubmit: check});
    const settings = element(panel, 'div', '', 'training-settings');
    const initial = session.settings;
    const mode = segmented(settings, {
      label: 'Способ ответа',
      items: answerModes,
      value: initial.answerMode,
      onChange: value => {
        if (change('answerMode', value)) controls.draw(value);
      }
    });
    mode.element.hidden = !options.length;

    if (session.repeat) {
      segmented(settings, {
        label: 'Порядок заданий',
        items: orderModes,
        value: initial.practiceOrder,
        className: 'order-modes',
        onChange: value => change('practiceOrder', value)
      });
    }

    if (session.samTraining) {
      segmented(settings, {
        label: 'Тип заданий',
        items: samGroups,
        value: initial.samPracticeGroup,
        className: 'reverse-modes',
        onChange: value => {
          if (change('samPracticeGroup', value)) next();
        }
      });
      if (initial.samPracticeGroup === 'translation' || initial.samPracticeGroup === 'all') {
        segmented(settings, {
          label: 'Направление перевода',
          items: samDirections,
          value: initial.samTranslationDirection,
          className: 'reverse-modes',
          onChange: value => {
            if (change('samTranslationDirection', value)) next();
          }
        });
      }
    }

    if (session.canReverse) {
      const group = modeGroup(settings, 'Обратный перевод', 'reverse-modes');
      const label = () => 'Обратный перевод: ' + (session.settings.reverseTranslation ? 'вкл.' : 'выкл.');
      const toggle = button(group, label(), () => {
        const enabled = !session.settings.reverseTranslation;
        if (!change('reverseTranslation', enabled)) return;
        if (!enabled && isReverseTranslation(question)) {
          next();
          return;
        }
        toggle.textContent = label();
        pressed(toggle, enabled);
      }, {variant: 'quiet'});
      pressed(toggle, initial.reverseTranslation);
    }

    function check(answer) {
      // Ignore handlers from a removed question (e.g. after changing a filter).
      if (!root.contains(panel)) return;
      const result = session.submit(answer);
      if (!result) return;

      onRecord(result.question, result.ok);
      if (session.quiz) {
        next();
        return;
      }
      for (const control of panel.querySelectorAll('button,input')) control.disabled = true;

      const advance = () => {
        if (root.contains(panel)) next();
      };
      controls.showResult(result.ok, advance);
      if (result.ok) setTimeout(advance, 1000);
    }

    controls.draw(initial.answerMode);
  }

  next();
}
