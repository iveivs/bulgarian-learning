import {button, element, feedback, pressed} from './components.js?v=0.1.20';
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

  function draw(mode, autoCheck = false) {
    root.replaceChildren();
    input = null;
    submitButton = null;
    optionButtons = [];

    if (mode === 'choose' && options.length) {
      const grid = element(root, 'div', '', 'answer-options');
      if (!autoCheck) {
        const submit = button(root, 'Проверить', () => {
          if (root.contains(submit) && !submit.disabled) onSubmit(selected);
        }, actionOptions);
        submit.disabled = !selected;
        submitButton = submit;
      }
      for (const option of options) {
        const control = button(grid, option, () => {
          if (!root.contains(control) || control.disabled) return;
          selected = option;
          for (const peer of optionButtons) pressed(peer, peer === control);
          if (autoCheck) onSubmit(selected);
          else submitButton.disabled = false;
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
      input.lang = question.answerLang || (question.direction === 'bg-ru' ? 'ru' : 'bg');
      input.autocomplete = 'off';
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('aria-label', 'Ответ');
      const field = input;
      field.oninput = () => { if (root.contains(field)) typed = field.value; };
      submitButton = button(form, 'Проверить', null, {...actionOptions, type: 'submit'});
      form.onsubmit = event => {
        event.preventDefault();
        if (root.contains(form) && !field.disabled) onSubmit(field.value);
      };
    }
  }

  function showResult(ok, onNext) {
    if (input) input.classList.add(ok ? 'answer-correct' : 'answer-incorrect');
    for (const option of optionButtons) {
      if (matchesAnswer(question, option.textContent)) option.classList.add('answer-correct');
      else if (option.getAttribute('aria-pressed') === 'true') option.classList.add('answer-incorrect');
    }

    const notice = feedback(null, {ok, correctAnswer: question.answers[0]});
    if (submitButton) submitButton.replaceWith(notice);
    else root.append(notice);
    if (!ok) button(root, 'Далее', onNext, {full: true, className: 'answer-next'});
  }

  return {draw, showResult};
}
