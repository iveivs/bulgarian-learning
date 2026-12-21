// The approved definition and banks remain untouched. This module only
// joins references and constructs training scopes.
export function createVerbMatrix(definition, banks, focusBank) {
  const cells = new Map(definition.matrix.cells.map(cell => [cell.id, cell]));
  const byCell = new Map(banks.map(bank => [bank.cellId, bank]));
  const persons = new Map(definition.persons.map(person => [person.id, person]));
  const examples = new Map(banks.flatMap(bank => bank.examples).map(example => [example.id, example]));
  const mainQuestions = banks.flatMap(bank => bank.questions);
  const focusQuestions = focusBank?.questions || [];
  const questions = [...mainQuestions, ...focusQuestions];

  // Reject incomplete or mismatched content as a unit, not a half-loaded
  // matrix. The caller isolates an unavailable matrix from legacy topics.
  const axes = new Set(definition.matrix.cells.map(cell => cell.tenseId + ':' + cell.speechAct));
  const expectedAxes = definition.matrix.rowOrder.flatMap(tense => definition.matrix.columnOrder.map(act => tense + ':' + act));
  if (definition.schemaVersion !== 1 || cells.size !== definition.matrix.cells.length ||
      axes.size !== expectedAxes.length || expectedAxes.some(axis => !axes.has(axis)) ||
      byCell.size !== cells.size || banks.length !== cells.size ||
      banks.some(bank => bank.matrixId !== definition.id || !cells.has(bank.cellId) ||
        bank.questions.some(q => q.cellId !== bank.cellId)) ||
      (focusBank && focusBank.matrixId !== definition.id) ||
      new Set(questions.map(q => q.id)).size !== questions.length ||
      definition.matrix.cells.some(cell => !byCell.has(cell.id) ||
        cell.rows.some(row => !persons.has(row.personId) ||
          row.exampleIds.some(id => !examples.has(id))))) {
    throw Error('Несогласованные данные глагольной матрицы');
  }
  return {definition, banks, focusBank, cells, byCell, persons, examples, mainQuestions, focusQuestions, questions};
}

export async function loadVerbMatrix(path, readJson) {
  const definition = await readJson(path);
  const [banks, focusBank] = await Promise.all([
    Promise.all(definition.banks.map(bank => readJson(bank.path))),
    definition.focusContrastFile ? readJson(definition.focusContrastFile) : null
  ]);
  if (definition.banks.some((item, index) => banks[index].cellId !== item.cellId ||
      banks[index].questions.length !== item.questions || banks[index].examples.length !== item.examples) ||
      (definition.focusContrastFile && !focusBank)) {
    throw Error('Неполный банк глагольной матрицы');
  }
  return createVerbMatrix(definition, banks, focusBank);
}

export function cellTitle(matrix, cell) {
  const {tenses, speechActs} = matrix.definition;
  return tenses.find(tense => tense.id === cell.tenseId).label + ' · ' +
    speechActs.find(act => act.id === cell.speechAct).label;
}

export function personTitle(person) {
  return person.bg + ' — ' + person.ru + (person.polite ? ' (вежливо)' : '');
}

export function matrixPracticeConfig(matrix, {cellId = null, formId = null, focus = false} = {}) {
  const {definition} = matrix;
  let questions, subtitle;
  if (focus) {
    if (cellId || formId) throw Error('Дополнительный банк не относится к ячейке');
    questions = matrix.focusQuestions;
    subtitle = 'Фокус вопроса';
  } else if (cellId) {
    const cell = matrix.cells.get(cellId);
    if (!cell) throw Error('Неизвестная ячейка');
    questions = matrix.byCell.get(cellId).questions;
    subtitle = cellTitle(matrix, cell);
    if (formId) {
      const row = cell.rows.find(row => row.id === formId);
      if (!row) throw Error('Неизвестная личная форма');
      questions = questions.filter(q => q.formId === formId);
      subtitle += ' · ' + personTitle(matrix.persons.get(row.personId));
    }
  } else {
    if (formId) throw Error('Личная форма требует ячейку');
    questions = matrix.mainQuestions;
    subtitle = 'Все ячейки';
  }
  if (!questions.length) throw Error('Нет заданий для выбранной формы');
  return {
    questions, topicId: definition.id, title: definition.verb.lemma + ' · ' + subtitle,
    repeat: true, quiz: false, directionalPractice: true
  };
}
