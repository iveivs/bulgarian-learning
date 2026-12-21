import {dataTable, disclosureCard, element} from '../ui/components.js?v=0.1.20';

export function renderReferenceLinks(root, reference, ids, title = 'Правила в справочнике') {
  const cards = reference?.cardsFor(ids) || [];
  if (!cards.length) return;
  const section = element(root, 'div', '', 'stack');
  element(section, 'h3', title);
  const links = element(section, 'div', '', 'cluster');
  for (const card of cards) {
    const link = element(links, 'a', card.title, 'button button--secondary');
    link.href = '#reference/' + card.id;
  }
}

// Shared rendering: training uses the same rule, table, examples and sources.
// A linked section narrows only the section details, and in-place use has no navigation.
export function renderReferenceBody(root, card, reference, {sectionId = null, showRelatedLinks = true} = {}) {
  element(root, 'p', card.rule);
  if (card.table) dataTable(root, card.table.rows, {
    headers: card.table.headers,
    // Preserve the established two-column layout while giving wider tables
    // the existing horizontal scroll container.
    className: card.table.headers.length === 2 ? 'reference-table' : 'reference-table--wide'
  });
  for (const section of card.sections || []) {
    if (sectionId && section.id !== sectionId) continue;
    element(root, 'p', section.rule);
    for (const example of section.examples || []) element(root, 'p', example);
  }
  for (const example of card.examples || []) element(root, 'p', example);
  const sources = [...new Set(card.sources.map(source => reference.getSource(source.id)?.name).filter(Boolean))];
  if (sources.length) element(root, 'p', 'Источники: ' + sources.join('; '), 'muted');
  if (showRelatedLinks) renderReferenceLinks(root, reference, [...(card.relatedIds || []), ...(card.parentId ? [card.parentId] : [])], 'Связанные правила');
}

export function renderReference(root, {reference, referenceFailure}, selectedId) {
  if (!reference) {
    element(root, 'p', referenceFailure ? 'Не удалось загрузить справочные карточки. Занятия и тренировки остаются доступны.' : 'Справочные карточки пока не подключены.');
    return;
  }
  let selected = null;
  for (const [scope, title] of [['lesson', 'Темы уроков'], ['approved-pilot', 'Пилот глагольной матрицы']]) {
    const cards = reference.cards.filter(card => card.scope === scope);
    if (!cards.length) continue;
    element(root, 'h2', title);
    for (const card of cards) {
      const body = disclosureCard(root, card.title, 'reference-card');
      const panel = body.parentElement;
      panel.id = 'reference-' + card.id;
      if (card.id === selectedId) {
        panel.setAttribute('open', '');
        selected = panel;
      }
      renderReferenceBody(body, card, reference);
    }
  }
  if (selected) {
    selected.querySelector('summary')?.focus?.({preventScroll: true});
    selected.scrollIntoView?.({block: 'nearest'});
  }
}
