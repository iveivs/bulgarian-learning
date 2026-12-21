import {button, element, feedback, pressed} from './components.js?v=0.1.20';
import {sequenceAnswerText, shuffle} from '../training.js?v=0.1.21';

// Build the actual order of independent item IDs, not a multiple-choice code.
export function sequenceControls(parent, {question, onSubmit}) {
  const root = element(parent, 'div', '', 'stack');
  const items = shuffle([...question.items]);
  const texts = new Map(items.map(item => [item.id, item.text]));
  const order = [];
  let checked = false;

  function draw() {
    root.replaceChildren();
    element(root, 'p', 'Нажимай реплики в нужном порядке.', 'muted');
    const choices = element(root, 'div', '', 'stack');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Реплики');
    const selected = element(root, 'ol', '', 'sequence-order');
    selected.setAttribute('aria-label', 'Собранный диалог');
    selected.setAttribute('aria-live', 'polite');
    const actions = element(root, 'div', '', 'stack');
    const controls = new Map();

    function sync() {
      selected.replaceChildren();
      for (const id of order) element(selected, 'li', texts.get(id));
      for (const [id, control] of controls) {
        const used = order.includes(id);
        pressed(control, used);
        control.disabled = used;
      }
      undo.disabled = !order.length;
      submit.disabled = order.length !== items.length;
    }
    for (const item of items) {
      const control = button(choices, item.text, () => {
        if (checked || control.disabled || !root.contains(control)) return;
        order.push(item.id);
        sync();
      }, {variant: 'secondary', full: true});
      control.lang = 'bg';
      controls.set(item.id, control);
    }
    const undo = button(actions, 'Отменить последнюю реплику', () => {
      if (checked || undo.disabled || !root.contains(undo)) return;
      order.pop();
      sync();
    }, {variant: 'quiet', full: true});
    const submit = button(actions, 'Проверить', () => {
      if (checked || submit.disabled || !root.contains(submit)) return;
      checked = true;
      onSubmit(order.join('-'));
    }, {full: true, className: 'answer-submit'});
    sync();
  }

  function showResult(ok, onNext) {
    const correctAnswer = sequenceAnswerText(question, question.correctOrder.join('-'));
    const notice = feedback(null, {ok, correctAnswer});
    root.querySelector('.answer-submit').replaceWith(notice);
    if (!ok) button(root, 'Далее', onNext, {full: true, className: 'answer-next'});
  }

  return {draw, showResult};
}
