/**
 * BrickMate UK - IndexedDB Wrapper
 * Manages jobs, watermarked photos, daywork logs, and rate card.
 * Falls back to localStorage for simple settings if IDB unavailable.
 */

const DB_NAME = 'brickmate_db';
const DB_VERSION = 1;

let dbInstance = null;

/**
 * Open / create the IndexedDB database.
 */
function openDB() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('jobs')) {
        const jobStore = db.createObjectStore('jobs', { keyPath: 'id' });
        jobStore.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('photos')) {
        const photoStore = db.createObjectStore('photos', { keyPath: 'id' });
        photoStore.createIndex('jobId', 'jobId', { unique: false });
        photoStore.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('daywork')) {
        const dayworkStore = db.createObjectStore('daywork', { keyPath: 'id' });
        dayworkStore.createIndex('jobId', 'jobId', { unique: false });
        dayworkStore.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };
    request.onerror = (event) => {
      console.error('[DB] Error opening database:', event.target.error);
      reject(event.target.error);
    };
    request.onblocked = () => {
      reject(new Error('Database upgrade blocked by another open tab'));
    };
  });
}

/**
 * Generic helper to perform a transaction.
 */
/**
 * Generic helper to perform a transaction.
 */
async function withStore(storeName, mode, operation) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = operation(store);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}

// --- Jobs ---

async function saveJob(job) {
  job.id = job.id || `job_${Date.now()}`;
  job.date = job.date || new Date().toISOString();
  await withStore('jobs', 'readwrite', (store) => store.put(job));
  return job;
}

async function getJobs() {
  return new Promise((resolve, reject) => {
    openDB().then((db) => {
      const tx = db.transaction('jobs', 'readonly');
      const store = tx.objectStore('jobs');
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  });
}

async function deleteJob(id) {
  await withStore('jobs', 'readwrite', (store) => store.delete(id));
}

// --- Photos ---

async function savePhoto(photo) {
  photo.id = photo.id || `photo_${Date.now()}`;
  photo.date = photo.date || new Date().toISOString();
  await withStore('photos', 'readwrite', (store) => store.put(photo));
  return photo;
}

async function getPhotos(jobId = null) {
  return new Promise((resolve, reject) => {
    openDB().then((db) => {
      const tx = db.transaction('photos', 'readonly');
      const store = tx.objectStore('photos');
      const request = jobId ? store.index('jobId').getAll(jobId) : store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  });
}

async function deletePhoto(id) {
  await withStore('photos', 'readwrite', (store) => store.delete(id));
}

// --- Daywork ---

async function saveDaywork(entry) {
  entry.id = entry.id || `daywork_${Date.now()}`;
  entry.date = entry.date || new Date().toISOString();
  await withStore('daywork', 'readwrite', (store) => store.put(entry));
  return entry;
}

async function getDaywork(jobId = null) {
  return new Promise((resolve, reject) => {
    openDB().then((db) => {
      const tx = db.transaction('daywork', 'readonly');
      const store = tx.objectStore('daywork');
      const request = jobId ? store.index('jobId').getAll(jobId) : store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  });
}

async function deleteDaywork(id) {
  await withStore('daywork', 'readwrite', (store) => store.delete(id));
}

// --- Settings ---

/** localStorage key prefix for the settings fallback */
const SETTINGS_PREFIX = 'brickmate_setting_';

/**
 * Read a setting. Falls back to localStorage if IndexedDB is unavailable.
 */
async function getSetting(key, fallback = null) {
  try {
    const db = await openDB();
    const value = await new Promise((resolve, reject) => {
      const tx = db.transaction('settings', 'readonly');
      const store = tx.objectStore('settings');
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return value ? value.value : fallback;
  } catch (e) {
    try {
      const raw = localStorage.getItem(SETTINGS_PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }
}

/**
 * Write a setting. Falls back to localStorage if IndexedDB is unavailable.
 */
async function setSetting(key, value) {
  try {
    await withStore('settings', 'readwrite', (store) => store.put({ key, value }));
  } catch (e) {
    try {
      localStorage.setItem(SETTINGS_PREFIX + key, JSON.stringify(value));
    } catch (err) {
      console.error('[DB] Unable to persist setting:', key, err);
    }
  }
}

// --- Export / Import / Clear ---

async function exportAll() {
  const [jobs, photos, daywork, settings] = await Promise.all([
    getJobs(),
    getPhotos(),
    getDaywork(),
    getSetting('rateCard', {}),
  ]);

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    jobs,
    photos,
    daywork,
    settings,
  };
}

async function importAll(data) {
  if (!data || !data.version) {
    throw new Error('Invalid backup format');
  }

  await Promise.all([
    withStore('jobs', 'readwrite', (store) => store.clear()),
    withStore('photos', 'readwrite', (store) => store.clear()),
    withStore('daywork', 'readwrite', (store) => store.clear()),
    withStore('settings', 'readwrite', (store) => store.clear()),
  ]);

  for (const job of data.jobs || []) {
    await saveJob(job);
  }

  for (const photo of data.photos || []) {
    await savePhoto(photo);
  }

  for (const entry of data.daywork || []) {
    await saveDaywork(entry);
  }

  if (data.settings) {
    await setSetting('rateCard', data.settings);
  }

  return { success: true, counts: { jobs: data.jobs?.length || 0, photos: data.photos?.length || 0, daywork: data.daywork?.length || 0 } };
}

async function clearAll() {
  await Promise.all([
    withStore('jobs', 'readwrite', (store) => store.clear()),
    withStore('photos', 'readwrite', (store) => store.clear()),
    withStore('daywork', 'readwrite', (store) => store.clear()),
    withStore('settings', 'readwrite', (store) => store.clear()),
  ]);
  localStorage.clear();
}

window.DB = {
  openDB,
  saveJob, getJobs, deleteJob,
  savePhoto, getPhotos, deletePhoto,
  saveDaywork, getDaywork, deleteDaywork,
  getSetting, setSetting,
  exportAll, importAll, clearAll,
};