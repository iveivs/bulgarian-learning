import {button, card, dataTable, disclosureCard, element, pressed, segmented} from '../ui/components.js?v=0.1.20';
import {cellTitle, matrixPracticeConfig, personTitle} from '../verb-matrices.js?v=0.1.22';

function renderExample(parent, example) {
  const row = element(parent, 'div', '', 'matrix-example');
  element(row, 'p', example.bg).lang = 'bg';
  element(row, 'p', example.ru);
  element(row, 'p', example.contextRu, 'muted');
}

function renderMatrix(root, matrix, onStart) {
  const {definition, persons, examples} = matrix;
  const panel = card(root, 'matrix-card');
  element(panel, 'h2', definition.title);
  const start = scope => {
    if (root.contains(panel)) onStart(matrixPracticeConfig(matrix, scope));
  };

  // Show the actual 3×3 paradigm for the selected person. The cell
  // detail below still exposes every other person and all examples.
  let previewPerson = definition.persons[0].id;
  const patterns = new Map();
  element(panel, 'p', 'Лицо в матрице', 'muted');
  segmented(panel, {
    label: 'Лицо в матрице',
    items: definition.persons.map(person => [person.id, personTitle(person)]),
    value: previewPerson,
    onChange: id => {
      previewPerson = id;
      updatePreview();
    }
  });
  const grid = element(panel, 'div', '', 'stack matrix-grid');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Глагольная матрица 3×3');
  const controls = new Map();
  const cellByAxes = new Map(definition.matrix.cells.map(cell => [cell.tenseId + ':' + cell.speechAct, cell]));
  const tenses = new Map(definition.tenses.map(tense => [tense.id, tense]));
  const acts = new Map(definition.speechActs.map(act => [act.id, act]));
  const first = cellByAxes.get(definition.matrix.rowOrder[0] + ':' + definition.matrix.columnOrder[0]);
  for (const tenseId of definition.matrix.rowOrder) {
    const row = element(grid, 'div', '', 'matrix-row');
    const tense = tenses.get(tenseId);
    element(row, 'h3', tense.label);
    const cells = element(row, 'div', '', 'matrix-cells');
    for (const actId of definition.matrix.columnOrder) {
      const cell = cellByAxes.get(tenseId + ':' + actId);
      if (!cell) continue;
      const control = button(cells, '', () => {
        if (root.contains(panel)) select(cell);
      }, {variant: 'secondary'});
      element(control, 'span', acts.get(actId).label);
      const pattern = element(control, 'span', '', 'matrix-pattern');
      pattern.lang = 'bg';
      patterns.set(cell.id, pattern);
      controls.set(cell.id, control);
      pressed(control, false);
    }
  }
  function updatePreview() {
    for (const [id, control] of controls) {
      const cell = matrix.cells.get(id);
      const row = cell.rows.find(row => row.personId === previewPerson);
      const pattern = row?.primaryPattern || '—';
      patterns.get(id).textContent = pattern;
      control.setAttribute('aria-label', cellTitle(matrix, cell) + ' · ' + pattern);
    }
  }
  updatePreview();
  button(panel, 'Тренировать все 9 ячеек', () => start({}), {full: true});

  const detail = element(panel, 'section', '', 'matrix-detail');
  function select(cell) {
    for (const [id, control] of controls) pressed(control, id === cell.id);
    detail.replaceChildren();
    element(detail, 'h3', cellTitle(matrix, cell));
    element(detail, 'p', tenses.get(cell.tenseId).grammar, 'muted');
    button(detail, 'Тренировать ячейку', () => start({cellId: cell.id}), {variant: 'secondary', full: true});
    element(detail, 'p', 'Схемы со слотом {сказуемое}; в тренировке используются готовые контекстные фразы.', 'muted');
    for (const row of cell.rows) {
      const person = persons.get(row.personId);
      const form = disclosureCard(detail, personTitle(person) + ' · ' + row.primaryPattern, 'matrix-form');
      element(form, 'p', row.ruPattern);
      if (row.alternativePatterns.length) {
        const alternatives = disclosureCard(form, 'Другие допустимые схемы');
        for (const pattern of row.alternativePatterns) element(alternatives, 'p', pattern).lang = 'bg';
      }
      button(form, 'Тренировать эту форму', () => start({cellId: cell.id, formId: row.id}), {full: true});
      for (const id of row.exampleIds) renderExample(form, examples.get(id));
    }
  }
  select(first);

  if (definition.rules?.length) {
    const rules = disclosureCard(panel, 'Правила матрицы');
    for (const rule of definition.rules) element(rules, 'p', rule);
  }
  if (definition.words?.length) {
    const words = disclosureCard(panel, 'Лексика матрицы');
    dataTable(words, definition.words, {headers:['Болгарский', 'Русский'], className:'reference-table'});
  }
  if (matrix.focusQuestions.length) {
    const focus = card(root, 'matrix-focus');
    element(focus, 'h2', matrix.focusBank.title);
    element(focus, 'p', definition.supplemental.note);
    button(focus, 'Тренировать фокус вопроса', () => start({focus:true}), {full:true});
    const reference = disclosureCard(focus, 'Примеры');
    for (const example of matrix.focusBank.examples) renderExample(reference, example);
  }
}

export function renderVerbMatrices(root, {matrices = [], matrixFailures = [], onStart}) {
  for (const matrix of matrices) renderMatrix(root, matrix, onStart);
  if (matrixFailures.length) element(root, 'p', 'Не удалось загрузить часть материалов матрицы. Обнови страницу.', 'muted');
  if (!matrices.length && !matrixFailures.length) element(root, 'p', 'Глагольные матрицы пока не добавлены.');
}
