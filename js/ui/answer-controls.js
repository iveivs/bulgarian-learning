import {button, element, feedback, pressed} from './components.js';
import {matchesAnswer} from '../answers.js';

const actionOptions = {full: true, className: 'answer-submit'};

// Owns input/selection only for the current question. The session owns scoring.
export function answerControls(parent, {question, options, onSubmit}) {
  const root = element(parent, 'div');
  let selected = '';
  let typed = '';
  let submitButton;
  let input;
  let optionButtons = [];

  function draw(mode) {
    root.replaceChildren();
    input = null;
    optionButtons = [];

    if (mode === 'choose' && options.length) {
      const grid = element(root, 'div', '', 'answer-options');
      submitButton = button(root, 'Проверить', () => onSubmit(selected), actionOptions);
      submitButton.disabled = !selected;
      for (const option of options) {
        const control = button(grid, option, () => {
          selected = option;
          for (const peer of optionButtons) pressed(peer, peer === control);
          submitButton.disabled = false;
        }, {variant: 'secondary'});
        pressed(control, selected === option);
        optionButtons.push(control);
      }
    } else {
      const form = element(root, 'form', '', 'answer-form');
      input = element(form, 'input');
      input.required = true;
      input.placeholder = 'Ответ';
      input.value = typed;
      input.lang = question.answerLang || 'bg';
      input.autocomplete = 'off';
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('aria-label', 'Ответ');
      input.oninput = () => { typed = input.value; };
      submitButton = button(form, 'Проверить', null, {...actionOptions, type: 'submit'});
      form.onsubmit = event => {
        event.preventDefault();
        onSubmit(input.value);
      };
    }
  }

  function showResult(ok, onNext) {
    if (input) input.classList.add(ok ? 'answer-correct' : 'answer-incorrect');
    for (const option of optionButtons) {
      if (matchesAnswer(question, option.textContent)) option.classList.add('answer-correct');
      else if (option.getAttribute('aria-pressed') === 'true') option.classList.add('answer-incorrect');
    }

    submitButton.replaceWith(feedback(null, {ok, correctAnswer: question.answers[0]}));
    if (!ok) button(root, 'Далее', onNext, {full: true, className: 'answer-next'});
  }

  return {draw, showResult};
}
