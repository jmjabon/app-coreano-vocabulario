import { Storage } from './storage.js';

// Intervalos Leitner en días por caja (1 a 5)
const BOX_INTERVALS_DAYS = {
  1: 0,   // Repaso inmediato / hoy
  2: 2,   // 2 días
  3: 5,   // 5 días
  4: 12,  // 12 días
  5: 30   // 30 días (dominada)
};

function addDaysTimestamp(days) {
  return Date.now() + days * 24 * 60 * 60 * 1000;
}

export const SRS = {
  /**
   * Inyecta ítems nuevos en la Caja 1 tras aprobar un examen de tema.
   * Si el ítem ya existía en el SRS, conserva su caja actual.
   */
  injectItems(items, levelBadge) {
    const srsMap = Storage.getSrsMap();
    const now = Date.now();
    let added = 0;

    for (const item of items) {
      if (!srsMap[item.id]) {
        srsMap[item.id] = {
          id: item.id,
          box: 1,
          nextReview: now,
          levelBadge: levelBadge || 'TOPIK',
          prompt: item.prompt,       // Texto principal en Hangul
          answer: item.answer,       // Significado en español
          subtext: item.subtext || '', // Romanización / regla / forma cortés
          audio: item.audio || item.prompt
        };
        added++;
      }
    }

    Storage.saveSrsMap(srsMap);
    return added;
  },

  getAllItems() {
    return Object.values(Storage.getSrsMap());
  },

  getDueItems() {
    const now = Date.now();
    return this.getAllItems().filter((item) => (item.nextReview || 0) <= now);
  },

  getBoxCounts() {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const item of this.getAllItems()) {
      const box = Math.min(5, Math.max(1, item.box || 1));
      counts[box]++;
    }
    return counts;
  },

  getBox1Items() {
    return this.getAllItems().filter((item) => (item.box || 1) === 1);
  },

  processReview(itemId, isCorrect) {
    const srsMap = Storage.getSrsMap();
    const item = srsMap[itemId];
    if (!item) return null;

    if (isCorrect) {
      item.box = Math.min(5, (item.box || 1) + 1);
      item.nextReview = addDaysTimestamp(BOX_INTERVALS_DAYS[item.box]);
    } else {
      item.box = 1;
      item.nextReview = Date.now();
    }

    srsMap[itemId] = item;
    Storage.saveSrsMap(srsMap);
    return item;
  }
};