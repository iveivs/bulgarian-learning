async function readJson(url) {
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) throw Error(response.status);
  return response.json();
}

export async function loadCourse() {
  const catalog = await readJson('./data/catalog.json');
  const topics = await Promise.all(catalog.topics.map(readJson));
  return {catalog, topics};
}
