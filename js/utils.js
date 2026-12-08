export function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getDistractors(pool, correctItem, keyFn, count = 3) {
  const correctVal = keyFn(correctItem);
  const seen = new Set([correctVal]);
  const candidates = shuffleArray(pool);
  const distractors = [];

  for (const item of candidates) {
    const val = keyFn(item);
    if (val && !seen.has(val)) {
      seen.add(val);
      distractors.push(item);
      if (distractors.length === count) break;
    }
  }
  return distractors;
}

export function normalizeText(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFKC')
    .trim()
    .toLowerCase();
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}