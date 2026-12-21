import {loadVerbMatrix} from './verb-matrices.js?v=0.1.22';

async function readJson(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) throw Error(response.status);
  return response.json();
}

export async function loadCourse() {
  const catalog = await readJson('./data/catalog.json');
  const [topics, matrixResults] = await Promise.all([
    Promise.all(catalog.topics.map(readJson)),
    Promise.allSettled((catalog.verbMatrices || []).map(path => loadVerbMatrix(path, readJson)))
  ]);
  const matrices = matrixResults.filter(result => result.status === 'fulfilled').map(result => result.value);
  const matrixFailures = matrixResults.filter(result => result.status === 'rejected');
  return {catalog, topics, matrices, matrixFailures};
}
