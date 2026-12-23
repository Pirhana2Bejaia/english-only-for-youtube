// bridge.js — The messenger. Chrome keeps two worlds apart:
//   - main.js lives in the YouTube page, but cannot reach the extension's storage;
//   - this file can reach the storage, but not YouTube's internal data.
// So they talk through messages. Everything stays on your computer.

(function () {
  'use strict';

  const DEFAULTS = { enabled: true, hideUnverified: true, hideShorts: true, debug: false };
  const MAX_VIDEOS = 3000;                       // maximum size of the memory
  // Without a spoken language, ask again after 3 days: YouTube sometimes adds captions later.
  const TITLE_LIFETIME = 3 * 24 * 3600 * 1000;
  // Increase this number when the detection rules change: older results are then checked again.
  const RULES = 3;
  const LANGUAGE_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/;   // en, fil, zh-Latn...
  const VERDICTS = ['english', 'other', 'uncertain'];

  let cutOffReported = false;
  let pending = {};
  let saveTimer = null;
  let saving = Promise.resolve();

  function isUsable(result) {
    if (result.rules !== RULES) return false;
    const isFinal = result.source === 'audio' && result.verdict !== 'uncertain';
    return isFinal || (result.complete && Date.now() - result.time < TITLE_LIFETIME);
  }

  function send(message) {
    window.postMessage({ eoy: 'to-page', ...message }, location.origin);
  }

  async function start() {
    let stored = {};
    try {
      stored = await chrome.storage.local.get({ settings: DEFAULTS, cache: {} });
    } catch (error) { /* storage unavailable: use the default settings */ }
    const cache = Object.fromEntries(Object.entries(stored.cache || {}).filter(([, result]) => isUsable(result)));
    send({ type: 'start', settings: { ...DEFAULTS, ...stored.settings }, cache });
  }

  // Writes are grouped (one per second at most) to spare the disk.
  async function flush() {
    const batch = pending;
    pending = {};
    const { cache } = await chrome.storage.local.get({ cache: {} });
    for (const [id, result] of Object.entries(batch)) {
      // A result based on the title never replaces a result based on the audio.
      if (cache[id] && isUsable(cache[id]) && cache[id].source === 'audio' && result.source !== 'audio') continue;
      cache[id] = result;
    }
    const entries = Object.entries(cache);
    const kept = entries.length <= MAX_VIDEOS ? cache
      : Object.fromEntries(entries.sort((a, b) => b[1].time - a[1].time).slice(0, MAX_VIDEOS));
    await chrome.storage.local.set({ cache: kept });
  }

  function save(id, result) {
    // Check what comes from the page before saving it.
    if (!/^[\w-]{11}$/.test(id) || !result || !VERDICTS.includes(result.verdict)) return;
    if (!result.complete) return;   // partial answer: only valid for this page
    pending[id] = {
      verdict: result.verdict,
      source: result.source === 'audio' ? 'audio' : 'title',
      reason: String(result.reason || '').slice(0, 200),
      title: result.title ? String(result.title).slice(0, 200) : null,
      autoCaptions: (Array.isArray(result.autoCaptions) ? result.autoCaptions : []).slice(0, 30).map(String),
      language: LANGUAGE_CODE.test(result.language || '') ? result.language : null,
      channelId: /^UC[\w-]{22}$/.test(result.channelId || '') ? result.channelId : null,
      detected: cleanDetected(result.detected),
      descriptionLanguage: LANGUAGE_CODE.test(result.descriptionLanguage || '') ? result.descriptionLanguage : null,
      complete: true,
      rules: RULES,
      time: Date.now()
    };
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saving = saving.then(flush).catch(() => { /* extension reloaded: harmless */ });
    }, 1000);
  }

  // The browser's built-in language detector: offline, no permission needed, ~100 languages.
  // Only this file can reach it, so main.js sends us the texts.
  async function detect(text) {
    try {
      const { isReliable, languages } = await chrome.i18n.detectLanguage(String(text || '').slice(0, 600));
      return languages.length ? { language: languages[0].language, reliable: isReliable } : null;
    } catch (error) {
      return null;
    }
  }

  async function answerDetect({ key, texts }) {
    if (!Array.isArray(texts)) return;
    send({ type: 'detected', key, results: await Promise.all(texts.slice(0, 2).map(detect)) });
  }

  function cleanDetected(detected) {
    if (!detected || !LANGUAGE_CODE.test(detected.language || '')) return null;
    return { language: detected.language, reliable: Boolean(detected.reliable) };
  }

  // After an update, tabs that are already open keep running the old version until they are reloaded.
  // Chrome then cuts this file off from the extension: we tell the user instead of failing silently.
  function isCutOff() {
    return !(globalThis.chrome && chrome.runtime && chrome.runtime.id);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.eoy !== 'to-bridge') return;
    if (isCutOff()) {
      if (!cutOffReported) send({ type: 'outdated' });
      cutOffReported = true;
      return;
    }
    if (event.data.type === 'hello') start();
    if (event.data.type === 'detect') answerDetect(event.data);
    if (event.data.type === 'save') save(event.data.id, event.data.result);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.settings) send({ type: 'settings', settings: { ...DEFAULTS, ...changes.settings.newValue } });
    if (changes.cache && !changes.cache.newValue) { pending = {}; send({ type: 'cache-cleared' }); }
  });

  // If main.js started before us, its "hello" is already gone: start anyway.
  // (main.js ignores the second "start" message if it receives two.)
  start();
})();
