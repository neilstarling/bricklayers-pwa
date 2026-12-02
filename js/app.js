/**
 * BrickMate UK - Main PWA Application Logic
 *
 * Wires the pure calculation module (Calculators), the persistence layer (DB)
 * and the device sensors (Sensors) to the UI.
 */

/** Wall construction presets for the quote estimator */
const WALL_PRESETS = [
  { id: 'half-brick', label: 'Half Brick', sub: 'Single skin, 60/m²' },
  { id: 'one-brick', label: 'One Brick', sub: 'Solid, 120/m²' },
  { id: 'cavity', label: 'Cavity', sub: 'Block inner leaf' },
];

/** Photo tags offered on the camera tab */
const PHOTO_TAGS = ['General', 'Before', 'After', 'Defect', 'Materials'];

/** Story-pole course tags */
const GAUGE_TAGS = ['DPC', 'Lintel', 'Cill', 'Opening'];

/** Currently selected wall preset */
let currentPreset = 'half-brick';
/** Currently selected photo tag */
let currentTag = 'General';
/** Photos currently loaded, ordered newest first */
let galleryPhotos = [];
let currentGalleryIndex = 0;
let galleryReturnFocus = null;
/** Currently selected story-pole course tag */
let currentGaugeTag = null;
/** Latest gauge result, kept so course rows can be tagged */
let currentGauge = null;
/** Quote currently being edited from the jobs list */
let editingJob = null;
/** Default rate card used until the user saves settings */
const DEFAULT_RATE_CARD = {
  brickCost: 0.50, brickSell: 0.85,
  blockCost: 1.25, blockSell: 2.00,
  cementBagCost: 5.50, cementBagSell: 8.50,
  sandBagCost: 35.00, sandBagSell: 55.00,
  tieCost: 0.15, tieSell: 0.35,
  dpcRollCost: 45.00, dpcRollSell: 65.00,
  brickProductivityRate: 240, brickProductivityUnit: 'unitsPerWorkday',
  blockProductivityRate: 100, blockProductivityUnit: 'unitsPerWorkday',
  workdayHours: 8,
  labourDayCost: 180.00, labourDaySell: 260.00,
  vatPercent: 20,
};
let rateCard = { ...DEFAULT_RATE_CARD };

document.addEventListener('DOMContentLoaded', async () => {
  // --- Initialise persistence ---
  try {
    await window.DB.openDB();
  } catch (e) {
    console.error('[App] Failed to initialise database:', e);
    showToast('Storage unavailable - data will not be saved', 'error');
  }

  // --- Register service worker ---
  // Service workers require an http(s) origin, so opening the app straight
  // from the filesystem (file://) must be handled gracefully.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('[App] SW registered:', reg.scope))
      .catch(err => console.warn('[App] SW registration failed:', err));
  } else if (!location.protocol.startsWith('http')) {
    console.info('[App] Service worker unavailable over ' + location.protocol +
      ' - serve the folder over http to enable offline mode.');
  }

  initNavigation();
  initPresets();
  initQuoteTab();
  initToolsTab();
  initGaugeTab();
  initPhotoTab();
  initJobsTab();
  await initSettingsTab();

  // Load persisted data
  await Promise.all([loadJobs(), loadPhotos(), loadDaywork()]);
  loadWeather();
});

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

function initNavigation() {
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabPanels = document.querySelectorAll('.tab-panel');

  navTabs.forEach(tab => {
    tab.addEventListener('click', () => activateTab(tab.getAttribute('data-tab')));
  });

  function activateTab(targetId) {
    navTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === targetId));
    tabPanels.forEach(p => p.classList.toggle('active', p.id === targetId));
    const activeTab = [...navTabs].find(t => t.getAttribute('data-tab') === targetId);
    activeTab?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });

    // Stop the level sensor when leaving the tools tab
    if (targetId !== 'tab-tools') {
      window.Sensors.stopLevel();
      setLevelRunningUI(false);
    } else {
      // Try to start straight away. This succeeds without a user gesture on
      // most devices; iOS needs the explicit "Start level" button, which
      // calls requestOrientationPermission() from a tap.
      ensureLevelRunning();
    }
    // Release the camera when leaving the photos tab
    if (targetId !== 'tab-photos') {
      stopCameraUI();
      closePhotoViewer();
    }
  }

  // Deep link support for manifest shortcuts (#tab-quote etc.)
  const initial = window.location.hash.replace('#', '');
  if (initial && document.getElementById(initial)) {
    activateTab(initial);
  }
}

function stopCameraUI() {
  window.Sensors.stopCamera();
  const video = document.getElementById('camera-view');
  const takeBtn = document.getElementById('btn-take-photo');
  if (video) video.classList.add('hidden');
  if (takeBtn) takeBtn.classList.add('hidden');
}

/* ------------------------------------------------------------------ */
/* Quote tab                                                           */
/* ------------------------------------------------------------------ */

function initPresets() {
  const grid = document.getElementById('presets');
  if (!grid) return;

  grid.innerHTML = WALL_PRESETS.map(p => `
    <button type="button" class="preset-btn${p.id === currentPreset ? ' active' : ''}" data-preset="${p.id}">
      <div>${p.label}</div>
      <div class="text-sm text-muted">${p.sub}</div>
    </button>
  `).join('');

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    currentPreset = btn.getAttribute('data-preset');
    grid.querySelectorAll('[data-preset]').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-preset') === currentPreset);
    });
  });
}

function initQuoteTab() {
  const form = document.getElementById('quote-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const lengthM = parseFloat(document.getElementById('wall-length').value);
    const heightM = parseFloat(document.getElementById('wall-height').value);
    const openingsM2 = parseFloat(document.getElementById('openings').value) || 0;
    const wastagePct = parseFloat(document.getElementById('wastage').value) || 0;
    const mortarMix = document.getElementById('mortar-ratio').value;

    if (!lengthM || lengthM <= 0 || !heightM || heightM <= 0) {
      showToast('Enter a valid wall length and height', 'error');
      return;
    }
    if (openingsM2 < 0) {
      showToast('Openings cannot be negative', 'error');
      return;
    }

    const quoteInputs = {
      lengthM,
      heightM,
      openingsM2,
      wastagePct,
      mortarMix,
      preset: currentPreset,
    };
    const quote = window.Calculators.calculateQuote(quoteInputs);

    const labourDays = estimateQuoteLabour(quote);

    renderQuote(quote, labourDays, quoteInputs);
  });
}

function estimateQuoteLabour(quote) {
  return window.Calculators.estimateLabourDays({
    bricks: quote.netBricks,
    blocks: quote.netBlocks,
    labourMode: 'productivity',
    brickProductivityRate: Number(rateCard.brickProductivityRate),
    brickProductivityUnit: rateCard.brickProductivityUnit,
    blockProductivityRate: Number(rateCard.blockProductivityRate),
    blockProductivityUnit: rateCard.blockProductivityUnit,
    hoursPerDay: Number(rateCard.workdayHours),
  });
}

function renderQuote(q, labourDays, quoteInputs) {
  const output = document.getElementById('quote-output');
  if (!output) return;

  const presetLabel = (WALL_PRESETS.find(p => p.id === q.preset) || {}).label || q.preset;
  const mixLabel = (window.Calculators.MORTAR_MIXES[q.mortarMix] || {}).label || q.mortarMix;
  const pricing = window.Calculators.calculateQuotePrice(q, labourDays, rateCard);
  const currency = value => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(Number(value));
  const roundDownOneDecimal = value => (Math.floor(Number(value) * 10 + Number.EPSILON) / 10).toFixed(1);
  const wholeDays = Math.floor(labourDays);
  const hours = Math.round((labourDays - wholeDays) * Number(rateCard.workdayHours) * 10) / 10;
  const labourEstimate = [
    wholeDays ? `${wholeDays} ${wholeDays === 1 ? 'day' : 'days'}` : '',
    hours ? `${hours.toFixed(hours % 1 === 0 ? 0 : 1)} ${hours === 1 ? 'hour' : 'hours'}` : '',
  ].filter(Boolean).join(', ') || '0 hours';
  const materialLines = [
    { label: 'Bricks', quantity: q.bricks, unit: 'brick', plural: 'bricks', rate: rateCard.brickSell },
    { label: 'Blocks', quantity: q.blocks, unit: 'block', plural: 'blocks', rate: rateCard.blockSell },
    { label: 'Cement', quantity: q.cementBags, unit: 'bag', plural: 'bags', rate: rateCard.cementBagSell },
    { label: 'Sand', quantity: q.sandJumboBags, unit: 'jumbo bag', plural: 'jumbo bags', rate: rateCard.sandBagSell },
    { label: 'Wall ties', quantity: q.wallTies, unit: 'tie', plural: 'ties', rate: rateCard.tieSell },
    { label: 'DPC', quantity: q.dpcRolls, unit: 'roll', plural: 'rolls', rate: rateCard.dpcRollSell },
  ].filter(item => item.quantity > 0);
  const materialPriceRows = materialLines.map(item => {
    const lineTotal = item.quantity * Number(item.rate || 0);
    const quantity = Number(item.quantity).toLocaleString('en-GB');
    const unit = item.quantity === 1 ? item.unit : item.plural;
    return `<div class="quote-line"><span class="quote-line-label">${item.label}</span><span class="quote-line-value">${quantity} ${unit} × ${currency(item.rate)} = ${currency(lineTotal)}</span></div>`;
  }).join('');

  const rows = [
    ['Net wall area', `${roundDownOneDecimal(q.netAreaM2)} m²`],
    ['Construction', presetLabel],
    ['Bricks (incl. ' + q.wastagePct + '% wastage)', `${q.bricks} bricks`],
    ['Brick packs', `${q.packs} pack(s)`],
  ];

  if (q.blocks > 0) {
    rows.push(['Inner leaf blocks', `${q.blocks} blocks`]);
  }

  rows.push(
    ['Mortar volume', `${roundDownOneDecimal(q.mortarVolumeM3)} m³`],
    ['Mortar mix', `${q.mortarMix} - ${mixLabel}`],
    ['Cement', `${q.cementBags} bag(s) - ${q.cementKg} kg`],
    ['Sand', `${q.sandJumboBags} jumbo bag(s) - ${q.sandKg} kg`],
  );

  if (q.wallTies > 0) {
    rows.push(['Wall ties', `${q.wallTies}`]);
  }

  rows.push(
    ['DPC', `${q.dpcRolls} roll(s) - ${q.dpcRollLength} m`],
    ['Estimated labour', labourEstimate],
    ['Estimated cost', currency(pricing.netCost)],
    ['VAT', `${currency(pricing.vat)} (${Number(rateCard.vatPercent).toFixed(1)}%)`],
    ['Gross profit', `${currency(pricing.grossProfit)} (${pricing.margin.toFixed(1)}%)`]
  );

  output.innerHTML = `
    <div class="card-header">
      <div class="card-title">Material Take-off</div>
      <span class="badge badge-success">${escapeHtml(presetLabel)}</span>
    </div>
    ${rows.map(([label, value]) => `
      <div class="quote-line">
        <span class="quote-line-label">${escapeHtml(label)}</span>
        <span class="quote-line-value">${escapeHtml(String(value))}</span>
      </div>
    `).join('')}
    <div class="quote-price-section">
      <div class="quote-price-heading">Materials (selling rates)</div>
      ${materialPriceRows}
      <div class="quote-subtotal"><span>Materials subtotal</span><span>${currency(pricing.materialSell)}</span></div>
    </div>
    <div class="quote-price-section">
      <div class="quote-price-heading">Labour (selling rate)</div>
      <div class="quote-line">
        <span class="quote-line-label">Bricklaying</span>
        <span class="quote-line-value">${labourDays} ${labourDays === 1 ? 'day' : 'days'} × ${currency(rateCard.labourDaySell)}/day = ${currency(pricing.labourSell)}</span>
      </div>
      <div class="quote-subtotal"><span>Labour subtotal</span><span>${currency(pricing.labourSell)}</span></div>
    </div>
    <div class="quote-total">
      <span>Quote incl. VAT</span>
      <span class="quote-line-value">${currency(pricing.grossSell)}</span>
    </div>
    <div class="quote-actions">
      <button type="button" class="btn btn-secondary" id="btn-save-job">${editingJob ? 'Update saved quote' : 'Save as Job'}</button>
      <button type="button" class="btn btn-secondary" id="btn-print-quote">Print</button>
    </div>
    ${editingJob ? `
      <p class="form-hint">Editing saved quote: ${escapeHtml(editingJob.name)}</p>
      ${editingJob.legacyDimensions ? '<p class="form-hint">This older quote did not store wall dimensions. Its saved wall area is preserved; check the length and height above before updating.</p>' : ''}
      <button type="button" class="btn btn-secondary btn-full mt-2" id="btn-cancel-edit">Cancel editing</button>
    ` : ''}
  `;
  output.classList.remove('hidden');

  document.getElementById('btn-save-job')?.addEventListener('click', async () => {
    const nameInput = document.getElementById('quote-job-title');
    const name = nameInput?.value.trim();
    if (!name) {
      showToast('Enter a job title before saving', 'error');
      nameInput?.focus();
      return;
    }
    try {
      await window.DB.saveJob({
        ...(editingJob ? { id: editingJob.id, date: editingJob.date, createdAt: editingJob.createdAt } : {}),
        name,
        date: editingJob?.date || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'Active',
        details: { ...q, labourDays, pricing, quoteInputs },
      });
      showToast(editingJob ? 'Saved quote updated' : 'Job saved', 'success');
      editingJob = null;
      renderQuote(q, labourDays, quoteInputs);
      await loadJobs();
    } catch (e) {
      showToast(editingJob ? 'Could not update saved quote' : 'Could not save job', 'error');
    }
  });

  document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
    editingJob = null;
    renderQuote(q, labourDays, quoteInputs);
  });

  document.getElementById('btn-print-quote')?.addEventListener('click', () => window.print());
}

/**
 * Start the spirit level if the device allows it without a user gesture.
 * iOS requires requestPermission() to be called from a tap, so the
 * "Start level" button remains the fallback there.
 */
async function ensureLevelRunning() {
  const btn = document.getElementById('btn-start-level');
  if (btn?.dataset.running === 'true') return;

  const granted = await window.Sensors.requestOrientationPermission();
  if (!granted) {
    setLevelRunningUI(false);
    return;
  }
  window.Sensors.startLevel();
  setLevelRunningUI(true);
}

/** Reflect the level sensor's running state on the button */
function setLevelRunningUI(running) {
  const btn = document.getElementById('btn-start-level');
  if (!btn) return;
  btn.dataset.running = String(running);
  btn.textContent = running ? 'Level running' : 'Start level';
  btn.disabled = running;
}

/* ------------------------------------------------------------------ */
/* Tools tab - digital spirit level + weather                          */
/* ------------------------------------------------------------------ */

function initToolsTab() {
  const btnStart = document.getElementById('btn-start-level');
  const btnCalibrate = document.getElementById('btn-calibrate');
  const btnVibe = document.getElementById('btn-toggle-vibe');
  const btnAudio = document.getElementById('btn-toggle-audio');
  const btnWeather = document.getElementById('btn-weather');

  btnStart?.addEventListener('click', async () => {
    const granted = await window.Sensors.requestOrientationPermission();
    if (!granted) {
      showToast('Motion sensor permission denied', 'error');
      return;
    }
    window.Sensors.startLevel();
    setLevelRunningUI(true);
    showToast('Spirit level active', 'success');
  });

  btnCalibrate?.addEventListener('click', () => window.Sensors.calibrateLevel());

  let vibeOn = false;
  btnVibe?.addEventListener('click', () => {
    vibeOn = !vibeOn;
    window.Sensors.toggleVibration(vibeOn);
    btnVibe.textContent = `Vibrate: ${vibeOn ? 'On' : 'Off'}`;
  });

  let audioOn = false;
  btnAudio?.addEventListener('click', () => {
    audioOn = !audioOn;
    window.Sensors.toggleAudio(audioOn);
    btnAudio.textContent = `Sound: ${audioOn ? 'On' : 'Off'}`;
  });

  btnWeather?.addEventListener('click', () => loadWeather(true));
}

async function loadWeather(manual = false) {
  const banner = document.getElementById('weather-banner');
  const detail = document.getElementById('weather-detail');
  if (!banner) return;

  const weather = await window.Sensors.getLocalWeather();
  if (!weather) {
    if (manual) showToast('Could not fetch local weather', 'error');
    return;
  }

  const { label, icon } = weather.condition;
  const temp = typeof weather.tempC === 'number' ? `${Math.round(weather.tempC)}°C` : '--';
  const min = typeof weather.minTempC === 'number' ? `${Math.round(weather.minTempC)}°C` : '--';

  let severity = 'clear';
  let message = `${label} - good working conditions`;
  if (weather.frostRisk) {
    severity = 'danger';
    message = `Frost risk (min ${min}) - protect fresh work, mortar will not set`;
  } else if (weather.rainRisk) {
    severity = 'warning';
    message = 'Rain - cover fresh work and protect openings';
  } else if (weather.highWind) {
    severity = 'warning';
    message = 'High wind - secure scaffold and loose materials';
  }

  banner.className = `weather-banner ${severity}`;
  banner.innerHTML = `
    <span class="weather-icon">${icon}</span>
    <span>${escapeHtml(message)}</span>
  `;
  banner.classList.remove('hidden');

  if (detail) {
    detail.innerHTML = `
      <div class="result-grid">
        <div class="result-item">
          <div class="result-label">Now</div>
          <div class="result-value">${temp}</div>
          <div class="result-unit">${escapeHtml(label)}</div>
        </div>
        <div class="result-item">
          <div class="result-label">Overnight min</div>
          <div class="result-value">${min}</div>
          <div class="result-unit">Frost check</div>
        </div>
        <div class="result-item">
          <div class="result-label">Wind</div>
          <div class="result-value">${typeof weather.windKph === 'number' ? Math.round(weather.windKph) : '--'}</div>
          <div class="result-unit">km/h</div>
        </div>
        <div class="result-item">
          <div class="result-label">Rainfall</div>
          <div class="result-value">${typeof weather.precipitationMm === 'number' ? weather.precipitationMm.toFixed(1) : '--'}</div>
          <div class="result-unit">mm</div>
        </div>
      </div>
    `;
  }
}

/* ------------------------------------------------------------------ */
/* Gauge tab - story pole                                              */
/* ------------------------------------------------------------------ */

function initGaugeTab() {
  const form = document.getElementById('gauge-form');
  const tagGrid = document.getElementById('gauge-tags');
  const chart = document.getElementById('story-pole-chart');
  if (!form) return;

  if (tagGrid) {
    tagGrid.innerHTML = GAUGE_TAGS.map(t => `
      <button type="button" class="tag-btn" data-tag="${t}">${t}</button>
    `).join('');

    tagGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      const tag = btn.getAttribute('data-tag');
      currentGaugeTag = currentGaugeTag === tag ? null : tag;
      tagGrid.querySelectorAll('[data-tag]').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tag') === currentGaugeTag);
      });
      showToast(currentGaugeTag ? `Tap a course to tag it ${currentGaugeTag}` : 'Course tagging off');
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const targetHeightMm = parseFloat(document.getElementById('gauge-height').value);
    const brickHeightMm = parseFloat(document.getElementById('brick-height').value);
    const jointThicknessMm = parseFloat(document.getElementById('joint-thickness').value);

    if (!targetHeightMm || targetHeightMm <= 0 || !brickHeightMm || brickHeightMm <= 0) {
      showToast('Enter a valid height and brick size', 'error');
      return;
    }

    currentGauge = window.Calculators.calculateGauge({
      targetHeightMm,
      brickHeightMm,
      jointThicknessMm: jointThicknessMm > 0 ? jointThicknessMm : 10,
    });

    renderGauge(currentGauge);
  });

  chart?.addEventListener('click', (e) => {
    const row = e.target.closest('[data-course]');
    if (!row || !currentGauge) return;

    const index = parseInt(row.getAttribute('data-course'), 10);
    const course = currentGauge.courses[index];
    if (!course) return;

    if (currentGaugeTag) {
      course.tag = course.tag === currentGaugeTag ? null : currentGaugeTag;
      course.marked = !!course.tag;
    } else {
      course.marked = !course.marked;
    }
    renderGauge(currentGauge);
  });
}

function renderGauge(gauge) {
  const output = document.getElementById('gauge-output');
  const chart = document.getElementById('story-pole-chart');
  if (!chart) return;

  if (output) {
    const tolerance = gauge.jointWithinTolerance
      ? '<span class="badge badge-success">Within tolerance</span>'
      : '<span class="badge badge-warning">Outside tolerance</span>';

    output.innerHTML = `
      <div class="card-header">
        <div class="card-title">Story Pole</div>
        ${tolerance}
      </div>
      <div class="result-grid">
        <div class="result-item">
          <div class="result-label">Courses</div>
          <div class="result-value">${gauge.totalCourses}</div>
          <div class="result-unit">No. of bricks high</div>
        </div>
        <div class="result-item">
          <div class="result-label">Bed joint</div>
          <div class="result-value">${gauge.adjustedJointMm}</div>
          <div class="result-unit">mm adjusted</div>
        </div>
        <div class="result-item">
          <div class="result-label">Nominal course</div>
          <div class="result-value">${gauge.courseHeightMm}</div>
          <div class="result-unit">mm brick + joint</div>
        </div>
        <div class="result-item">
          <div class="result-label">Achieved height</div>
          <div class="result-value">${gauge.actualTotalHeightMm}</div>
          <div class="result-unit">mm target ${gauge.targetHeightMm}</div>
        </div>
      </div>
    `;
    output.classList.remove('hidden');
  }

  chart.innerHTML = gauge.courses.map((c, i) => `
    <div class="course-row${c.marked ? ' marked' : ''}" data-course="${i}">
      <span class="course-number">Course ${c.number}</span>
      <span class="course-height">${c.topHeightMm} mm</span>
      ${c.tag ? `<span class="course-tag">${escapeHtml(c.tag)}</span>` : ''}
    </div>
  `).join('');
}

/* ------------------------------------------------------------------ */
/* Photos tab                                                          */
/* ------------------------------------------------------------------ */

function initPhotoTab() {
  const tagGrid = document.getElementById('photo-tags');
  const btnStart = document.getElementById('btn-start-camera');
  const btnTake = document.getElementById('btn-take-photo');
  const video = document.getElementById('camera-view');
  const noteInput = document.getElementById('photo-note');
  const viewer = document.getElementById('photo-viewer');
  const viewerStage = viewer?.querySelector('.photo-viewer-stage');

  if (tagGrid) {
    tagGrid.innerHTML = PHOTO_TAGS.map(t => `
      <button type="button" class="tag-btn${t === currentTag ? ' active' : ''}" data-tag="${t}">${t}</button>
    `).join('');

    tagGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      currentTag = btn.getAttribute('data-tag');
      tagGrid.querySelectorAll('[data-tag]').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tag') === currentTag);
      });
    });
  }

  btnStart?.addEventListener('click', async () => {
    await window.Sensors.initCamera();
    if (video && video.srcObject) {
      video.classList.remove('hidden');
      btnTake?.classList.remove('hidden');
      btnStart.textContent = 'Camera on';
    }
  });

  btnTake?.addEventListener('click', async () => {
    const data = window.Sensors.takePhoto(currentTag);
    if (!data) {
      showToast('No camera image available', 'error');
      return;
    }
    try {
      await window.DB.savePhoto({
        data,
        tag: currentTag,
        note: noteInput?.value.trim() || '',
        date: new Date().toISOString(),
      });
      if (noteInput) noteInput.value = '';
      showToast('Photo saved', 'success');
      await loadPhotos();
    } catch (e) {
      showToast('Could not save photo', 'error');
    }
  });

  document.getElementById('btn-close-photo-viewer')?.addEventListener('click', closePhotoViewer);
  document.getElementById('btn-photo-prev')?.addEventListener('click', () => showGalleryPhoto(currentGalleryIndex - 1));
  document.getElementById('btn-photo-next')?.addEventListener('click', () => showGalleryPhoto(currentGalleryIndex + 1));
  viewer?.addEventListener('click', (event) => {
    if (event.target === viewer) closePhotoViewer();
  });
  document.addEventListener('keydown', (event) => {
    if (!viewer || viewer.classList.contains('hidden')) return;
    if (event.key === 'Escape') closePhotoViewer();
    if (event.key === 'ArrowLeft') showGalleryPhoto(currentGalleryIndex - 1);
    if (event.key === 'ArrowRight') showGalleryPhoto(currentGalleryIndex + 1);
  });

  let touchStartX = null;
  viewerStage?.addEventListener('touchstart', event => {
    touchStartX = event.changedTouches[0]?.clientX ?? null;
  }, { passive: true });
  viewerStage?.addEventListener('touchend', event => {
    const endX = event.changedTouches[0]?.clientX;
    if (touchStartX === null || endX === undefined) return;
    const distance = endX - touchStartX;
    if (Math.abs(distance) > 50) {
      showGalleryPhoto(currentGalleryIndex + (distance < 0 ? 1 : -1));
    }
    touchStartX = null;
  }, { passive: true });
}

async function loadPhotos() {
  const grid = document.getElementById('photo-grid');
  if (!grid) return;

  let photos = [];
  try {
    photos = await window.DB.getPhotos();
  } catch (e) {
    console.error('[App] Failed to load photos:', e);
  }

  if (photos.length === 0) {
    galleryPhotos = [];
    grid.innerHTML = '<p class="text-muted text-center" style="grid-column:1/-1;">No photos stored yet.</p>';
    return;
  }

  // Newest first
  photos.sort((a, b) => new Date(b.date) - new Date(a.date));
  galleryPhotos = photos;

  grid.innerHTML = photos.map(p => `
    <div class="photo-thumb" data-id="${escapeHtml(p.id)}">
      <button type="button" class="photo-thumb-open" data-open-photo="${escapeHtml(p.id)}" aria-label="View photo ${escapeHtml(p.note || p.tag || '')}">
        <img src="${p.data}" alt="${escapeHtml(p.note || p.tag || 'Site photo')}" />
        <span class="photo-thumb-label">${escapeHtml(p.note || p.tag || 'Photo')}<small>${new Date(p.date).toLocaleString('en-GB')}</small></span>
      </button>
      <button type="button" class="btn btn-danger btn-sm" style="position:absolute;top:4px;right:4px;" data-delete="${escapeHtml(p.id)}">✕</button>
    </div>
  `).join('');

  grid.querySelectorAll('[data-open-photo]').forEach(button => {
    button.addEventListener('click', () => {
      galleryReturnFocus = button;
      currentGalleryIndex = galleryPhotos.findIndex(photo => photo.id === button.getAttribute('data-open-photo'));
      showGalleryPhoto(currentGalleryIndex);
      document.getElementById('photo-viewer').classList.remove('hidden');
      document.getElementById('btn-close-photo-viewer').focus();
    });
  });

  grid.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-delete');
      try {
        await window.DB.deletePhoto(id);
        showToast('Photo deleted', 'success');
        loadPhotos();
      } catch (err) {
        showToast('Could not delete photo', 'error');
      }
    });
  });
}

function showGalleryPhoto(index) {
  if (!galleryPhotos.length) return;
  currentGalleryIndex = Math.max(0, Math.min(index, galleryPhotos.length - 1));
  const photo = galleryPhotos[currentGalleryIndex];
  const image = document.getElementById('photo-viewer-image');
  const count = document.getElementById('photo-viewer-count');
  const caption = document.getElementById('photo-viewer-caption');
  const previous = document.getElementById('btn-photo-prev');
  const next = document.getElementById('btn-photo-next');
  if (!image || !count || !caption || !previous || !next) return;

  image.src = photo.data;
  image.alt = photo.note || photo.tag || 'Site photo';
  count.textContent = `Photo ${currentGalleryIndex + 1} of ${galleryPhotos.length}`;
  caption.innerHTML = `
    <strong>${escapeHtml(photo.note || photo.tag || 'Site photo')}</strong>
    <span>${new Date(photo.date).toLocaleString('en-GB')}${photo.tag ? ` · ${escapeHtml(photo.tag)}` : ''}</span>
  `;
  previous.disabled = currentGalleryIndex === 0;
  next.disabled = currentGalleryIndex === galleryPhotos.length - 1;
}

function closePhotoViewer() {
  const viewer = document.getElementById('photo-viewer');
  if (!viewer) return;
  viewer.classList.add('hidden');
  document.getElementById('photo-viewer-image').removeAttribute('src');
  galleryReturnFocus?.focus();
  galleryReturnFocus = null;
}

/* ------------------------------------------------------------------ */
/* Jobs tab - jobs, daywork, backup                                    */
/* ------------------------------------------------------------------ */

function initJobsTab() {
  const dayworkForm = document.getElementById('daywork-form');
  const dateInput = document.getElementById('daywork-date');
  const btnExport = document.getElementById('btn-export');
  const btnImport = document.getElementById('btn-import');
  const importFile = document.getElementById('import-file');

  if (dateInput) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  dayworkForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const desc = document.getElementById('daywork-desc').value.trim();
    const cost = parseFloat(document.getElementById('daywork-cost').value);
    const date = document.getElementById('daywork-date').value;

    if (!desc || Number.isNaN(cost)) {
      showToast('Enter a description and cost', 'error');
      return;
    }

    try {
      await window.DB.saveDaywork({
        desc,
        cost,
        date: date ? new Date(date).toISOString() : new Date().toISOString(),
      });
      dayworkForm.reset();
      if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
      showToast('Daywork logged', 'success');
      loadDaywork();
    } catch (err) {
      showToast('Could not save daywork', 'error');
    }
  });

  btnExport?.addEventListener('click', async () => {
    try {
      const data = await window.DB.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `brickmate-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Data exported', 'success');
    } catch (e) {
      showToast('Export failed', 'error');
    }
  });

  btnImport?.addEventListener('click', () => importFile?.click());

  importFile?.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!window.confirm('Importing will replace all current data. Continue?')) return;
      const result = await window.DB.importAll(data);
      showToast(`Imported ${result.counts.jobs} job(s), ${result.counts.photos} photo(s)`, 'success');
      await Promise.all([loadJobs(), loadPhotos(), loadDaywork()]);
    } catch (err) {
      console.error('[App] Import failed:', err);
      showToast('Import failed - invalid backup file', 'error');
    } finally {
      importFile.value = '';
    }
  });
}

async function initSettingsTab() {
  const form = document.getElementById('settings-form');
  const resetButton = document.getElementById('btn-reset-rates');
  if (!form) return;

  const saved = await window.DB.getSetting('rateCard', null);
  if (saved && typeof saved === 'object') {
    rateCard = { ...DEFAULT_RATE_CARD, ...saved };
  }
  populateSettingsForm();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const next = {};
    form.querySelectorAll('input[type="number"]').forEach(input => {
      const value = parseFloat(input.value);
      if (input.value === '' || Number.isNaN(value) || value < 0) {
        input.setCustomValidity('Enter a number of zero or more');
        input.reportValidity();
        return;
      }
      input.setCustomValidity('');
    });

    if (!form.checkValidity()) return;

    const fields = {
      brickCost: 'rate-brick-cost', brickSell: 'rate-brick-sell',
      blockCost: 'rate-block-cost', blockSell: 'rate-block-sell',
      cementBagCost: 'rate-cement-cost', cementBagSell: 'rate-cement-sell',
      sandBagCost: 'rate-sand-cost', sandBagSell: 'rate-sand-sell',
      tieCost: 'rate-tie-cost', tieSell: 'rate-tie-sell',
      dpcRollCost: 'rate-dpc-cost', dpcRollSell: 'rate-dpc-sell',
      brickProductivityRate: 'brick-productivity-rate',
      blockProductivityRate: 'block-productivity-rate',
      workdayHours: 'workday-hours',
      labourDayCost: 'rate-labour-cost', labourDaySell: 'rate-labour-sell',
      vatPercent: 'rate-vat',
    };
    for (const [key, id] of Object.entries(fields)) {
      next[key] = parseFloat(document.getElementById(id).value);
    }
    next.brickProductivityUnit = document.getElementById('brick-productivity-unit').value;
    next.blockProductivityUnit = document.getElementById('block-productivity-unit').value;

    try {
      await window.DB.setSetting('rateCard', next);
      rateCard = next;
      showToast('Settings saved', 'success');
    } catch (e) {
      showToast('Could not save settings', 'error');
    }
  });

  resetButton?.addEventListener('click', async () => {
    if (!window.confirm('Reset all cost and price settings to defaults?')) return;
    try {
      await window.DB.setSetting('rateCard', { ...DEFAULT_RATE_CARD });
      rateCard = { ...DEFAULT_RATE_CARD };
      populateSettingsForm();
      showToast('Settings reset to defaults', 'success');
    } catch (e) {
      showToast('Could not reset settings', 'error');
    }
  });
}

function populateSettingsForm() {
  const fields = {
    brickCost: 'rate-brick-cost', brickSell: 'rate-brick-sell',
    blockCost: 'rate-block-cost', blockSell: 'rate-block-sell',
    cementBagCost: 'rate-cement-cost', cementBagSell: 'rate-cement-sell',
    sandBagCost: 'rate-sand-cost', sandBagSell: 'rate-sand-sell',
    tieCost: 'rate-tie-cost', tieSell: 'rate-tie-sell',
    dpcRollCost: 'rate-dpc-cost', dpcRollSell: 'rate-dpc-sell',
    brickProductivityRate: 'brick-productivity-rate',
    blockProductivityRate: 'block-productivity-rate',
    workdayHours: 'workday-hours',
    labourDayCost: 'rate-labour-cost', labourDaySell: 'rate-labour-sell',
    vatPercent: 'rate-vat',
  };
  for (const [key, id] of Object.entries(fields)) {
    const input = document.getElementById(id);
    if (input) input.value = Number(rateCard[key] ?? 0).toFixed(key === 'vatPercent' ? 1 : 2);
  }
  document.getElementById('brick-productivity-unit').value = rateCard.brickProductivityUnit;
  document.getElementById('block-productivity-unit').value = rateCard.blockProductivityUnit;
}

async function loadJobs() {
  const list = document.getElementById('jobs-list');
  if (!list) return;

  let jobs = [];
  try {
    jobs = await window.DB.getJobs();
  } catch (e) {
    console.error('[App] Failed to load jobs:', e);
  }

  if (jobs.length === 0) {
    list.innerHTML = '<p class="text-muted">No saved jobs. Generate a quote and choose "Save as Job".</p>';
    return;
  }

  jobs.sort((a, b) => new Date(b.date) - new Date(a.date));

  list.innerHTML = jobs.map(job => {
    const d = job.details || {};
    const netArea = Number(d.netAreaM2);
    const areaLabel = d.netAreaM2 == null || d.netAreaM2 === '' || !Number.isFinite(netArea)
      ? '--'
      : netArea.toFixed(1);
    const meta = [
      `${areaLabel} m²`,
      `${d.bricks ?? '--'} bricks`,
      d.labourDays ? `${d.labourDays} day(s)` : null,
    ].filter(Boolean).join(' - ');

    return `
      <div class="job-card" data-id="${escapeHtml(job.id)}">
        <div class="job-card-header">
          <button type="button" class="job-open" data-open-job="${escapeHtml(job.id)}" aria-label="Open and edit ${escapeHtml(job.name)} quote">
            <div class="job-name">${escapeHtml(job.name)}</div>
            <div class="job-meta">${new Date(job.date).toLocaleDateString('en-GB')} - ${escapeHtml(meta)}</div>
            <div class="job-open-hint">Open / edit quote</div>
          </button>
          <button type="button" class="btn btn-danger btn-sm" data-delete-job="${escapeHtml(job.id)}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('[data-open-job]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-open-job');
      try {
        const job = (await window.DB.getJobs()).find(item => item.id === id);
        if (!job) {
          showToast('Saved quote could not be found', 'error');
          await loadJobs();
          return;
        }

        const details = job.details || {};
        const savedInputs = details.quoteInputs;
        const legacyDimensions = !savedInputs;
        const quoteInputs = savedInputs || {
          lengthM: Number(details.netAreaM2 || 0),
          heightM: 1,
          openingsM2: 0,
          wastagePct: Number(details.wastagePct ?? 7.5),
          mortarMix: details.mortarMix || '4:1',
          preset: details.preset || 'half-brick',
        };

        editingJob = {
          id: job.id,
          name: job.name,
          date: job.date,
          createdAt: job.createdAt,
          legacyDimensions,
        };

        document.getElementById('wall-length').value = quoteInputs.lengthM;
        document.getElementById('wall-height').value = quoteInputs.heightM;
        document.getElementById('openings').value = quoteInputs.openingsM2;
        document.getElementById('wastage').value = quoteInputs.wastagePct;
        document.getElementById('mortar-ratio').value = quoteInputs.mortarMix;
        document.getElementById('quote-job-title').value = job.name;
        currentPreset = quoteInputs.preset;
        document.querySelectorAll('#presets [data-preset]').forEach(presetButton => {
          presetButton.classList.toggle('active', presetButton.getAttribute('data-preset') === currentPreset);
        });

        const quote = window.Calculators.calculateQuote(quoteInputs);
        const labourDays = estimateQuoteLabour(quote);
        renderQuote(quote, labourDays, quoteInputs);
        document.querySelector('.nav-tab[data-tab="tab-quote"]')?.click();
        document.getElementById('quote-output').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {
        console.error('[App] Failed to open saved quote:', e);
        showToast('Could not open saved quote', 'error');
      }
    });
  });

  list.querySelectorAll('[data-delete-job]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-job');
      try {
        await window.DB.deleteJob(id);
        showToast('Job deleted', 'success');
        loadJobs();
      } catch (e) {
        showToast('Could not delete job', 'error');
      }
    });
  });
}

async function loadDaywork() {
  const list = document.getElementById('daywork-list');
  if (!list) return;

  let entries = [];
  try {
    entries = await window.DB.getDaywork();
  } catch (e) {
    console.error('[App] Failed to load daywork:', e);
  }

  if (entries.length === 0) {
    list.innerHTML = '<p class="text-muted">No daywork logged yet.</p>';
    return;
  }

  entries.sort((a, b) => new Date(b.date) - new Date(a.date));

  list.innerHTML = entries.map(entry => `
    <div class="daywork-entry" data-id="${escapeHtml(entry.id)}">
      <div class="flex items-center justify-between">
        <div>
          <div class="daywork-desc">${escapeHtml(entry.desc)}</div>
          <div class="daywork-meta">${new Date(entry.date).toLocaleDateString('en-GB')}</div>
        </div>
        <div class="job-value">£${Number(entry.cost).toFixed(2)}</div>
        <button type="button" class="btn btn-danger btn-sm" data-delete-daywork="${escapeHtml(entry.id)}">✕</button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('[data-delete-daywork]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-daywork');
      try {
        await window.DB.deleteDaywork(id);
        showToast('Entry deleted', 'success');
        loadDaywork();
      } catch (e) {
        showToast('Could not delete entry', 'error');
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

/**
 * Escape user supplied text before inserting it into the DOM.
 * Uses unicode escapes so the replacements survive any file transport.
 */
function escapeHtml(value) {
  const HTML_ESCAPES = {
    '&': '\u0026',
    '<': '\u003C',
    '>': '\u003E',
    '"': '\u0022',
    "'": '\u0027',
  };
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Show a transient toast message */
function showToast(message, type = 'info') {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 5000);
}
