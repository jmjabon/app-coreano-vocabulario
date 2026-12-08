import { Storage } from './storage.js';
import { DataService } from './dataService.js';
import { speakKorean } from './audio.js';
import { SRS } from './srs.js';
import { shuffleArray, getDistractors, escapeHtml } from './utils.js';

const appView = document.getElementById('app-view');
const modalRoot = document.getElementById('modal-root');

const state = {
  manifest: null,
  hangul: null,
  levelConfig: null,
  levelData: null, // { vocab, structure }
  route: { name: 'dashboard', params: {} },
  session: null
};

const ACCENT_THEMES = {
  indigo: {
    bg: 'bg-indigo-600',
    hover: 'hover:bg-indigo-700',
    softBg: 'bg-indigo-50',
    text: 'text-indigo-600',
    border: 'border-indigo-200',
    badge: 'bg-indigo-100 text-indigo-700',
    ring: 'ring-indigo-500'
  },
  emerald: {
    bg: 'bg-emerald-600',
    hover: 'hover:bg-emerald-700',
    softBg: 'bg-emerald-50',
    text: 'text-emerald-600',
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-700',
    ring: 'ring-emerald-500'
  }
};

function getTheme() {
  const accent = state.levelConfig?.accent || 'indigo';
  return ACCENT_THEMES[accent] || ACCENT_THEMES.indigo;
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function navigate(name, params = {}) {
  state.route = { name, params };
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

async function init() {
  try {
    const [manifest, hangul] = await Promise.all([
      DataService.getManifest(),
      DataService.getHangulData()
    ]);
    state.manifest = manifest;
    state.hangul = hangul;

    const savedLevelId = Storage.getActiveLevel();
    const levelConfig =
      manifest.levels.find((l) => l.id === savedLevelId) || manifest.levels[0];

    await loadLevel(levelConfig.id, false);
    render();
  } catch (err) {
    appView.innerHTML = `
      <div class="apple-card p-6 mt-10 border border-rose-200 text-center">
        <p class="text-rose-600 font-bold text-lg mb-2">Error al iniciar la aplicación</p>
        <p class="text-sm text-slate-600 mb-4">${escapeHtml(err.message)}</p>
        <p class="text-xs text-slate-400">Verifica que estás ejecutando la app desde un servidor web o GitHub Pages y que todos los archivos JSON están en /data.</p>
      </div>
    `;
  }
}

async function loadLevel(levelId, shouldRender = true) {
  const levelConfig = state.manifest.levels.find((l) => l.id === levelId);
  if (!levelConfig) return;
  Storage.setActiveLevel(levelId);
  state.levelConfig = levelConfig;
  state.levelData = await DataService.getLevelData(levelConfig);
  if (shouldRender) render();
}

function computeLevelMastery() {
  if (!state.levelData) return 0;
  const srsMap = Storage.getSrsMap();
  const allIds = [];

  state.levelData.vocab.blocks.forEach((b) =>
    b.topics.forEach((t) => t.words.forEach((w) => allIds.push(w.id)))
  );
  state.levelData.structure.blocks.forEach((b) =>
    b.topics.forEach((t) => t.items.forEach((i) => allIds.push(i.id)))
  );

  if (!allIds.length) return 0;
  let score = 0;
  for (const id of allIds) {
    const entry = srsMap[id];
    if (entry) {
      // Caja 1 = 20%, Caja 5 = 100%
      score += Math.min(5, entry.box || 1) / 5;
    }
  }
  return Math.round((score / allIds.length) * 100);
}

// ==========================================
// RENDERIZADOR PRINCIPAL
// ==========================================
function render() {
  const { name, params } = state.route;

  switch (name) {
    case 'dashboard':
      renderDashboard();
      break;
    case 'srs-stats':
      renderSrsStats();
      break;
    case 'srs-session':
      renderSrsSession();
      break;
    case 'srs-box1-train':
      renderBox1Flashcards();
      break;
    case 'hangul-hub':
      renderHangulHub();
      break;
    case 'hangul-table':
      renderHangulTable();
      break;
    case 'hangul-exercise':
      renderHangulExercise();
      break;
    case 'vocab-hub':
      renderVocabHub();
      break;
    case 'vocab-topic':
      renderVocabTopic(params.blockId, params.topicId);
      break;
    case 'vocab-exercise':
      renderVocabExercise();
      break;
    case 'vocab-checkpoint':
      renderVocabCheckpoint();
      break;
    case 'struct-hub':
      renderStructHub();
      break;
    case 'struct-topic':
      renderStructTopic(params.blockId, params.topicId);
      break;
    case 'struct-exercise':
      renderStructExercise();
      break;
    default:
      renderDashboard();
  }

  refreshIcons();
}

// ==========================================
// 1. DASHBOARD Y AJUSTES
// ==========================================
function renderDashboard() {
  const theme = getTheme();
  const mastery = computeLevelMastery();
  const dueItems = SRS.getDueItems();
  const totalSrs = SRS.getAllItems().length;
  const showRomaji = Storage.getSettings().showRomaji;

  const vocabBlocks = state.levelData.vocab.blocks;
  const totalWordsLoaded = vocabBlocks.reduce(
    (acc, b) => acc + b.topics.reduce((a, t) => a + t.words.length, 0),
    0
  );

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      <!-- Cabecera -->
      <header class="flex items-center justify-between pt-1">
        <div>
          <span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${theme.badge} mb-1">
            ${escapeHtml(state.levelConfig.badge)}
          </span>
          <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            ${escapeHtml(state.manifest.appTitle)}
          </h1>
        </div>

        <div class="flex items-center gap-2">
          <button id="btn-toggle-romaji" title="Mostrar/Ocultar romanización"
            class="apple-btn px-3 py-2 rounded-xl bg-white apple-shadow text-xs font-semibold flex items-center gap-1.5 ${showRomaji ? theme.text : 'text-slate-400'}">
            <i data-lucide="${showRomaji ? 'eye' : 'eye-off'}" class="w-4 h-4"></i>
            <span>Romaji</span>
          </button>
          <button id="btn-open-settings" aria-label="Ajustes"
            class="apple-btn p-2.5 rounded-xl bg-white apple-shadow text-slate-700 hover:text-slate-900">
            <i data-lucide="settings" class="w-5 h-5"></i>
          </button>
        </div>
      </header>

      <!-- Segmented Control Nivel (iOS Style) -->
      <div class="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-${state.manifest.levels.length} gap-1">
        ${state.manifest.levels
          .map((lvl) => {
            const active = lvl.id === state.levelConfig.id;
            return `
              <button data-level-id="${lvl.id}"
                class="level-switch-btn py-2 px-3 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }">
                ${escapeHtml(lvl.label)}
              </button>
            `;
          })
          .join('')}
      </div>

      <!-- Barra de Dominio del Nivel -->
      <div class="apple-card p-4 flex items-center justify-between gap-4">
        <div class="flex-1">
          <div class="flex justify-between items-baseline mb-1.5">
            <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Dominio del nivel</span>
            <span class="text-sm font-bold ${theme.text}">${mastery}%</span>
          </div>
          <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full ${theme.bg} rounded-full transition-all duration-500" style="width: ${mastery}%"></div>
          </div>
          <p class="text-xs text-slate-500 mt-1.5">${escapeHtml(state.levelConfig.subtitle)}</p>
        </div>
      </div>

      <!-- Tarjeta SRS Global (Leitner 5 Cajas) -->
      <div class="apple-card p-5 border border-slate-100">
        <div class="flex items-start justify-between gap-3 mb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full ${dueItems.length > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}"></span>
              <h2 class="text-base font-bold text-slate-900">Repaso Espaciado (SRS Global)</h2>
            </div>
            <p class="text-xs text-slate-500 mt-0.5">
              ${totalSrs} tarjetas activas entre todos los niveles
            </p>
          </div>
          <button id="btn-srs-stats"
            class="apple-btn px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="bar-chart-2" class="w-4 h-4"></i>
            <span>Estadísticas</span>
          </button>
        </div>

        <button id="btn-start-srs" ${dueItems.length === 0 ? 'disabled' : ''}
          class="apple-btn w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition ${
            dueItems.length > 0
              ? `${theme.bg} ${theme.hover} text-white shadow-sm`
              : 'bg-emerald-50 text-emerald-700 cursor-default'
          }">
          <i data-lucide="${dueItems.length > 0 ? 'zap' : 'check-circle-2'}" class="w-5 h-5"></i>
          <span>${dueItems.length > 0 ? `Repasar ahora (${dueItems.length})` : '¡Todo al día por hoy!'}</span>
        </button>
      </div>

      <!-- MÓDULO A: PASO 0 HANGUL -->
      <div id="card-hangul" class="apple-card p-5 cursor-pointer hover:shadow-md border border-slate-100 flex items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl font-extrabold shrink-0">
            한글
          </div>
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-amber-600">Paso 0 · Transversal</span>
            <h3 class="text-lg font-bold text-slate-900">Sistema de Escritura Hangul</h3>
            <p class="text-xs text-slate-500">Tabla interactiva, oído y forja silábica (40 Jamos)</p>
          </div>
        </div>
        <i data-lucide="chevron-right" class="w-5 h-5 text-slate-400 shrink-0"></i>
      </div>

      <!-- MÓDULO B: VOCABULARIO -->
      <div id="card-vocab" class="apple-card p-5 cursor-pointer hover:shadow-md border border-slate-100 flex items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl ${theme.softBg} ${theme.text} flex items-center justify-center shrink-0">
            <i data-lucide="book-open" class="w-7 h-7"></i>
          </div>
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider ${theme.text}">Módulo Principal</span>
            <h3 class="text-lg font-bold text-slate-900">Vocabulario ${escapeHtml(state.levelConfig.label)}</h3>
            <p class="text-xs text-slate-500">${totalWordsLoaded} palabras cargadas (Meta: ${state.levelData.vocab.targetTotal})</p>
          </div>
        </div>
        <i data-lucide="chevron-right" class="w-5 h-5 text-slate-400 shrink-0"></i>
      </div>

      <!-- MÓDULO C: BATCHIM / RAÍCES -->
      <div id="card-struct" class="apple-card p-5 cursor-pointer hover:shadow-md border border-slate-100 flex items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <i data-lucide="layers" class="w-7 h-7"></i>
          </div>
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600">Estructura y Lectura</span>
            <h3 class="text-lg font-bold text-slate-900">${escapeHtml(state.levelConfig.structureLabel)}</h3>
            <p class="text-xs text-slate-500">Exposición, despiece, forja y reglas en contexto</p>
          </div>
        </div>
        <i data-lucide="chevron-right" class="w-5 h-5 text-slate-400 shrink-0"></i>
      </div>
    </div>
  `;

  document.querySelectorAll('.level-switch-btn').forEach((btn) => {
    btn.addEventListener('click', () => loadLevel(btn.dataset.levelId));
  });

  document.getElementById('btn-toggle-romaji').addEventListener('click', () => {
    Storage.toggleRomaji();
    renderDashboard();
  });

  document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
  document.getElementById('btn-srs-stats').addEventListener('click', () => navigate('srs-stats'));

  const startSrsBtn = document.getElementById('btn-start-srs');
  if (dueItems.length > 0) {
    startSrsBtn.addEventListener('click', () => {
      state.session = {
        items: shuffleArray(dueItems),
        index: 0,
        correct: 0,
        wrong: 0
      };
      navigate('srs-session');
    });
  }

  document.getElementById('card-hangul').addEventListener('click', () => navigate('hangul-hub'));
  document.getElementById('card-vocab').addEventListener('click', () => navigate('vocab-hub'));
  document.getElementById('card-struct').addEventListener('click', () => navigate('struct-hub'));
}

function openSettingsModal() {
  modalRoot.innerHTML = `
    <div id="settings-backdrop" class="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 pb-8 space-y-4 shadow-2xl">
        <div class="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden mb-2"></div>
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-bold text-slate-900">Ajustes y Copia de Seguridad</h3>
          <button id="close-settings" class="p-2 rounded-full bg-slate-100 text-slate-500">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <p class="text-xs text-slate-500">
          Tu progreso se guarda localmente en este iPad/iPhone. Exporta un respaldo periódicamente para mantenerlo a salvo.
        </p>

        <div class="space-y-2.5 pt-1">
          <button id="btn-export-json" class="apple-btn w-full py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm flex items-center justify-between">
            <span class="flex items-center gap-2.5">
              <i data-lucide="download" class="w-4 h-4 text-indigo-600"></i>
              Exportar progreso (.json)
            </span>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </button>

          <label class="apple-btn w-full py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm flex items-center justify-between cursor-pointer">
            <span class="flex items-center gap-2.5">
              <i data-lucide="upload" class="w-4 h-4 text-emerald-600"></i>
              Restaurar desde archivo (.json)
            </span>
            <input id="input-import-json" type="file" accept=".json,application/json" class="hidden" />
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </label>

          <button id="btn-reset-all" class="apple-btn w-full py-3.5 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold text-sm flex items-center justify-between mt-4">
            <span class="flex items-center gap-2.5">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
              Borrar todo el progreso
            </span>
          </button>
        </div>
      </div>
    </div>
  `;
  refreshIcons();

  const close = () => {
    modalRoot.innerHTML = '';
  };

  document.getElementById('close-settings').addEventListener('click', close);
  document.getElementById('settings-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'settings-backdrop') close();
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    Storage.exportBackup();
  });

  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        Storage.importBackup(reader.result);
        close();
        alert('Progreso restaurado correctamente.');
        loadLevel(Storage.getActiveLevel());
      } catch (err) {
        alert('Error al importar: ' + err.message);
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-reset-all').addEventListener('click', () => {
    if (confirm('¿Seguro que deseas borrar todo tu progreso, candados y cajas SRS? Esta acción no se puede deshacer.')) {
      Storage.resetAll();
      close();
      loadLevel(state.manifest.defaultLevel);
    }
  });
}

// ==========================================
// 2. SISTEMA SRS GLOBAL (ESTADÍSTICAS Y SESIÓN)
// ==========================================
function renderSrsStats() {
  const counts = SRS.getBoxCounts();
  const box1Items = SRS.getBox1Items();
  const total = SRS.getAllItems().length;

  const boxLabels = [
    { box: 1, title: 'Caja 1 · Crítica (Hoy)', color: 'bg-rose-500' },
    { box: 2, title: 'Caja 2 · Cada 2 días', color: 'bg-amber-500' },
    { box: 3, title: 'Caja 3 · Cada 5 días', color: 'bg-yellow-500' },
    { box: 4, title: 'Caja 4 · Cada 12 días', color: 'bg-sky-500' },
    { box: 5, title: 'Caja 5 · Dominadas (30d)', color: 'bg-emerald-500' }
  ];

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar('Estadísticas SRS Global', () => navigate('dashboard'))}

      <div class="apple-card p-5 space-y-3">
        <div class="flex justify-between items-center">
          <h2 class="font-bold text-slate-900">Distribución Leitner</h2>
          <span class="text-xs font-semibold text-slate-500">${total} ítems totales</span>
        </div>

        <div class="space-y-3 pt-1">
          ${boxLabels
            .map((b) => {
              const count = counts[b.box] || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return `
                <div>
                  <div class="flex justify-between text-xs font-medium mb-1">
                    <span class="text-slate-700">${b.title}</span>
                    <span class="font-bold text-slate-900">${count}</span>
                  </div>
                  <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full ${b.color} rounded-full" style="width: ${pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="apple-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="font-bold text-slate-900">Atascadas en Caja 1 (${box1Items.length})</h3>
            <p class="text-xs text-slate-500">Elementos que necesitan refuerzo inmediato</p>
          </div>
          ${
            box1Items.length > 0
              ? `<button id="btn-train-box1" class="apple-btn px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5">
                  <i data-lucide="flame" class="w-4 h-4"></i>
                  Entrenar Fallos
                </button>`
              : ''
          }
        </div>

        ${
          box1Items.length === 0
            ? `<p class="text-sm text-slate-400 text-center py-4">No tienes elementos pendientes en la Caja 1.</p>`
            : `<div class="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                ${box1Items
                  .map(
                    (item) => `
                    <div class="py-2.5 flex items-center justify-between">
                      <div>
                        <span class="text-lg font-bold text-slate-900 mr-2">${escapeHtml(item.prompt)}</span>
                        <span class="text-sm text-slate-600">${escapeHtml(item.answer)}</span>
                      </div>
                      <button data-audio="${escapeHtml(item.audio)}" class="play-audio-btn p-2 rounded-lg bg-slate-100 text-slate-600">
                        <i data-lucide="volume-2" class="w-4 h-4"></i>
                      </button>
                    </div>
                  `
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;

  document.querySelectorAll('.play-audio-btn').forEach((btn) => {
    btn.addEventListener('click', () => speakKorean(btn.dataset.audio));
  });

  const trainBtn = document.getElementById('btn-train-box1');
  if (trainBtn) {
    trainBtn.addEventListener('click', () => {
      state.session = {
        items: shuffleArray(box1Items),
        index: 0,
        flipped: false
      };
      navigate('srs-box1-train');
    });
  }
}

function renderBox1Flashcards() {
  const s = state.session;
  if (!s || s.index >= s.items.length) {
    appView.innerHTML = renderSessionComplete(
      '¡Repaso de Caja 1 completado!',
      'Has repasado todas tus tarjetas atascadas.',
      () => navigate('srs-stats')
    );
    return;
  }

  const item = s.items[s.index];
  const showRomaji = Storage.getSettings().showRomaji;

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(`Entrenar Fallos (${s.index + 1}/${s.items.length})`, () => navigate('srs-stats'))}

      <div id="flip-card" class="apple-card p-8 min-h-[280px] flex flex-col items-center justify-center text-center cursor-pointer select-none border border-slate-100">
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 mb-4">
          ${escapeHtml(item.levelBadge)}
        </span>
        <div class="text-5xl sm:text-6xl font-extrabold text-slate-900 mb-4">
          ${escapeHtml(item.prompt)}
        </div>

        ${
          s.flipped
            ? `<div class="animate-fade-in space-y-2 pt-3 border-t border-slate-100 w-full">
                ${showRomaji && item.subtext ? `<p class="text-sm font-medium text-indigo-600">${escapeHtml(item.subtext)}</p>` : ''}
                <p class="text-xl font-bold text-slate-800">${escapeHtml(item.answer)}</p>
              </div>`
            : `<p class="text-xs text-slate-400 mt-4">Toca la tarjeta para ver el significado</p>`
        }
      </div>

      <div class="flex gap-3">
        <button id="btn-card-audio" class="apple-btn flex-1 py-3.5 rounded-2xl bg-white apple-shadow font-semibold text-slate-700 flex items-center justify-center gap-2">
          <i data-lucide="volume-2" class="w-5 h-5 text-indigo-600"></i>
          Escuchar
        </button>
        <button id="btn-card-next" class="apple-btn flex-1 py-3.5 rounded-2xl bg-slate-900 text-white font-semibold flex items-center justify-center gap-2">
          Siguiente
          <i data-lucide="arrow-right" class="w-5 h-5"></i>
        </button>
      </div>
    </div>
  `;

  speakKorean(item.audio);

  document.getElementById('flip-card').addEventListener('click', () => {
    s.flipped = !s.flipped;
    renderBox1Flashcards();
  });
  document.getElementById('btn-card-audio').addEventListener('click', () => speakKorean(item.audio));
  document.getElementById('btn-card-next').addEventListener('click', () => {
    s.index++;
    s.flipped = false;
    renderBox1Flashcards();
  });
}

function renderSrsSession() {
  const s = state.session;
  if (!s || s.index >= s.items.length) {
    appView.innerHTML = renderSessionComplete(
      '¡Sesión SRS Terminada!',
      `Aciertos: ${s.correct} · Fallos (vuelven a Caja 1): ${s.wrong}`,
      () => navigate('dashboard')
    );
    return;
  }

  const current = s.items[s.index];
  const allSrs = SRS.getAllItems();
  const fallbackPool = state.levelData.vocab.blocks.flatMap((b) =>
    b.topics.flatMap((t) => t.words.map((w) => ({ answer: w.spanish })))
  );
  const pool = allSrs.length >= 4 ? allSrs : [...allSrs, ...fallbackPool];

  const distractors = getDistractors(pool, current, (x) => x.answer, 3);
  const options = shuffleArray([current, ...distractors]);

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(`Repaso SRS (${s.index + 1}/${s.items.length})`, () => navigate('dashboard'))}

      <div class="apple-card p-6 text-center space-y-3">
        <div class="flex items-center justify-between">
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
            ${escapeHtml(current.levelBadge)} · Caja ${current.box}
          </span>
          <button id="srs-audio-btn" class="p-2 rounded-xl bg-slate-100 text-slate-700">
            <i data-lucide="volume-2" class="w-5 h-5"></i>
          </button>
        </div>

        <div class="text-4xl sm:text-5xl font-extrabold text-slate-900 py-4">
          ${escapeHtml(current.prompt)}
        </div>
      </div>

      <div class="grid grid-cols-1 gap-2.5">
        ${options
          .map(
            (opt) => `
            <button data-ans="${escapeHtml(opt.answer)}"
              class="srs-opt-btn apple-btn apple-card p-4 text-left font-semibold text-slate-800 border-2 border-transparent hover:border-slate-200 transition">
              ${escapeHtml(opt.answer)}
            </button>
          `
          )
          .join('')}
      </div>
    </div>
  `;

  speakKorean(current.audio);
  document.getElementById('srs-audio-btn').addEventListener('click', () => speakKorean(current.audio));

  let answered = false;
  document.querySelectorAll('.srs-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      const isCorrect = btn.dataset.ans === current.answer;
      SRS.processReview(current.id, isCorrect);

      if (isCorrect) {
        s.correct++;
        btn.classList.add('!border-emerald-500', '!bg-emerald-50', '!text-emerald-800');
      } else {
        s.wrong++;
        btn.classList.add('!border-rose-500', '!bg-rose-50', '!text-rose-800');
        document.querySelectorAll('.srs-opt-btn').forEach((b) => {
          if (b.dataset.ans === current.answer) {
            b.classList.add('!border-emerald-500', '!bg-emerald-50');
          }
        });
      }

      setTimeout(() => {
        s.index++;
        renderSrsSession();
      }, 950);
    });
  });
}

// ==========================================
// 3. MÓDULO A — PASO 0: HANGUL
// ==========================================
function renderHangulHub() {
  const categories = state.hangul.categories;

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar('Sistema de Escritura Hangul', () => navigate('dashboard'))}

      <!-- Acceso a Tabla Interactiva -->
      <div id="btn-hangul-table" class="apple-card p-5 cursor-pointer border border-amber-200 bg-gradient-to-r from-amber-50/80 to-white flex items-center justify-between">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-bold text-xl">
            표
          </div>
          <div>
            <h2 class="font-bold text-slate-900">Tabla Interactiva (Modo Guía)</h2>
            <p class="text-xs text-slate-600">Toca cada letra para escuchar su pronunciación real</p>
          </div>
        </div>
        <i data-lucide="chevron-right" class="w-5 h-5 text-amber-600"></i>
      </div>

      <!-- Configuración de Práctica -->
      <div class="apple-card p-5 space-y-4">
        <h3 class="font-bold text-slate-900">Configurar Entrenamiento</h3>

        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-1.5">Categoría a practicar</label>
          <select id="hangul-cat-select" class="w-full p-3 rounded-xl bg-slate-100 text-sm font-semibold text-slate-800 outline-none">
            <option value="all">Todo el alfabeto (40 Jamos)</option>
            ${categories.map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-1.5">Extensión de la sesión</label>
          <div class="grid grid-cols-3 gap-2" id="hangul-len-group">
            <button data-len="10" class="hlen-btn py-2.5 rounded-xl text-xs font-bold bg-amber-500 text-white">10 turnos</button>
            <button data-len="20" class="hlen-btn py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700">20 turnos</button>
            <button data-len="all" class="hlen-btn py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700">Todo</button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button data-mode="flashcards" class="hmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 text-left">
            <div class="font-bold text-slate-900 text-sm mb-0.5">1. Flashcards</div>
            <p class="text-xs text-slate-500">Tarjeta táctil con pronunciación y truco</p>
          </button>

          <button data-mode="visual" class="hmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 text-left">
            <div class="font-bold text-slate-900 text-sm mb-0.5">2. Quiz Visual</div>
            <p class="text-xs text-slate-500">Letra gigante → elegir romanización</p>
          </button>

          <button data-mode="listening" class="hmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 text-left">
            <div class="font-bold text-slate-900 text-sm mb-0.5">3. Dictado (Oído)</div>
            <p class="text-xs text-slate-500">Escucha el audio → elige el carácter</p>
          </button>

          <button data-mode="forge" class="hmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 text-left">
            <div class="font-bold text-slate-900 text-sm mb-0.5">4. Forja Inicial (Emojis)</div>
            <p class="text-xs text-slate-500">Construye palabras reales con sílabas</p>
          </button>
        </div>
      </div>
    </div>
  `;

  let selectedLen = '10';
  document.querySelectorAll('.hlen-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedLen = btn.dataset.len;
      document.querySelectorAll('.hlen-btn').forEach((b) => {
        b.className = 'hlen-btn py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700';
      });
      btn.className = 'hlen-btn py-2.5 rounded-xl text-xs font-bold bg-amber-500 text-white';
    });
  });

  document.getElementById('btn-hangul-table').addEventListener('click', () => {
    state.session = { activeTab: categories[0].id };
    navigate('hangul-table');
  });

  document.querySelectorAll('.hmode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      const cat = document.getElementById('hangul-cat-select').value;

      if (mode === 'forge') {
        let pool = shuffleArray(state.hangul.forgeWords);
        if (selectedLen !== 'all') pool = pool.slice(0, Number(selectedLen));
        state.session = { mode, items: pool, index: 0, built: [], score: 0 };
      } else {
        let pool =
          cat === 'all'
            ? state.hangul.jamo
            : state.hangul.jamo.filter((j) => j.category === cat);
        pool = shuffleArray(pool);
        if (selectedLen !== 'all') pool = pool.slice(0, Number(selectedLen));
        state.session = { mode, items: pool, index: 0, flipped: false, score: 0 };
      }
      navigate('hangul-exercise');
    });
  });
}

function renderHangulTable() {
  const categories = state.hangul.categories;
  const activeTab = state.session?.activeTab || categories[0].id;
  const items = state.hangul.jamo.filter((j) => j.category === activeTab);

  appView.innerHTML = `
    <div class="animate-fade-in space-y-4">
      ${renderTopBar('Tabla Interactiva Hangul', () => navigate('hangul-hub'))}

      <div class="flex gap-2 overflow-x-auto pb-1">
        ${categories
          .map(
            (c) => `
            <button data-tab="${c.id}"
              class="htab-btn px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                c.id === activeTab
                  ? 'bg-amber-500 text-white'
                  : 'bg-white text-slate-600 apple-shadow'
              }">
              ${escapeHtml(c.label)}
            </button>
          `
          )
          .join('')}
      </div>

      <div id="jamo-hint-banner" class="apple-card p-3.5 bg-amber-50/70 border border-amber-200 text-xs text-amber-900 min-h-[48px] flex items-center">
        Toca cualquier ficha para escuchar su sonido y ver su truco de pronunciación.
      </div>

      <div class="grid grid-cols-3 sm:grid-cols-5 gap-3">
        ${items
          .map(
            (j) => `
            <button data-id="${j.id}"
              class="jamo-cell apple-btn apple-card p-4 flex flex-col items-center justify-center border-2 border-transparent active:border-amber-500 active:bg-amber-50 transition">
              <span class="text-4xl font-extrabold text-slate-900 mb-1">${escapeHtml(j.char)}</span>
              <span class="text-xs font-bold text-amber-600">${escapeHtml(j.romaji)}</span>
            </button>
          `
          )
          .join('')}
      </div>
    </div>
  `;

  document.querySelectorAll('.htab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.session.activeTab = btn.dataset.tab;
      renderHangulTable();
    });
  });

  document.querySelectorAll('.jamo-cell').forEach((cell) => {
    cell.addEventListener('click', () => {
      const item = items.find((x) => x.id === cell.dataset.id);
      if (!item) return;
      speakKorean(item.tts);
      const banner = document.getElementById('jamo-hint-banner');
      banner.innerHTML = `<strong>${escapeHtml(item.char)} · ${escapeHtml(item.name)}:</strong>&nbsp;${escapeHtml(item.hint)}`;
    });
  });
}

function renderHangulExercise() {
  const s = state.session;
  if (!s || s.index >= s.items.length) {
    appView.innerHTML = renderSessionComplete(
      '¡Entrenamiento Hangul Completado!',
      `Has completado ${s.items.length} turnos de práctica.`,
      () => navigate('hangul-hub')
    );
    return;
  }

  const current = s.items[s.index];

  // MODO 1: FLASHCARDS
  if (s.mode === 'flashcards') {
    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`Flashcards (${s.index + 1}/${s.items.length})`, () => navigate('hangul-hub'))}

        <div id="h-flashcard" class="apple-card p-8 min-h-[290px] flex flex-col items-center justify-center text-center cursor-pointer">
          <div class="text-7xl font-extrabold text-slate-900 mb-4">${escapeHtml(current.char)}</div>
          ${
            s.flipped
              ? `<div class="animate-fade-in space-y-2 pt-3 border-t border-slate-100 w-full">
                  <div class="text-2xl font-bold text-amber-600">${escapeHtml(current.romaji)}</div>
                  <div class="text-xs font-semibold text-slate-500">${escapeHtml(current.name)}</div>
                  <p class="text-xs text-slate-600 max-w-sm mx-auto pt-1">${escapeHtml(current.hint)}</p>
                </div>`
              : `<p class="text-xs text-slate-400">Toca para voltear</p>`
          }
        </div>

        <div class="flex gap-3">
          <button id="hf-audio" class="apple-btn flex-1 py-3.5 rounded-2xl bg-white apple-shadow font-semibold text-slate-700 flex items-center justify-center gap-2">
            <i data-lucide="volume-2" class="w-5 h-5 text-amber-600"></i>
            Audio
          </button>
          <button id="hf-next" class="apple-btn flex-1 py-3.5 rounded-2xl bg-amber-500 text-white font-bold">
            Siguiente
          </button>
        </div>
      </div>
    `;
    speakKorean(current.tts);
    document.getElementById('h-flashcard').addEventListener('click', () => {
      s.flipped = !s.flipped;
      renderHangulExercise();
    });
    document.getElementById('hf-audio').addEventListener('click', () => speakKorean(current.tts));
    document.getElementById('hf-next').addEventListener('click', () => {
      s.index++;
      s.flipped = false;
      renderHangulExercise();
    });
    return;
  }

  // MODO 2 & 3: QUIZ VISUAL / DICTADO
  if (s.mode === 'visual' || s.mode === 'listening') {
    const distractors = getDistractors(state.hangul.jamo, current, (x) => x.romaji, 3);
    const options = shuffleArray([current, ...distractors]);

    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(
          `${s.mode === 'visual' ? 'Quiz Visual' : 'Dictado'} (${s.index + 1}/${s.items.length})`,
          () => navigate('hangul-hub')
        )}

        <div class="apple-card p-8 text-center">
          ${
            s.mode === 'visual'
              ? `<div class="text-7xl font-extrabold text-slate-900">${escapeHtml(current.char)}</div>`
              : `<button id="hl-play" class="apple-btn mx-auto w-24 h-24 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                  <i data-lucide="volume-2" class="w-12 h-12"></i>
                </button>
                <p class="text-xs text-slate-400 mt-3">Toca para repetir el sonido</p>`
          }
        </div>

        <div class="grid grid-cols-2 gap-3">
          ${options
            .map(
              (opt) => `
              <button data-id="${opt.id}"
                class="hq-opt apple-btn apple-card p-5 text-center font-extrabold text-2xl text-slate-800 border-2 border-transparent">
                ${escapeHtml(s.mode === 'visual' ? opt.romaji : opt.char)}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    if (s.mode === 'listening') {
      speakKorean(current.tts);
      document.getElementById('hl-play').addEventListener('click', () => speakKorean(current.tts));
    }

    let locked = false;
    document.querySelectorAll('.hq-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.id === current.id;
        speakKorean(current.tts);
        if (ok) {
          btn.classList.add('!border-emerald-500', '!bg-emerald-50');
        } else {
          btn.classList.add('!border-rose-500', '!bg-rose-50');
          document.querySelector(`.hq-opt[data-id="${current.id}"]`)?.classList.add('!border-emerald-500');
        }
        setTimeout(() => {
          s.index++;
          renderHangulExercise();
        }, 850);
      });
    });
    return;
  }

  // MODO 4: FORJA INICIAL CON EMOJIS
  if (s.mode === 'forge') {
    if (!s.poolPieces) {
      s.poolPieces = shuffleArray([...current.pieces, ...current.distractors]).map((txt, idx) => ({
        uid: idx,
        txt,
        used: false
      }));
      s.built = [];
    }

    const targetLen = current.pieces.length;

    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`Forja Inicial (${s.index + 1}/${s.items.length})`, () => navigate('hangul-hub'))}

        <div class="apple-card p-6 text-center space-y-3">
          <div class="text-6xl">${current.emoji}</div>
          <div class="flex items-center justify-center gap-2">
            <h3 class="text-xl font-bold text-slate-900">${escapeHtml(current.spanish)}</h3>
            <button id="forge-hint-audio" class="p-2 rounded-full bg-amber-100 text-amber-700" title="Audio de pista">
              <i data-lucide="volume-2" class="w-4 h-4"></i>
            </button>
          </div>

          <!-- Huecos punteados -->
          <div class="flex justify-center gap-2.5 pt-3">
            ${Array.from({ length: targetLen })
              .map((_, i) => {
                const piece = s.built[i];
                return `
                  <button data-slot="${i}"
                    class="slot-btn w-16 h-16 rounded-2xl border-2 ${
                      piece
                        ? 'border-amber-500 bg-amber-50 text-slate-900 font-extrabold text-2xl'
                        : 'border-dashed border-slate-300 bg-slate-50 text-slate-300'
                    } flex items-center justify-center">
                    ${piece ? escapeHtml(piece.txt) : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <!-- Piezas desordenadas -->
        <div class="flex flex-wrap justify-center gap-2.5">
          ${s.poolPieces
            .map(
              (p) => `
              <button data-uid="${p.uid}" ${p.used ? 'disabled' : ''}
                class="piece-btn apple-btn w-16 h-16 rounded-2xl font-extrabold text-2xl transition ${
                  p.used
                    ? 'bg-slate-100 text-slate-300 cursor-default'
                    : 'bg-white apple-shadow text-slate-900 hover:bg-amber-50'
                }">
                ${escapeHtml(p.txt)}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    document.getElementById('forge-hint-audio').addEventListener('click', () => speakKorean(current.word));

    document.querySelectorAll('.slot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        const removed = s.built[idx];
        if (!removed) return;
        removed.used = false;
        s.built.splice(idx, 1);
        renderHangulExercise();
      });
    });

    document.querySelectorAll('.piece-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (s.built.length >= targetLen) return;
        const uid = Number(btn.dataset.uid);
        const piece = s.poolPieces.find((p) => p.uid === uid);
        if (!piece || piece.used) return;
        piece.used = true;
        s.built.push(piece);

        if (s.built.length === targetLen) {
          const formed = s.built.map((x) => x.txt).join('');
          if (formed === current.word) {
            speakKorean(current.word);
            setTimeout(() => {
              s.index++;
              s.poolPieces = null;
              s.built = [];
              renderHangulExercise();
            }, 850);
          } else {
            // Resetear piezas si falla
            setTimeout(() => {
              s.poolPieces.forEach((p) => (p.used = false));
              s.built = [];
              renderHangulExercise();
            }, 500);
          }
        } else {
          renderHangulExercise();
        }
      });
    });
  }
}

// ==========================================
// 4. MÓDULO B — VOCABULARIO (CANDADOS Y CHECKPOINT)
// ==========================================
function renderVocabHub() {
  const theme = getTheme();
  const blocks = state.levelData.vocab.blocks;

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(`Vocabulario ${state.levelConfig.label}`, () => navigate('dashboard'))}

      ${blocks
        .map((block, bIdx) => {
          const cpPassed = Storage.isCheckpointPassed(block.id);
          return `
            <div class="apple-card p-5 space-y-3">
              <div>
                <h2 class="font-bold text-slate-900 text-lg">${escapeHtml(block.title)}</h2>
                <p class="text-xs text-slate-500">${escapeHtml(block.subtitle)}</p>
              </div>

              <div class="space-y-2 pt-1">
                ${block.topics
                  .map((topic, tIdx) => {
                    const isFirst = bIdx === 0 && tIdx === 0;
                    const unlocked = Storage.isTopicUnlocked(topic.id, isFirst);
                    return `
                      <button data-block="${block.id}" data-topic="${topic.id}" ${!unlocked ? 'disabled' : ''}
                        class="vtopic-btn w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition ${
                          unlocked
                            ? 'bg-slate-50 hover:bg-slate-100 text-slate-900'
                            : 'bg-slate-50/50 text-slate-400 cursor-not-allowed'
                        }">
                        <div class="flex items-center gap-3">
                          <div class="w-8 h-8 rounded-xl flex items-center justify-center ${
                            unlocked ? `${theme.softBg} ${theme.text}` : 'bg-slate-200/70 text-slate-400'
                          }">
                            <i data-lucide="${unlocked ? 'unlock' : 'lock'}" class="w-4 h-4"></i>
                          </div>
                          <div>
                            <div class="font-semibold text-sm">${escapeHtml(topic.title)}</div>
                            <div class="text-[11px] text-slate-400">${topic.words.length} palabras</div>
                          </div>
                        </div>
                        ${unlocked ? `<i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>` : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              <!-- Checkpoint de Bloque -->
              <button data-block="${block.id}"
                class="vcp-btn apple-btn w-full mt-2 py-3 px-4 rounded-xl border-2 ${
                  cpPassed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : `${theme.border} ${theme.softBg} ${theme.text}`
                } font-bold text-xs flex items-center justify-between">
                <span class="flex items-center gap-2">
                  <i data-lucide="${cpPassed ? 'award' : 'shield-check'}" class="w-4 h-4"></i>
                  Examen de Control del Bloque (≥80%)
                </span>
                <span>${cpPassed ? 'Superado ✓' : 'Iniciar'}</span>
              </button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  document.querySelectorAll('.vtopic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate('vocab-topic', { blockId: btn.dataset.block, topicId: btn.dataset.topic });
    });
  });

  document.querySelectorAll('.vcp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const block = blocks.find((b) => b.id === btn.dataset.block);
      const allWords = block.topics.flatMap((t) =>
        t.words.map((w) => ({ ...w, topicTitle: t.title }))
      );
      const sample = shuffleArray(allWords).slice(0, 20);
      state.session = {
        block,
        items: sample,
        index: 0,
        results: [] // { topicTitle, ok }
      };
      navigate('vocab-checkpoint');
    });
  });
}

function findNextVocabTopicId(currentBlockId, currentTopicId) {
  const blocks = state.levelData.vocab.blocks;
  for (let b = 0; b < blocks.length; b++) {
    const topics = blocks[b].topics;
    for (let t = 0; t < topics.length; t++) {
      if (blocks[b].id === currentBlockId && topics[t].id === currentTopicId) {
        if (t + 1 < topics.length) return topics[t + 1].id;
        if (b + 1 < blocks.length && blocks[b + 1].topics.length > 0) {
          return blocks[b + 1].topics[0].id;
        }
      }
    }
  }
  return null;
}

function renderVocabTopic(blockId, topicId) {
  const theme = getTheme();
  const block = state.levelData.vocab.blocks.find((b) => b.id === blockId);
  const topic = block?.topics.find((t) => t.id === topicId);
  if (!topic) return navigate('vocab-hub');

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(topic.title, () => navigate('vocab-hub'))}

      <div class="apple-card p-5 space-y-3">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Entrenamiento Libre</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button data-vmode="flashcards" class="vmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 text-left">
            <div class="font-bold text-sm text-slate-900">1. Flashcards</div>
            <p class="text-xs text-slate-500">Hangul gigante + audio nativo</p>
          </button>
          <button data-vmode="listening" class="vmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 text-left">
            <div class="font-bold text-sm text-slate-900">2. Oído (Listening)</div>
            <p class="text-xs text-slate-500">Escuchar → elegir significado</p>
          </button>
          <button data-vmode="inverse" class="vmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 text-left">
            <div class="font-bold text-sm text-slate-900">3. Inversa</div>
            <p class="text-xs text-slate-500">Español → elegir en coreano</p>
          </button>
          <button data-vmode="reading" class="vmode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 text-left">
            <div class="font-bold text-sm text-slate-900">4. Lectura Rápida</div>
            <p class="text-xs text-slate-500">Coreano + audio → significado</p>
          </button>
        </div>
      </div>

      <div class="apple-card p-5 border-2 ${theme.border} space-y-3">
        <div class="flex items-center gap-2">
          <i data-lucide="key-round" class="w-5 h-5 ${theme.text}"></i>
          <h3 class="font-bold text-slate-900">Evaluación del Tema</h3>
        </div>
        <p class="text-xs text-slate-600">
          Doble ronda (directa e inversa). Requiere <strong>100% de aciertos</strong> para desbloquear el siguiente tema e incorporar estas palabras al SRS Global.
        </p>
        <button id="btn-vocab-exam" class="apple-btn w-full py-3.5 rounded-xl ${theme.bg} ${theme.hover} text-white font-bold text-sm">
          Comenzar Examen del Tema
        </button>
      </div>
    </div>
  `;

  document.querySelectorAll('.vmode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.session = {
        blockId,
        topic,
        mode: btn.dataset.vmode,
        items: shuffleArray(topic.words),
        index: 0,
        flipped: false
      };
      navigate('vocab-exercise');
    });
  });

  document.getElementById('btn-vocab-exam').addEventListener('click', () => {
    const round1 = shuffleArray(topic.words).map((w) => ({ word: w, dir: 'ko2es' }));
    const round2 = shuffleArray(topic.words).map((w) => ({ word: w, dir: 'es2ko' }));
    state.session = {
      blockId,
      topic,
      mode: 'exam',
      items: [...round1, ...round2],
      index: 0,
      errors: 0
    };
    navigate('vocab-exercise');
  });
}

function renderVocabExercise() {
  const s = state.session;
  const theme = getTheme();
  const showRomaji = Storage.getSettings().showRomaji;

  if (!s || s.index >= s.items.length) {
    if (s.mode === 'exam') {
      if (s.errors === 0) {
        const nextId = findNextVocabTopicId(s.blockId, s.topic.id);
        if (nextId) Storage.unlockTopic(nextId);

        const injected = SRS.injectItems(
          s.topic.words.map((w) => ({
            id: w.id,
            prompt: w.hangul,
            answer: w.spanish,
            subtext: w.polite ? `${w.romaji} · Cortés: ${w.polite}` : w.romaji,
            audio: w.hangul
          })),
          state.levelConfig.badge
        );

        appView.innerHTML = renderSessionComplete(
          '¡Examen Aprobado al 100%!',
          `Has desbloqueado el siguiente tema y añadido ${injected} palabras nuevas a la Caja 1 del SRS.`,
          () => navigate('vocab-hub')
        );
      } else {
        appView.innerHTML = renderSessionComplete(
          'Examen no superado',
          `Has tenido ${s.errors} fallo(s). Se requiere un 100% para desbloquear el siguiente tema.`,
          () => navigate('vocab-topic', { blockId: s.blockId, topicId: s.topic.id }),
          false
        );
      }
      return;
    }

    appView.innerHTML = renderSessionComplete(
      '¡Práctica Completada!',
      `Has repasado todas las palabras de ${s.topic.title}.`,
      () => navigate('vocab-topic', { blockId: s.blockId, topicId: s.topic.id })
    );
    return;
  }

  // MODO 1: FLASHCARDS
  if (s.mode === 'flashcards') {
    const w = s.items[s.index];
    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`Flashcards (${s.index + 1}/${s.items.length})`, () =>
          navigate('vocab-topic', { blockId: s.blockId, topicId: s.topic.id })
        )}

        <div id="v-flashcard" class="apple-card p-8 min-h-[300px] flex flex-col items-center justify-center text-center cursor-pointer">
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 mb-3">
            ${escapeHtml(w.pos)}
          </span>
          <div class="text-5xl sm:text-6xl font-extrabold text-slate-900 mb-3">
            ${escapeHtml(w.hangul)}
          </div>
          ${showRomaji ? `<div class="text-sm font-medium ${theme.text} mb-2">${escapeHtml(w.romaji)}</div>` : ''}

          ${
            s.flipped
              ? `<div class="animate-fade-in pt-4 mt-2 border-t border-slate-100 w-full space-y-1.5">
                  <div class="text-2xl font-bold text-slate-800">${escapeHtml(w.spanish)}</div>
                  ${w.polite ? `<div class="text-xs text-slate-500">Forma cortés: <strong class="text-slate-800">${escapeHtml(w.polite)}</strong></div>` : ''}
                </div>`
              : `<p class="text-xs text-slate-400 mt-4">Toca para ver el significado</p>`
          }
        </div>

        <div class="flex gap-3">
          <button id="vf-audio" class="apple-btn flex-1 py-3.5 rounded-2xl bg-white apple-shadow font-semibold text-slate-700 flex items-center justify-center gap-2">
            <i data-lucide="volume-2" class="w-5 h-5 ${theme.text}"></i>
            Escuchar
          </button>
          <button id="vf-next" class="apple-btn flex-1 py-3.5 rounded-2xl ${theme.bg} text-white font-bold">
            Siguiente
          </button>
        </div>
      </div>
    `;
    speakKorean(w.hangul);
    document.getElementById('v-flashcard').addEventListener('click', () => {
      s.flipped = !s.flipped;
      renderVocabExercise();
    });
    document.getElementById('vf-audio').addEventListener('click', () => speakKorean(w.hangul));
    document.getElementById('vf-next').addEventListener('click', () => {
      s.index++;
      s.flipped = false;
      renderVocabExercise();
    });
    return;
  }

  // MODOS DE OPCIÓN MÚLTIPLE (listening, inverse, reading, exam)
  const entry = s.mode === 'exam' ? s.items[s.index] : { word: s.items[s.index], dir: s.mode === 'inverse' ? 'es2ko' : 'ko2es' };
  const w = entry.word;
  const isInverse = entry.dir === 'es2ko';
  const isListening = s.mode === 'listening';

  const allLevelWords = state.levelData.vocab.blocks.flatMap((b) => b.topics.flatMap((t) => t.words));
  const distractors = getDistractors(allLevelWords, w, (x) => (isInverse ? x.hangul : x.spanish), 3);
  const options = shuffleArray([w, ...distractors]);

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(
        `${s.mode === 'exam' ? 'Examen' : 'Práctica'} (${s.index + 1}/${s.items.length})`,
        () => navigate('vocab-topic', { blockId: s.blockId, topicId: s.topic.id })
      )}

      <div class="apple-card p-8 text-center">
        ${
          isListening
            ? `<button id="v-listen-btn" class="apple-btn mx-auto w-24 h-24 rounded-full ${theme.softBg} ${theme.text} flex items-center justify-center">
                <i data-lucide="volume-2" class="w-12 h-12"></i>
              </button>
              <p class="text-xs text-slate-400 mt-3">Toca para volver a escuchar</p>`
            : isInverse
              ? `<div class="text-2xl sm:text-3xl font-extrabold text-slate-900">${escapeHtml(w.spanish)}</div>`
              : `<div class="text-5xl sm:text-6xl font-extrabold text-slate-900 mb-2">${escapeHtml(w.hangul)}</div>
                 ${showRomaji ? `<div class="text-sm font-medium ${theme.text}">${escapeHtml(w.romaji)}</div>` : ''}`
        }
      </div>

      <div class="grid grid-cols-1 gap-2.5">
        ${options
          .map(
            (opt) => `
            <button data-id="${opt.id}"
              class="v-opt apple-btn apple-card p-4 text-left font-bold ${isInverse ? 'text-2xl text-center' : 'text-base'} text-slate-800 border-2 border-transparent">
              ${escapeHtml(isInverse ? opt.hangul : opt.spanish)}
            </button>
          `
          )
          .join('')}
      </div>
    </div>
  `;

  if (!isInverse) speakKorean(w.hangul);
  const listenBtn = document.getElementById('v-listen-btn');
  if (listenBtn) listenBtn.addEventListener('click', () => speakKorean(w.hangul));

  let locked = false;
  document.querySelectorAll('.v-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (locked) return;
      locked = true;
      const ok = btn.dataset.id === w.id;
      speakKorean(w.hangul);

      if (ok) {
        btn.classList.add('!border-emerald-500', '!bg-emerald-50');
      } else {
        if (s.mode === 'exam') s.errors++;
        btn.classList.add('!border-rose-500', '!bg-rose-50');
        document.querySelector(`.v-opt[data-id="${w.id}"]`)?.classList.add('!border-emerald-500');
      }

      setTimeout(() => {
        s.index++;
        renderVocabExercise();
      }, 900);
    });
  });
}

function renderVocabCheckpoint() {
  const s = state.session;
  const theme = getTheme();

  if (!s || s.index >= s.items.length) {
    const total = s.results.length;
    const correctCount = s.results.filter((r) => r.ok).length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const passed = pct >= 80;
    if (passed) Storage.markCheckpointPassed(s.block.id);

    // Agrupar diagnóstico por tema
    const byTopic = {};
    for (const r of s.results) {
      if (!byTopic[r.topicTitle]) byTopic[r.topicTitle] = { ok: 0, total: 0 };
      byTopic[r.topicTitle].total++;
      if (r.ok) byTopic[r.topicTitle].ok++;
    }

    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        <div class="apple-card p-6 text-center space-y-3">
          <div class="w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
            passed ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
          }">
            <i data-lucide="${passed ? 'award' : 'alert-circle'}" class="w-8 h-8"></i>
          </div>
          <h2 class="text-2xl font-extrabold text-slate-900">
            ${passed ? '¡Checkpoint Superado!' : 'Checkpoint No Superado'}
          </h2>
          <p class="text-sm text-slate-600">Has obtenido un <strong>${pct}%</strong> (${correctCount}/${total}). Se requiere ≥80%.</p>
        </div>

        <div class="apple-card p-5 space-y-3">
          <h3 class="font-bold text-slate-900 text-sm">Diagnóstico por Tema</h3>
          <div class="divide-y divide-slate-100">
            ${Object.entries(byTopic)
              .map(([title, stat]) => {
                const tPct = Math.round((stat.ok / stat.total) * 100);
                return `
                  <div class="py-2.5 flex justify-between items-center text-xs">
                    <span class="font-semibold text-slate-700">${escapeHtml(title)}</span>
                    <span class="font-bold ${tPct >= 80 ? 'text-emerald-600' : 'text-rose-600'}">${stat.ok}/${stat.total} (${tPct}%)</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <button id="cp-back" class="apple-btn w-full py-3.5 rounded-2xl ${theme.bg} text-white font-bold">
          Volver a Vocabulario
        </button>
      </div>
    `;
    document.getElementById('cp-back').addEventListener('click', () => navigate('vocab-hub'));
    return;
  }

  const w = s.items[s.index];
  const allWords = state.levelData.vocab.blocks.flatMap((b) => b.topics.flatMap((t) => t.words));
  const distractors = getDistractors(allWords, w, (x) => x.spanish, 3);
  const options = shuffleArray([w, ...distractors]);

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(`Checkpoint (${s.index + 1}/${s.items.length})`, () => navigate('vocab-hub'))}

      <div class="apple-card p-8 text-center">
        <span class="text-[11px] font-semibold text-slate-400">${escapeHtml(w.topicTitle)}</span>
        <div class="text-5xl font-extrabold text-slate-900 mt-2">${escapeHtml(w.hangul)}</div>
      </div>

      <div class="grid grid-cols-1 gap-2.5">
        ${options
          .map(
            (opt) => `
            <button data-id="${opt.id}" class="cp-opt apple-btn apple-card p-4 text-left font-bold text-slate-800 border-2 border-transparent">
              ${escapeHtml(opt.spanish)}
            </button>
          `
          )
          .join('')}
      </div>
    </div>
  `;

  speakKorean(w.hangul);
  let locked = false;
  document.querySelectorAll('.cp-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (locked) return;
      locked = true;
      const ok = btn.dataset.id === w.id;
      s.results.push({ topicTitle: w.topicTitle, ok });
      if (ok) btn.classList.add('!border-emerald-500', '!bg-emerald-50');
      else btn.classList.add('!border-rose-500', '!bg-rose-50');

      setTimeout(() => {
        s.index++;
        renderVocabCheckpoint();
      }, 750);
    });
  });
}

// ==========================================
// 5. MÓDULO C — BATCHIM / FONÉTICA / RAÍCES
// ==========================================
function renderStructHub() {
  const blocks = state.levelData.structure.blocks;

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(state.levelConfig.structureLabel, () => navigate('dashboard'))}

      ${blocks
        .map(
          (block, bIdx) => `
          <div class="apple-card p-5 space-y-3">
            <div>
              <h2 class="font-bold text-slate-900 text-lg">${escapeHtml(block.title)}</h2>
              <p class="text-xs text-slate-500">${escapeHtml(block.subtitle)}</p>
            </div>
            <div class="space-y-2 pt-1">
              ${block.topics
                .map((topic, tIdx) => {
                  const unlocked = Storage.isTopicUnlocked(topic.id, bIdx === 0 && tIdx === 0);
                  return `
                    <button data-block="${block.id}" data-topic="${topic.id}" ${!unlocked ? 'disabled' : ''}
                      class="stopic-btn w-full p-3.5 rounded-2xl flex items-center justify-between text-left ${
                        unlocked ? 'bg-slate-50 hover:bg-purple-50 text-slate-900' : 'bg-slate-50/50 text-slate-400'
                      }">
                      <div class="flex items-center gap-3">
                        <div class="w-8 h-8 rounded-xl flex items-center justify-center ${
                          unlocked ? 'bg-purple-100 text-purple-600' : 'bg-slate-200/70 text-slate-400'
                        }">
                          <i data-lucide="${unlocked ? 'unlock' : 'lock'}" class="w-4 h-4"></i>
                        </div>
                        <div>
                          <div class="font-semibold text-sm">${escapeHtml(topic.title)}</div>
                          <div class="text-[11px] text-slate-400">${topic.items.length} patrones</div>
                        </div>
                      </div>
                      ${unlocked ? `<i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>` : ''}
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        )
        .join('')}
    </div>
  `;

  document.querySelectorAll('.stopic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate('struct-topic', { blockId: btn.dataset.block, topicId: btn.dataset.topic });
    });
  });
}

function findNextStructTopicId(currentBlockId, currentTopicId) {
  const blocks = state.levelData.structure.blocks;
  for (let b = 0; b < blocks.length; b++) {
    const topics = blocks[b].topics;
    for (let t = 0; t < topics.length; t++) {
      if (blocks[b].id === currentBlockId && topics[t].id === currentTopicId) {
        if (t + 1 < topics.length) return topics[t + 1].id;
        if (b + 1 < blocks.length && blocks[b + 1].topics.length > 0) {
          return blocks[b + 1].topics[0].id;
        }
      }
    }
  }
  return null;
}

function renderStructTopic(blockId, topicId) {
  const block = state.levelData.structure.blocks.find((b) => b.id === blockId);
  const topic = block?.topics.find((t) => t.id === topicId);
  if (!topic) return navigate('struct-hub');

  appView.innerHTML = `
    <div class="animate-fade-in space-y-5">
      ${renderTopBar(topic.title, () => navigate('struct-hub'))}

      <!-- Paso 1 Destacado: Exposición y Memoria -->
      <button data-smode="exposure" class="smode-btn apple-btn w-full apple-card p-5 border-2 border-purple-200 bg-purple-50/50 text-left flex items-center justify-between">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600">Paso 1 · Recomendado</span>
          <h3 class="font-bold text-slate-900 text-base">Flashcards de Exposición y Memoria</h3>
          <p class="text-xs text-slate-600">Despiece, regla fonética y palabras de ejemplo del examen</p>
        </div>
        <i data-lucide="sparkles" class="w-6 h-6 text-purple-600 shrink-0"></i>
      </button>

      <div class="apple-card p-5 space-y-3">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Práctica Interactiva</h3>
        <div class="grid grid-cols-1 gap-2.5">
          <button data-smode="dissect" class="smode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-purple-50 text-left">
            <div class="font-bold text-sm text-slate-900">2. Despiece (Puzzle)</div>
            <p class="text-xs text-slate-500">Identifica los Jamos exactos que forman el bloque</p>
          </button>
          <button data-smode="forge" class="smode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-purple-50 text-left">
            <div class="font-bold text-sm text-slate-900">3. Forja (Construcción)</div>
            <p class="text-xs text-slate-500">Ensambla el bloque desde cero siguiendo la pista</p>
          </button>
          <button data-smode="context" class="smode-btn apple-btn p-4 rounded-2xl bg-slate-50 hover:bg-purple-50 text-left">
            <div class="font-bold text-sm text-slate-900">4. Palabras en Contexto (3 Pasos)</div>
            <p class="text-xs text-slate-500">Construye → Aprende la regla → Practica la lectura</p>
          </button>
        </div>
      </div>

      <div class="apple-card p-5 border border-purple-200 space-y-3">
        <h3 class="font-bold text-slate-900">5. Examen del Tema (100%)</h3>
        <p class="text-xs text-slate-600">Combina significado y pronunciación real en contexto.</p>
        <button data-smode="exam" class="smode-btn apple-btn w-full py-3.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm">
          Iniciar Examen
        </button>
      </div>
    </div>
  `;

  document.querySelectorAll('.smode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.smode;
      state.session = {
        blockId,
        topic,
        mode,
        items: mode === 'exposure' ? [...topic.items] : shuffleArray(topic.items),
        index: 0,
        flipped: false,
        step: 1, // Para flujo de 3 pasos en 'context'
        errors: 0
      };
      navigate('struct-exercise');
    });
  });
}

function renderStructExercise() {
  const s = state.session;
  if (!s || s.index >= s.items.length) {
    if (s.mode === 'exam') {
      if (s.errors === 0) {
        const nextId = findNextStructTopicId(s.blockId, s.topic.id);
        if (nextId) Storage.unlockTopic(nextId);

        const injected = SRS.injectItems(
          s.topic.items.map((it) => ({
            id: it.id,
            prompt: it.context.word,
            answer: `${it.context.meaning} · ${it.context.pronunciation}`,
            subtext: it.context.rule,
            audio: it.context.word
          })),
          state.levelConfig.badge
        );

        appView.innerHTML = renderSessionComplete(
          '¡Tema Superado al 100%!',
          `Siguiente tema desbloqueado y ${injected} palabras en contexto enviadas a Caja 1.`,
          () => navigate('struct-hub')
        );
      } else {
        appView.innerHTML = renderSessionComplete(
          'Examen no superado',
          `Has tenido ${s.errors} fallo(s). Repasa las tarjetas de exposición e inténtalo de nuevo.`,
          () => navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id }),
          false
        );
      }
      return;
    }

    appView.innerHTML = renderSessionComplete(
      '¡Sesión Completada!',
      `Has finalizado el ejercicio de ${s.topic.title}.`,
      () => navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
    );
    return;
  }

  const item = s.items[s.index];

  // 1. EXPOSICIÓN
  if (s.mode === 'exposure') {
    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`Exposición (${s.index + 1}/${s.items.length})`, () =>
          navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
        )}

        <div id="exp-card" class="apple-card p-7 min-h-[340px] flex flex-col items-center justify-center text-center cursor-pointer">
          <div class="text-5xl sm:text-6xl font-extrabold text-slate-900 mb-3">${escapeHtml(item.pattern)}</div>
          ${
            s.flipped
              ? `<div class="animate-fade-in space-y-3 pt-4 border-t border-slate-100 w-full text-left">
                  <div class="text-center">
                    <div class="font-bold text-purple-700 text-base">${escapeHtml(item.meaning)}</div>
                    <div class="text-xs text-slate-500">Lectura: ${escapeHtml(item.reading)}</div>
                  </div>
                  <div class="p-3 rounded-xl bg-slate-50 text-xs text-slate-700">
                    <strong>Regla:</strong> ${escapeHtml(item.mnemonic)}
                  </div>
                  <div class="flex items-center justify-center gap-1.5">
                    <span class="text-xs text-slate-400">Piezas:</span>
                    ${item.pieces
                      .map((p) => `<span class="px-2 py-1 rounded-lg bg-purple-100 text-purple-800 font-bold text-sm">${escapeHtml(p)}</span>`)
                      .join('')}
                  </div>
                  <div class="p-3 rounded-xl bg-purple-50 border border-purple-100">
                    <div class="text-[11px] font-bold text-purple-600 uppercase">Ejemplo de examen</div>
                    <div class="flex items-center justify-between mt-1">
                      <div>
                        <span class="font-extrabold text-slate-900 text-lg mr-2">${escapeHtml(item.context.word)}</span>
                        <span class="text-xs font-bold text-purple-700">${escapeHtml(item.context.pronunciation)}</span>
                        <p class="text-xs text-slate-600">${escapeHtml(item.context.meaning)}</p>
                      </div>
                      <button id="exp-ctx-audio" class="p-2 rounded-xl bg-white text-purple-600 shadow-xs">
                        <i data-lucide="volume-2" class="w-4 h-4"></i>
                      </button>
                    </div>
                  </div>
                </div>`
              : `<p class="text-xs text-slate-400 mt-4">Toca la tarjeta para desplegar regla y ejemplo</p>`
          }
        </div>

        <div class="flex gap-3">
          <button id="exp-prev" ${s.index === 0 ? 'disabled' : ''} class="apple-btn flex-1 py-3.5 rounded-2xl bg-white apple-shadow font-semibold text-slate-700 disabled:opacity-40">
            Anterior
          </button>
          <button id="exp-next" class="apple-btn flex-1 py-3.5 rounded-2xl bg-purple-600 text-white font-bold">
            Siguiente
          </button>
        </div>
      </div>
    `;

    document.getElementById('exp-card').addEventListener('click', (e) => {
      if (e.target.closest('#exp-ctx-audio')) return;
      s.flipped = !s.flipped;
      renderStructExercise();
    });
    const ctxAudio = document.getElementById('exp-ctx-audio');
    if (ctxAudio) {
      ctxAudio.addEventListener('click', (e) => {
        e.stopPropagation();
        speakKorean(item.context.word);
      });
    }
    document.getElementById('exp-prev').addEventListener('click', () => {
      if (s.index > 0) {
        s.index--;
        s.flipped = false;
        renderStructExercise();
      }
    });
    document.getElementById('exp-next').addEventListener('click', () => {
      s.index++;
      s.flipped = false;
      renderStructExercise();
    });
    return;
  }

  // 2 & 3. DESPIECE Y FORJA
  if (s.mode === 'dissect' || s.mode === 'forge') {
    if (!s.poolPieces) {
      s.poolPieces = shuffleArray([...item.pieces, ...item.distractors]).map((txt, idx) => ({
        uid: idx,
        txt,
        used: false
      }));
      s.built = [];
    }
    const targetLen = item.pieces.length;

    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`${s.mode === 'dissect' ? 'Despiece' : 'Forja'} (${s.index + 1}/${s.items.length})`, () =>
          navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
        )}

        <div class="apple-card p-6 text-center space-y-3">
          ${
            s.mode === 'dissect'
              ? `<div class="text-5xl font-extrabold text-slate-900">${escapeHtml(item.pattern)}</div>
                 <p class="text-xs text-slate-500">${escapeHtml(item.meaning)}</p>`
              : `<div class="text-base font-bold text-purple-700">${escapeHtml(item.meaning)}</div>
                 <p class="text-xs text-slate-500 max-w-md mx-auto">${escapeHtml(item.mnemonic)}</p>`
          }

          <div class="flex justify-center gap-2 pt-3">
            ${Array.from({ length: targetLen })
              .map((_, i) => {
                const p = s.built[i];
                return `
                  <button data-slot="${i}" class="sslot-btn w-14 h-14 rounded-2xl border-2 ${
                    p ? 'border-purple-500 bg-purple-50 text-slate-900 font-extrabold text-xl' : 'border-dashed border-slate-300'
                  }">
                    ${p ? escapeHtml(p.txt) : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="flex flex-wrap justify-center gap-2.5">
          ${s.poolPieces
            .map(
              (p) => `
              <button data-uid="${p.uid}" ${p.used ? 'disabled' : ''}
                class="spiece-btn apple-btn w-14 h-14 rounded-2xl font-extrabold text-xl ${
                  p.used ? 'bg-slate-100 text-slate-300' : 'bg-white apple-shadow text-slate-900'
                }">
                ${escapeHtml(p.txt)}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    document.querySelectorAll('.sslot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        if (!s.built[idx]) return;
        s.built[idx].used = false;
        s.built.splice(idx, 1);
        renderStructExercise();
      });
    });

    document.querySelectorAll('.spiece-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (s.built.length >= targetLen) return;
        const p = s.poolPieces.find((x) => x.uid === Number(btn.dataset.uid));
        if (!p || p.used) return;
        p.used = true;
        s.built.push(p);

        if (s.built.length === targetLen) {
          const ok = s.built.map((x) => x.txt).join('') === item.pieces.join('');
          if (ok) {
            speakKorean(item.context.word);
            setTimeout(() => {
              s.index++;
              s.poolPieces = null;
              s.built = [];
              renderStructExercise();
            }, 800);
          } else {
            setTimeout(() => {
              s.poolPieces.forEach((x) => (x.used = false));
              s.built = [];
              renderStructExercise();
            }, 500);
          }
        } else {
          renderStructExercise();
        }
      });
    });
    return;
  }

  // 4. PALABRAS EN CONTEXTO (FLUJO GUIADO EN 3 PASOS)
  if (s.mode === 'context') {
    const ctx = item.context;

    if (s.step === 1) {
      if (!s.poolPieces) {
        s.poolPieces = shuffleArray([...ctx.pieces, ...item.distractors.slice(0, 2)]).map((txt, idx) => ({
          uid: idx,
          txt,
          used: false
        }));
        s.built = [];
      }

      appView.innerHTML = `
        <div class="animate-fade-in space-y-5">
          ${renderTopBar(`Contexto · Paso 1/3: Construye (${s.index + 1}/${s.items.length})`, () =>
            navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
          )}

          <div class="apple-card p-6 text-center space-y-3">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700">Construye la palabra</span>
            <h3 class="text-xl font-bold text-slate-900">${escapeHtml(ctx.meaning)}</h3>
            <div class="flex flex-wrap justify-center gap-1.5 pt-2">
              ${Array.from({ length: ctx.pieces.length })
                .map((_, i) => {
                  const p = s.built[i];
                  return `<div class="w-11 h-11 rounded-xl border-2 ${
                    p ? 'border-purple-500 bg-purple-50 font-bold text-lg flex items-center justify-center' : 'border-dashed border-slate-300'
                  }">${p ? escapeHtml(p.txt) : ''}</div>`;
                })
                .join('')}
            </div>
          </div>

          <div class="flex flex-wrap justify-center gap-2">
            ${s.poolPieces
              .map(
                (p) => `
                <button data-uid="${p.uid}" ${p.used ? 'disabled' : ''}
                  class="ctx-piece apple-btn w-12 h-12 rounded-xl font-bold text-lg ${
                    p.used ? 'bg-slate-100 text-slate-300' : 'bg-white apple-shadow text-slate-900'
                  }">
                  ${escapeHtml(p.txt)}
                </button>
              `
              )
              .join('')}
          </div>
        </div>
      `;

      document.querySelectorAll('.ctx-piece').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = s.poolPieces.find((x) => x.uid === Number(btn.dataset.uid));
          if (!p || p.used) return;
          p.used = true;
          s.built.push(p);
          if (s.built.length === ctx.pieces.length) {
            if (s.built.map((x) => x.txt).join('') === ctx.pieces.join('')) {
              s.step = 2;
              s.poolPieces = null;
              s.built = [];
            } else {
              s.poolPieces.forEach((x) => (x.used = false));
              s.built = [];
            }
          }
          renderStructExercise();
        });
      });
      return;
    }

    if (s.step === 2) {
      appView.innerHTML = `
        <div class="animate-fade-in space-y-5">
          ${renderTopBar(`Contexto · Paso 2/3: Aprende`, () =>
            navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
          )}

          <div class="apple-card p-6 text-center space-y-4">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">Así funciona</span>
            <div class="text-5xl font-extrabold text-slate-900">${escapeHtml(ctx.word)}</div>
            <div class="text-lg font-bold text-purple-700">Pronunciación real: ${escapeHtml(ctx.pronunciation)}</div>
            <p class="text-sm text-slate-600 bg-slate-50 p-4 rounded-2xl text-left">${escapeHtml(ctx.rule)}</p>
            <button id="ctx2-audio" class="apple-btn mx-auto px-4 py-2.5 rounded-xl bg-purple-100 text-purple-700 font-semibold text-xs flex items-center gap-2">
              <i data-lucide="volume-2" class="w-4 h-4"></i> Escuchar pronunciación
            </button>
          </div>

          <button id="ctx2-next" class="apple-btn w-full py-3.5 rounded-2xl bg-purple-600 text-white font-bold">
            Ir al Paso 3: Practicar
          </button>
        </div>
      `;
      speakKorean(ctx.word);
      document.getElementById('ctx2-audio').addEventListener('click', () => speakKorean(ctx.word));
      document.getElementById('ctx2-next').addEventListener('click', () => {
        s.step = 3;
        renderStructExercise();
      });
      return;
    }

    if (s.step === 3) {
      const opts = shuffleArray(ctx.options);
      appView.innerHTML = `
        <div class="animate-fade-in space-y-5">
          ${renderTopBar(`Contexto · Paso 3/3: Practica`, () =>
            navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
          )}

          <div class="apple-card p-6 text-center space-y-2">
            <p class="text-xs text-slate-500">¿Cómo se pronuncia realmente esta palabra?</p>
            <div class="text-5xl font-extrabold text-slate-900 py-2">${escapeHtml(ctx.word)}</div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            ${opts
              .map(
                (o) => `
                <button data-val="${escapeHtml(o)}" class="ctx3-opt apple-btn apple-card p-4 font-bold text-lg text-slate-800 border-2 border-transparent">
                  ${escapeHtml(o)}
                </button>
              `
              )
              .join('')}
          </div>
        </div>
      `;
      document.querySelectorAll('.ctx3-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ok = btn.dataset.val === ctx.pronunciation;
          speakKorean(ctx.word);
          if (ok) {
            btn.classList.add('!border-emerald-500', '!bg-emerald-50');
            setTimeout(() => {
              s.index++;
              s.step = 1;
              renderStructExercise();
            }, 800);
          } else {
            btn.classList.add('!border-rose-500', '!bg-rose-50');
          }
        });
      });
      return;
    }
  }

  // 5. EXAMEN DEL TEMA (MÓDULO C)
  if (s.mode === 'exam') {
    const ctx = item.context;
    const opts = shuffleArray(ctx.options);

    appView.innerHTML = `
      <div class="animate-fade-in space-y-5">
        ${renderTopBar(`Examen (${s.index + 1}/${s.items.length})`, () =>
          navigate('struct-topic', { blockId: s.blockId, topicId: s.topic.id })
        )}

        <div class="apple-card p-6 text-center space-y-2">
          <span class="text-xs font-semibold text-purple-600">${escapeHtml(ctx.meaning)}</span>
          <div class="text-5xl font-extrabold text-slate-900 py-2">${escapeHtml(ctx.word)}</div>
          <p class="text-xs text-slate-400">Selecciona su pronunciación fonética real</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          ${opts
            .map(
              (o) => `
              <button data-val="${escapeHtml(o)}" class="sexam-opt apple-btn apple-card p-4 font-bold text-lg text-slate-800 border-2 border-transparent">
                ${escapeHtml(o)}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    let locked = false;
    document.querySelectorAll('.sexam-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.val === ctx.pronunciation;
        speakKorean(ctx.word);
        if (ok) {
          btn.classList.add('!border-emerald-500', '!bg-emerald-50');
        } else {
          s.errors++;
          btn.classList.add('!border-rose-500', '!bg-rose-50');
        }
        setTimeout(() => {
          s.index++;
          renderStructExercise();
        }, 850);
      });
    });
  }
}

// ==========================================
// COMPONENTES REUTILIZABLES DE INTERFAZ
// ==========================================
function renderTopBar(title, onBack) {
  setTimeout(() => {
    const backBtn = document.getElementById('nav-back-btn');
    if (backBtn) backBtn.onclick = onBack;
  }, 0);

  return `
    <div class="flex items-center gap-3 pt-1">
      <button id="nav-back-btn" class="apple-btn p-2.5 rounded-xl bg-white apple-shadow text-slate-700">
        <i data-lucide="arrow-left" class="w-5 h-5"></i>
      </button>
      <h1 class="text-lg sm:text-xl font-bold text-slate-900 truncate">${escapeHtml(title)}</h1>
    </div>
  `;
}

function renderSessionComplete(title, subtitle, onDone, success = true) {
  setTimeout(() => {
    const btn = document.getElementById('session-done-btn');
    if (btn) btn.onclick = onDone;
  }, 0);

  return `
    <div class="animate-fade-in pt-8">
      <div class="apple-card p-8 text-center space-y-4">
        <div class="w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
          success ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
        }">
          <i data-lucide="${success ? 'check-circle-2' : 'x-circle'}" class="w-9 h-9"></i>
        </div>
        <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(title)}</h2>
        <p class="text-sm text-slate-600 max-w-md mx-auto">${escapeHtml(subtitle)}</p>
        <button id="session-done-btn" class="apple-btn w-full py-3.5 rounded-2xl bg-slate-900 text-white font-bold mt-2">
          Continuar
        </button>
      </div>
    </div>
  `;
}

init();