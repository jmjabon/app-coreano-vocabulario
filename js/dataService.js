const cache = new Map();

async function fetchJson(path) {
  if (cache.has(path)) {
    return cache.get(path);
  }
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${path} (${response.status})`);
  }
  const data = await response.json();
  cache.set(path, data);
  return data;
}

export const DataService = {
  async getManifest() {
    return fetchJson('./data/manifest.json');
  },

  async getHangulData() {
    return fetchJson('./data/hangul_data.json');
  },

  async getLevelData(levelConfig) {
    const [vocab, structure] = await Promise.all([
      fetchJson(levelConfig.vocabPath),
      fetchJson(levelConfig.structurePath)
    ]);
    return { vocab, structure };
  },

  clearCache() {
    cache.clear();
  }
};