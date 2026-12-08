const STORAGE_KEY = 'korean_pwa_state_v1';

const DEFAULT_STATE = {
  activeLevel: 't1',
  unlockedTopics: [], // IDs de temas desbloqueados explícitamente
  passedCheckpoints: [], // IDs de bloques con checkpoint aprobado
  srsItems: {}, // { [id]: { id, box, nextReview, levelId, module, prompt, answer, subtext, audio } }
  settings: {
    showRomaji: true
  }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {})
      }
    };
  } catch (err) {
    console.error('Error leyendo localStorage:', err);
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Error guardando en localStorage:', err);
  }
}

export const Storage = {
  getState() {
    return loadState();
  },

  getActiveLevel() {
    return loadState().activeLevel || 't1';
  },

  setActiveLevel(levelId) {
    const state = loadState();
    state.activeLevel = levelId;
    saveState(state);
  },

  getSettings() {
    return loadState().settings;
  },

  toggleRomaji() {
    const state = loadState();
    state.settings.showRomaji = !state.settings.showRomaji;
    saveState(state);
    return state.settings.showRomaji;
  },

  isTopicUnlocked(topicId, isFirstTopic = false) {
    if (isFirstTopic) return true;
    const state = loadState();
    return state.unlockedTopics.includes(topicId);
  },

  unlockTopic(topicId) {
    if (!topicId) return;
    const state = loadState();
    if (!state.unlockedTopics.includes(topicId)) {
      state.unlockedTopics.push(topicId);
      saveState(state);
    }
  },

  isCheckpointPassed(blockId) {
    return loadState().passedCheckpoints.includes(blockId);
  },

  markCheckpointPassed(blockId) {
    if (!blockId) return;
    const state = loadState();
    if (!state.passedCheckpoints.includes(blockId)) {
      state.passedCheckpoints.push(blockId);
      saveState(state);
    }
  },

  getSrsMap() {
    return loadState().srsItems || {};
  },

  saveSrsMap(srsItems) {
    const state = loadState();
    state.srsItems = srsItems;
    saveState(state);
  },

  exportBackup() {
    const state = loadState();
    const payload = {
      app: 'Hangul & TOPIK PWA',
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `coreano_progreso_${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  importBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = parsed.data ? parsed.data : parsed;
    if (!incoming || typeof incoming !== 'object' || !('srsItems' in incoming)) {
      throw new Error('El archivo JSON no tiene un formato de respaldo válido.');
    }
    const merged = {
      ...structuredClone(DEFAULT_STATE),
      ...incoming,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(incoming.settings || {})
      }
    };
    saveState(merged);
    return merged;
  },

  resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    return structuredClone(DEFAULT_STATE);
  }
};