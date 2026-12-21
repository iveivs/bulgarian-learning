import {allTopicQuestions} from './training.js?v=0.1.21';

// Canonical thematic cards and their approved links. No question is inferred
// from a title, prefix, selected group or nearby rule.
export function createReferenceCatalog(document, links, {topics, matrices = []}) {
  const fail = () => { throw Error('Несогласованные данные справочника'); };
  if (document.schemaVersion !== 1 || links.schemaVersion !== 1 ||
      document.status !== 'approved' || links.status !== 'approved') fail();

  const index = new Map(document.cards.map(card => [card.id, card]));
  const sources = new Map(document.sources.map(source => [source.id, source]));
  const topicIndex = new Map(topics.map(topic => [topic.id, topic]));
  const questions = new Map();
  const questionLinks = new Map();
  if (index.size !== document.cards.length || sources.size !== document.sources.length) fail();

  for (const card of index.values()) {
    if (!card.id || !card.title || !card.rule ||
        !['lesson', 'approved-pilot'].includes(card.scope) ||
        (card.parentId && !index.has(card.parentId)) ||
        (card.relatedIds || []).some(id => !index.has(id)) ||
        card.sources.some(source => !sources.has(source.id))) fail();
  }

  function register(question) {
    if (questions.has(question.id)) fail();
    questions.set(question.id, question);
  }
  for (const topic of topics) for (const question of allTopicQuestions(topic)) register(question);
  for (const matrix of matrices) for (const question of matrix.questions) register(question);

  function assign(id, referenceId, sectionId = null, matrixPosition = null) {
    if (!questions.has(id) || questionLinks.has(id)) fail();
    if (referenceId !== null && !index.has(referenceId)) fail();
    if (sectionId && !index.get(referenceId)?.sections?.some(section => section.id === sectionId)) fail();
    questionLinks.set(id, referenceId === null ? null : {referenceId, sectionId, matrixPosition});
  }

  const bankIndex = new Map(links.banks.map(bank => [bank.id, bank]));
  if (bankIndex.size !== links.banks.length) fail();
  for (const bank of bankIndex.values()) {
    const topic = topicIndex.get(bank.topicId);
    if (!topic) fail();
    const available = new Set(allTopicQuestions(topic).map(q => q.id));
    if (bank.kind === 'legacy-practice-and-quiz') {
      for (const id of [...bank.questionIds, ...bank.derivedReverseIds]) {
        if (!available.has(id)) fail();
        assign(id, bank.referenceId);
      }
    } else {
      const field = topic[bank.sourceField];
      if (!Array.isArray(field)) fail();
      const ids = new Set(field.map(q => q.id));
      for (const id of bank.questionIds || bank.groups.flatMap(group => group.questionIds)) {
        if (!ids.has(id) || !Object.hasOwn(links.lessonQuestionRefs, id)) fail();
        assign(id, links.lessonQuestionRefs[id]);
      }
    }
  }
  if (Object.keys(links.lessonQuestionRefs).some(id => !questionLinks.has(id))) fail();

  // Matrix availability is independent of the legacy course. Only resolve
  // links for an actually loaded bank and its declared cell/form positions.
  const matrix = matrices.find(item => item.definition.id === links.matrix.id);
  if (matrix) {
    for (const spec of links.matrix.banks) {
      const bank = matrix.byCell.get(spec.cellId);
      const cell = matrix.cells.get(spec.cellId);
      if (!bank || !cell || bank.id !== spec.id || cell.tenseId !== spec.tenseId ||
          cell.speechAct !== spec.speechAct) fail();
      const forms = new Set(spec.formIds);
      const cellForms = new Set(cell.rows.map(row => row.id));
      if (forms.size !== cellForms.size || [...forms].some(id => !cellForms.has(id))) fail();
      for (const q of bank.questions) {
        if (q.cellId !== spec.cellId || !forms.has(q.formId) ||
            q.tenseId !== spec.tenseId || q.speechAct !== spec.speechAct) fail();
        assign(q.id, spec.referenceId, spec.sectionId, {cellId: q.cellId, formId: q.formId});
      }
    }
    const focus = links.matrix.focusBank;
    const actual = new Set(matrix.focusQuestions.map(q => q.id));
    if (matrix.focusBank?.id !== focus.id || actual.size !== focus.questionIds.length) fail();
    for (const id of focus.questionIds) {
      if (!actual.has(id)) fail();
      assign(id, focus.referenceId);
    }
  }

  const session = links.session;
  const homework = links.homework;
  for (const entry of [session, homework]) {
    if (!topicIndex.has(entry.topicId) ||
        entry.referenceIds.some(id => index.get(id)?.scope !== 'lesson')) fail();
  }
  if (session.homeworkId !== homework.id || homework.sessionId !== session.id ||
      session.practiceBankIds.concat(session.quizBankIds).some(id => bankIndex.get(id)?.topicId !== session.topicId)) fail();

  function getCard(id) { return index.get(id) || null; }
  function cardsFor(ids = []) { return [...new Set(ids)].map(getCard).filter(Boolean); }

  return {
    cards: document.cards,
    getCard,
    cardsFor,
    getSource: id => sources.get(id) || null,
    getEntry(route, id) {
      const entry = route === 'sessions' ? session : route === 'homework' ? homework : null;
      return entry?.id === id ? entry : null;
    },
    forQuestion(question) {
      const id = typeof question === 'string' ? question : question?.id;
      const link = questionLinks.get(id);
      if (!link) return null;
      // A stale or inconsistent matrix object cannot resolve to a different
      // rule just because its ID or form happens to resemble a known one.
      if (link.matrixPosition && typeof question === 'object' &&
          (question.cellId !== link.matrixPosition.cellId || question.formId !== link.matrixPosition.formId)) return null;
      return {card: getCard(link.referenceId), sectionId: link.sectionId};
    }
  };
}
