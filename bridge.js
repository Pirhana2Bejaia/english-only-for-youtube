// bridge.js — Le messager. Chrome sépare deux mondes :
//   - main.js vit dans la page YouTube, mais n'a pas accès au stockage de l'extension ;
//   - ce fichier a accès au stockage, mais pas aux données internes de YouTube.
// Ils se parlent donc par messages. Tout reste sur ton ordinateur.

(function () {
  'use strict';

  const DEFAULTS = { enabled: true, debug: false };
  const MAX_VIDEOS = 3000;                       // taille maximale de la mémoire
  // Sans langue parlée, on redemande après 3 jours : YouTube ajoute parfois les sous-titres plus tard.
  const TITLE_LIFETIME = 3 * 24 * 3600 * 1000;
  const VERDICTS = ['english', 'other', 'uncertain'];

  let pending = {};
  let saveTimer = null;
  let saving = Promise.resolve();

  function send(message) {
    window.postMessage({ eoy: 'to-page', ...message }, location.origin);
  }

  async function start() {
    let stored = {};
    try {
      stored = await chrome.storage.local.get({ settings: DEFAULTS, cache: {} });
    } catch (error) { /* stockage indisponible : réglages par défaut */ }
    const now = Date.now();
    const cache = {};
    for (const [id, result] of Object.entries(stored.cache || {})) {
      const isFinal = result.source === 'audio' && result.verdict !== 'uncertain';
      if (isFinal || (result.complete && now - result.time < TITLE_LIFETIME)) cache[id] = result;
    }
    send({ type: 'start', settings: { ...DEFAULTS, ...stored.settings }, cache });
  }

  // On regroupe les écritures (une par seconde au plus) pour ne pas fatiguer le disque.
  async function flush() {
    const batch = pending;
    pending = {};
    const { cache } = await chrome.storage.local.get({ cache: {} });
    for (const [id, result] of Object.entries(batch)) {
      // Un résultat tiré du titre ne remplace jamais un résultat tiré de l'audio.
      if (cache[id] && cache[id].source === 'audio' && result.source !== 'audio') continue;
      cache[id] = result;
    }
    const entries = Object.entries(cache);
    const kept = entries.length <= MAX_VIDEOS ? cache
      : Object.fromEntries(entries.sort((a, b) => b[1].time - a[1].time).slice(0, MAX_VIDEOS));
    await chrome.storage.local.set({ cache: kept });
  }

  function save(id, result) {
    // On vérifie ce qui vient de la page avant de l'enregistrer.
    if (!/^[\w-]{11}$/.test(id) || !result || !VERDICTS.includes(result.verdict)) return;
    if (!result.complete) return;   // réponse partielle : valable pour cette page seulement
    pending[id] = {
      verdict: result.verdict,
      source: result.source === 'audio' ? 'audio' : 'titre',
      reason: String(result.reason || '').slice(0, 200),
      title: result.title ? String(result.title).slice(0, 200) : null,
      autoCaptions: (Array.isArray(result.autoCaptions) ? result.autoCaptions : []).slice(0, 30).map(String),
      complete: true,
      time: Date.now()
    };
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saving = saving.then(flush).catch(() => { /* extension rechargée : sans gravité */ });
    }, 1000);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.eoy !== 'to-bridge') return;
    if (event.data.type === 'hello') start();
    if (event.data.type === 'save') save(event.data.id, event.data.result);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.settings) send({ type: 'settings', settings: { ...DEFAULTS, ...changes.settings.newValue } });
    if (changes.cache && !changes.cache.newValue) { pending = {}; send({ type: 'cache-cleared' }); }
  });

  // Si main.js a démarré avant nous, son « hello » est déjà passé : on démarre quand même.
  // (main.js ignore le deuxième message « start » s'il en reçoit deux.)
  start();
})();
