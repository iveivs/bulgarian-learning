import {button, checkbox, element, modeGroup, pressed, segmented} from './components.js?v=0.1.20';
import {samDirections, samGroups} from '../training.js?v=0.1.21';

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

  const topicGroup = session.groups.length
    ? group('Группа заданий', session.groups, 'practiceGroup', 'reverse-modes', false)
    : null;
  const topicDirection = session.groups.length || session.groupDirections.length
    ? group('Направление перевода', samDirections, 'practiceDirection', 'reverse-modes', false)
    : null;

  let reverse = null;
  if (session.canReverse) {
    const reverseGroup = modeGroup(root, 'Обратный перевод', 'reverse-modes');
    reverse = button(reverseGroup, '', () => {
      onChange('reverseTranslation', !session.settings.reverseTranslation);
    }, {variant: 'quiet'});
  }

  const autoCheck = !session.quiz
    ? checkbox(root, 'Проверять сразу', initial.autoCheck, value => onChange('autoCheck', value))
    : null;
  if (autoCheck) lockable.push(autoCheck.element);

  function sync(hasOptions) {
    const values = session.settings;
    mode.element.hidden = !hasOptions;
    mode.setValue(values.answerMode);
    if (autoCheck) {
      autoCheck.element.hidden = !hasOptions || values.answerMode !== 'choose';
      autoCheck.input.checked = values.autoCheck;
    }
    order?.setValue(values.practiceOrder);
    topicGroup?.setValue(values.practiceGroup);
    if (topicDirection) {
      topicDirection.element.hidden = !session.groupDirections.length;
      topicDirection.setValue(values.practiceDirection);
    }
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
      for (const control of element.querySelectorAll('button,input')) control.disabled = locked;
    }
  }

  return {sync, setLocked};
}
