import {createReferenceCatalog} from './reference.js?v=0.1.23';
import {loadVerbMatrix} from './verb-matrices.js?v=0.1.22';

async function readJson(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) throw Error(response.status);
  return response.json();
}

export async function loadCourse() {
  const catalog = await readJson('./data/catalog.json');
  const [topics, matrixResults, referenceResult] = await Promise.all([
    Promise.all(catalog.topics.map(readJson)),
    Promise.allSettled((catalog.verbMatrices || []).map(path => loadVerbMatrix(path, readJson))),
    Promise.allSettled(catalog.reference ? [readJson(catalog.reference.cards), readJson(catalog.reference.links)] : [])
  ]);
  const matrices = matrixResults.filter(result => result.status === 'fulfilled').map(result => result.value);
  const matrixFailures = matrixResults.filter(result => result.status === 'rejected');
  let reference = null, referenceFailure = null;
  if (catalog.reference) {
    try {
      if (referenceResult.some(result => result.status === 'rejected')) throw Error('Не удалось загрузить справочник');
      reference = createReferenceCatalog(...referenceResult.map(result => result.value), {topics, matrices});
    } catch (error) {
      referenceFailure = error;
    }
  }
  return {catalog, topics, matrices, matrixFailures, reference, referenceFailure};
}
