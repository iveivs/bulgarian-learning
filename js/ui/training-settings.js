import {button, element, modeGroup, pressed, segmented} from './components.js';
import {samDirections, samGroups} from '../training.js?v=0.1.15';

const answerModes = [['choose', 'Выбрать'], ['write', 'Написать']];
const orderModes = [['ordered', 'По порядку'], ['random', 'Случайно']];

// These controls are mounted once per training session, not once per question.
// Translation direction remains clickable even during answer feedback.
export function trainingSettings(parent, session, onChange) {
  const root = element(parent, 'div', '', 'training-settings');
  const lockable = [];
  const initial = session.settings;

  function group(label, items, setting, className = '', lockDuringFeedback = true) {
    const control = segmented(root, {
      label, items, value: initial[setting], className,
      onChange: value => onChange(setting, value)
    });
    if (lockDuringFeedback) lockable.push(control.element);
    return control;
  }

  const mode = group('Способ ответа', answerModes, 'answerMode');
  const order = session.repeat
    ? group('Порядок заданий', orderModes, 'practiceOrder', 'order-modes')
    : null;
  const type = session.samTraining
    ? group('Тип заданий', samGroups, 'samPracticeGroup', 'reverse-modes', false)
    : null;
  const direction = session.samTraining
    ? group('Направление перевода', samDirections, 'samTranslationDirection', 'reverse-modes', false)
    : null;

  let reverse = null;
  if (session.canReverse) {
    const reverseGroup = modeGroup(root, 'Обратный перевод', 'reverse-modes');
    reverse = button(reverseGroup, '', () => {
      onChange('reverseTranslation', !session.settings.reverseTranslation);
    }, {variant: 'quiet'});
  }

  function sync(hasOptions) {
    const values = session.settings;
    mode.element.hidden = !hasOptions;
    mode.setValue(values.answerMode);
    order?.setValue(values.practiceOrder);
    type?.setValue(values.samPracticeGroup);
    if (direction) {
      direction.element.hidden = !['translation', 'all'].includes(values.samPracticeGroup);
      direction.setValue(values.samTranslationDirection);
    }
    if (reverse) {
      reverse.textContent = 'Обратный перевод: ' + (values.reverseTranslation ? 'вкл.' : 'выкл.');
      pressed(reverse, values.reverseTranslation);
    }
  }

  function setLocked(locked) {
    for (const element of lockable) {
      for (const control of element.querySelectorAll('button')) control.disabled = locked;
    }
  }

  return {sync, setLocked};
}
