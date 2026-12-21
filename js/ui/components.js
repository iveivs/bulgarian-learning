// Native DOM components implementing the shared DESIGN_SYSTEM.md contract.
export function element(parent, tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  if (parent) parent.append(node);
  return node;
}

export function button(parent, text, onClick, {
  variant = 'primary', full = false, className = '', type = 'button'
} = {}) {
  const classes = ['button', 'button--' + variant, full && 'button--full', className];
  const node = element(parent, 'button', text, classes.filter(Boolean).join(' '));
  node.type = type;
  if (onClick) node.onclick = onClick;
  return node;
}

// Native checkbox: the whole label is a tap target and remains keyboard accessible.
export function checkbox(parent, text, checked, onChange) {
  const label = element(parent, 'label', '', 'checkbox-control');
  const input = element(label, 'input');
  input.type = 'checkbox';
  input.checked = checked;
  input.onchange = () => {
    if (!input.disabled) onChange(input.checked);
  };
  element(label, 'span', text);
  return {element: label, input};
}

export function card(parent, className = '') {
  return element(parent, 'section', '', ['card', className].filter(Boolean).join(' '));
}

// Native disclosure: keyboard and touch behavior are provided by details/summary.
export function disclosureCard(parent, title, className = '') {
  const panel = element(parent, 'details', '', ['card', 'disclosure-card', className].filter(Boolean).join(' '));
  const summary = element(panel, 'summary', '', 'disclosure-summary');
  element(summary, 'span', title, 'disclosure-title');
  return element(panel, 'div', '', 'disclosure-content');
}

export function pressed(node, value) {
  node.setAttribute('aria-pressed', String(Boolean(value)));
}

export function modeGroup(parent, label, className = '') {
  const group = element(parent, 'div', '', ['segmented', 'answer-modes', className].filter(Boolean).join(' '));
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  return group;
}

// A reusable group of actual buttons. The current value is represented by aria-pressed.
export function segmented(parent, {label, items, value, onChange, className = ''}) {
  const group = modeGroup(parent, label, className);
  const buttons = new Map();
  let selected = value;

  function setValue(next) {
    selected = next;
    for (const [id, control] of buttons) pressed(control, id === selected);
  }

  for (const [id, title] of items) {
    const control = button(group, title, () => {
      if (id === selected) return;
      setValue(id);
      onChange(id);
    }, {variant: 'quiet'});
    buttons.set(id, control);
  }
  setValue(value);
  return {element: group, setValue};
}

export function feedback(parent, {ok, correctAnswer}) {
  const stateClasses = ok ? 'feedback--success feedback-correct' : 'feedback--error feedback-incorrect';
  const notice = element(parent, 'div', '', 'feedback answer-feedback ' + stateClasses);
  notice.setAttribute('role', 'status');
  element(notice, 'strong', ok ? '✓ Верно!' : '✕ Неверно');
  if (!ok) element(notice, 'span', 'Правильный ответ: ' + correctAnswer);
  return notice;
}

export function dataTable(parent, rows, {headers = [], className = ''} = {}) {
  const scroll = element(parent, 'div', '', 'table-scroll');
  const table = element(scroll, 'table', '', className);
  if (headers.length) {
    const head = element(table, 'thead');
    const row = element(head, 'tr');
    for (const header of headers) element(row, 'th', header).setAttribute('scope', 'col');
  }
  const body = element(table, 'tbody');
  for (const row of rows) {
    const tr = element(body, 'tr');
    for (const cell of row) element(tr, 'td', cell);
  }
  return table;
}
