import {button, card, element} from '../ui/components.js?v=0.1.20';
import {renderReferenceBody} from './reference.js?v=0.1.24';

// This component owns presentation only. It never redraws the question,
// submits an answer, schedules advancement or modifies session preferences.
export function trainingReference(parent, reference) {
  const root = element(parent, 'div', '', 'stack training-reference');
  root.hidden = true;

  function update(question) {
    // Every actual question change closes the old disclosure, even when both
    // questions share a card. Null must leave no stale rule or usable control.
    root.replaceChildren();
    const resolved = reference.forQuestion(question);
    root.hidden = !resolved;
    if (!resolved) return;

    const {card: rule, sectionId} = resolved;
    const toggle = button(root, 'Шпаргалка', () => {
      if (!root.contains(toggle)) return;
      if (body.hidden) {
        body.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        element(body, 'h3', rule.title);
        renderReferenceBody(body, rule, reference, {sectionId, showRelatedLinks: false});
        const closeControl = button(body, 'Закрыть шпаргалку', () => {
          if (!root.contains(closeControl)) return;
          close();
          toggle.focus?.();
        }, {variant: 'quiet', full: true});
      } else close();
    }, {variant: 'quiet', full: true});
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'training-reference-body');

    const body = card(root, 'stack training-reference-body');
    body.id = 'training-reference-body';
    body.setAttribute('aria-label', rule.title);
    body.hidden = true;

    function close() {
      body.hidden = true;
      body.replaceChildren();
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  return {update};
}
