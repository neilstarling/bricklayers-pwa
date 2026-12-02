/**
 * BrickMate UK - Device Sensors & Hardware
 * Spirit Level, Camera, Geolocation, Weather
 */

// --- Spirit Level (DeviceOrientation) ---

let levelCalibration = { gamma: 0 };
let lastOrientation = { beta: 0, gamma: 0 };
let levelActive = false;
let vibrateEnabled = false;
let audioEnabled = false;
let cameraStream = null;

async function requestOrientationPermission() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const permission = await DeviceOrientationEvent.requestPermission();
      return permission === 'granted';
    } catch (e) {
      console.error('[Sensors] Orientation permission denied:', e);
      return false;
    }
  }
  return true;
}

function startLevel() {
  if (levelActive) return;
  levelActive = true;
  window.addEventListener('deviceorientation', handleOrientation);
}

function stopLevel() {
  levelActive = false;
  window.removeEventListener('deviceorientation', handleOrientation);
}

function handleOrientation(event) {
  const beta = event.beta || 0;
  const gamma = event.gamma || 0;
  // Remember the raw reading so Calibrate can use it as the new zero point
  lastOrientation = { beta, gamma };
  applyOrientation(beta, gamma);
}

/**
 * Turn a raw device reading into the calibrated pitch/roll values and paint
 * the level display.
 */
function applyOrientation(beta, gamma) {
  const levelAngle = gamma - levelCalibration.gamma;
  const betaInHalfTurn = ((beta % 180) + 180) % 180;
  const plumbAngle = ((betaInHalfTurn - 90 + 90) % 180 + 180) % 180 - 90;
  const fallPerM = Math.tan((Math.abs(levelAngle) * Math.PI) / 180) * 1000;
  if (vibrateEnabled && (Math.abs(levelAngle) < 0.5 || Math.abs(plumbAngle) < 0.5)) {
    navigator.vibrate?.(100);
  }
  if (audioEnabled && (Math.abs(levelAngle) < 0.5 || Math.abs(plumbAngle) < 0.5)) {
    playBeep();
  }
  updateLevelUI(levelAngle, plumbAngle, fallPerM);
}

function updateLevelUI(levelAngle, plumbAngle, fallPerM) {
  const levelBubble = document.getElementById('level-bubble');
  const plumbBubble = document.getElementById('plumb-bubble');
  const valueEl = document.getElementById('level-value');
  const subEl = document.getElementById('level-sub');
  const plumbValueEl = document.getElementById('plumb-value');
  const plumbSubEl = document.getElementById('plumb-sub');
  const fallEl = document.getElementById('level-fall');
  const maxOffset = 44;
  const levelOffset = Math.max(-maxOffset, Math.min(maxOffset, -levelAngle * 3));
  const plumbOffset = Math.max(-maxOffset, Math.min(maxOffset, plumbAngle * 3));
  if (levelBubble) levelBubble.style.transform = `translateX(${levelOffset}px)`;
  if (plumbBubble) plumbBubble.style.transform = `translateY(${plumbOffset}px)`;

  const isLevel = Math.abs(levelAngle) < 1;
  const isPlumb = Math.abs(plumbAngle) < 1;
  if (valueEl) {
    valueEl.textContent = `${Math.abs(levelAngle).toFixed(1)}°`;
  }
  if (subEl) subEl.textContent = isLevel ? 'Level' : 'Out of level';
  if (plumbValueEl) plumbValueEl.textContent = `${Math.abs(plumbAngle).toFixed(1)}°`;
  if (plumbSubEl) plumbSubEl.textContent = isPlumb ? 'Plumb' : 'Out of plumb';
  if (fallEl) { fallEl.textContent = `Fall: ${fallPerM.toFixed(1)} mm/m`; }
}

/**
 * Treat the current device orientation as the zero point, so a wall that is
 * out by a consistent amount can be brought back to a true reading.
 */
function calibrateLevel() {
  levelCalibration = { gamma: lastOrientation.gamma };
  applyOrientation(lastOrientation.beta, lastOrientation.gamma);
  showToast('Level vial calibrated to current position', 'success');
}

function toggleVibration(enabled) {
  vibrateEnabled = enabled;
}

function toggleAudio(enabled) {
  audioEnabled = enabled;
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.value = 0.1;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.stop(ctx.currentTime + 0.1);
  } catch (e) {}
}

// --- Camera & Capture ---

async function initCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = document.getElementById('camera-view');
    if (video) {
      video.srcObject = stream;
      cameraStream = stream;
    }
  } catch (err) {
    console.error('[Sensors] Camera error:', err);
    showToast('Camera access denied', 'error');
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
}

/**
 * Capture a still frame from the camera and stamp it with a watermark.
 * The watermark records when the photo was taken and the current tag so the
 * image can be used as dated site evidence.
 */
function takePhoto(tag = '') {
  const video = document.getElementById('camera-view');
  if (!video || !video.videoWidth || !video.videoHeight) {
    console.warn('[Sensors] No camera frame available');
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0);

  // --- Watermark ---
  const stamp = new Date().toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  const fontSize = Math.max(14, Math.round(canvas.width / 28));
  ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
  ctx.textBaseline = 'bottom';

  const label = `BrickMate UK  ${stamp}${tag ? '  ' + tag : ''}`;
  const textWidth = ctx.measureText(label).width;
  const pad = Math.round(fontSize * 0.5);
  const barHeight = fontSize + pad * 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(0, canvas.height - barHeight, Math.min(textWidth + pad * 2, canvas.width), barHeight);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, pad, canvas.height - pad);

  return canvas.toDataURL('image/jpeg', 0.85);
}

// --- Geolocation & Weather ---

async function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000, // reuse a fix from the last 5 minutes
    });
  });
}

/**
 * Fetch current local conditions from Open-Meteo (no API key required).
 * Returns null when location or network is unavailable.
 */
async function getLocalWeather() {
  try {
    const pos = await getLocation();
    const { latitude, longitude } = pos.coords;

    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', latitude.toFixed(4));
    url.searchParams.set('longitude', longitude.toFixed(4));
    url.searchParams.set('current', 'temperature_2m,precipitation,wind_speed_10m,weather_code');
    url.searchParams.set('daily', 'temperature_2m_min,temperature_2m_max');
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('forecast_days', '1');

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`Weather request failed: ${res.status}`);

    const data = await res.json();
    const current = data.current || {};
    const daily = data.daily || {};
    const tempC = current.temperature_2m;
    const minTempC = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : null;
    const maxTempC = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : null;
    const windKph = current.wind_speed_10m;
    const precipitationMm = current.precipitation;
    const code = current.weather_code;

    return {
      tempC,
      minTempC,
      maxTempC,
      windKph,
      precipitationMm,
      code,
      condition: describeWeatherCode(code),
      // Frost is the key hazard for bricklaying - mortar will not set below 2C
      frostRisk: typeof minTempC === 'number' && minTempC <= 2,
      rainRisk: typeof precipitationMm === 'number' && precipitationMm > 0.5,
      highWind: typeof windKph === 'number' && windKph > 40,
    };
  } catch (e) {
    console.warn('[Sensors] Weather unavailable:', e.message);
    return null;
  }
}

/**
 * Map a WMO weather code to a short human description and icon.
 */
function describeWeatherCode(code) {
  if (typeof code !== 'number') return { label: 'Unknown', icon: '🌡️' };
  if (code === 0) return { label: 'Clear', icon: '☀️' };
  if (code <= 3) return { label: 'Partly cloudy', icon: '⛅' };
  if (code === 45 || code === 48) return { label: 'Fog', icon: '🌫️' };
  if (code <= 57) return { label: 'Drizzle', icon: '🌦️' };
  if (code <= 67) return { label: 'Rain', icon: '🌧️' };
  if (code <= 77) return { label: 'Snow', icon: '🌨️' };
  if (code <= 82) return { label: 'Rain showers', icon: '🌦️' };
  if (code <= 86) return { label: 'Snow showers', icon: '🌨️' };
  return { label: 'Thunderstorm', icon: '⛈️' };
}

// Window export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    requestOrientationPermission,
    startLevel, stopLevel, calibrateLevel, toggleVibration, toggleAudio,
    initCamera, stopCamera, takePhoto, getLocation, getLocalWeather, describeWeatherCode
  };
} else {
  window.Sensors = {
    requestOrientationPermission,
    startLevel, stopLevel, calibrateLevel, toggleVibration, toggleAudio,
    initCamera, stopCamera, takePhoto, getLocation, getLocalWeather, describeWeatherCode
  };
}

