// main.js — Le chef d'orchestre : reçoit les vidéos, décide, et écrit dans la console.
// ÉTAPE A : rien n'est retiré de la page. On observe seulement.

(function () {
  'use strict';

  const Language = globalThis.EOY_Language;
  const YouTube = globalThis.EOY_YouTube;
  // Évite que nos variables traînent dans la page de YouTube.
  delete globalThis.EOY_Language;
  delete globalThis.EOY_YouTube;

  const PARALLEL_REQUESTS = 4;      // titres demandés en même temps
  const MAX_PER_MINUTE = 120;       // plafond de demandes par minute
  const MAX_ERRORS = 5;             // après 5 erreurs de suite...
  const PAUSE_MS = 5 * 60 * 1000;   // ...on arrête de demander pendant 5 minutes

  const TAG = '[English Only]';
  const LABELS = { english: 'anglais', other: 'pas anglais', uncertain: 'incertain' };

  let settings = null;              // inconnus tant que bridge.js n'a pas répondu
  const waiting = [];               // ce qui arrive avant les réglages
  const known = new Map();          // identifiant de vidéo -> résultat
  let lastPlayed = {};              // dernière vidéo lue, pour ne pas se répéter

  // ---------- Dialogue avec bridge.js (réglages et cache) ----------

  function send(message) {
    window.postMessage({ eoy: 'to-bridge', ...message }, location.origin);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.eoy !== 'to-page') return;
    const { type } = event.data;
    if (type === 'start') {
      if (settings) return;
      for (const [id, result] of Object.entries(event.data.cache || {})) {
        if (!known.has(id)) known.set(id, result);
      }
      settings = event.data.settings;
      if (settings.debug) console.info(`${TAG} prêt, ${known.size} vidéos en mémoire`);
      waiting.splice(0).forEach((task) => task());
    } else if (type === 'settings') {
      settings = event.data.settings;
      console.info(`${TAG} ${settings.enabled ? 'activé' : 'désactivé'}${settings.debug ? ', mode debug' : ''}`);
    } else if (type === 'cache-cleared') {
      known.clear();
      console.info(`${TAG} mémoire vidée`);
    }
  });

  function whenReady(task) {
    const guarded = () => {
      if (!settings.enabled) return;
      Promise.resolve().then(task).catch((error) => reportError('analyse', error));
    };
    if (settings) guarded(); else waiting.push(guarded);
  }

  function reportError(where, error) {
    console.warn(`${TAG} problème ignoré (${where}), YouTube continue normalement :`, error);
  }

  function remember(id, result) {
    known.set(id, result);
    send({ type: 'save', id, result });
  }

  // ---------- Demande des titres d'origine, avec limites ----------

  const queue = [];
  const requestTimes = [];
  const inProgress = new Map();     // évite de demander deux fois la même vidéo
  let running = 0;
  let errorsInARow = 0;
  let pausedUntil = 0;

  function askOriginalTitle(id) {
    if (!inProgress.has(id)) {
      const promise = new Promise((resolve) => queue.push({ id, resolve }));
      inProgress.set(id, promise);
      promise.then(() => inProgress.delete(id));
      runQueue();
    }
    return inProgress.get(id);
  }

  function allowedNow() {
    const now = Date.now();
    while (requestTimes.length && now - requestTimes[0] > 60000) requestTimes.shift();
    return now >= pausedUntil && requestTimes.length < MAX_PER_MINUTE;
  }

  function runQueue() {
    while (running < PARALLEL_REQUESTS && queue.length) {
      const { id, resolve } = queue.shift();
      if (!allowedNow()) { resolve({ skipped: true }); continue; }
      requestTimes.push(Date.now());
      running += 1;
      YouTube.fetchOriginalTitle(id)
        .then((result) => { errorsInARow = 0; return result; })
        .catch(() => {
          errorsInARow += 1;
          if (errorsInARow >= MAX_ERRORS) { pausedUntil = Date.now() + PAUSE_MS; errorsInARow = 0; }
          return { failed: true };
        })
        .then((result) => { running -= 1; resolve(result); runQueue(); });
    }
  }

  // ---------- Décision ----------

  // Le titre est relu à chaque fois : si language.js s'améliore, la mémoire en profite.
  function fromTitle(title, video) {
    const { verdict, reason } = Language.classifyTitle(title, title !== video.shownTitle);
    return { verdict, reason, source: 'titre', title };
  }

  async function decide(video) {
    const cached = known.get(video.id);
    if (cached && cached.source === 'audio') return { ...cached, fromCache: true };
    if (cached && cached.title) return { ...fromTitle(cached.title, video), fromCache: true };

    const answer = await askOriginalTitle(video.id);
    // Une vérification par l'audio a pu arriver pendant l'attente : elle est prioritaire.
    const meanwhile = known.get(video.id);
    if (meanwhile && meanwhile.source === 'audio') return meanwhile;

    if (!answer.title) {
      const why = answer.missing ? 'vidéo privée ou non intégrable'
        : answer.skipped ? 'limite de requêtes atteinte' : 'pas de réponse';
      return { verdict: 'uncertain', source: 'aucune', reason: `titre d'origine indisponible (${why})`, title: null };
    }
    const result = fromTitle(answer.title, video);
    remember(video.id, result);
    return result;
  }

  // Ce que l'étape B fera de la vidéo.
  function futureAction(result) {
    if (result.verdict === 'other') return 'à retirer';
    if (result.verdict === 'uncertain') return 'à garder + badge';
    return 'à garder';
  }

  async function handleList({ surface, videos }) {
    const results = await Promise.all(videos.map(decide));
    if (!settings.enabled) return;
    const count = (verdict) => results.filter((result) => result.verdict === verdict).length;
    console.info(`${TAG} ${surface} : ${videos.length} vidéos → ${count('english')} anglais, ` +
      `${count('other')} pas anglais, ${count('uncertain')} incertain`);
    if (!settings.debug) return;
    console.table(videos.map((video, index) => {
      const result = results[index];
      return {
        "titre d'origine": result.title || '?',
        'titre affiché': result.title === video.shownTitle ? '(identique)' : video.shownTitle,
        langue: LABELS[result.verdict],
        action: futureAction(result),
        pourquoi: result.reason,
        preuve: result.source + (result.fromCache ? ' (mémoire)' : ''),
        id: video.id
      };
    }));
  }

  function handlePlayer(info) {
    const previous = known.get(info.id);
    const isCurrent = info.id === YouTube.currentVideoId();
    // Ni la vidéo ouverte, ni une vidéo déjà vue dans une liste : c'est sans doute une publicité.
    if (!isCurrent && !previous) return;

    const { verdict, reason } = Language.classifySpoken(info);
    const hasProof = Boolean(info.originalAudio || info.autoCaptions.length);
    // YouTube peut envoyer plusieurs fois la même vidéo : on ne la traite qu'une fois.
    const repeated = info.id === lastPlayed.id && reason === lastPlayed.reason;
    if (hasProof && !repeated) {
      remember(info.id, { verdict, reason, source: 'audio', title: info.title || (previous && previous.title) || null });
    }
    if (repeated) return;
    lastPlayed = { id: info.id, reason };

    console.info(`${TAG} ${isCurrent ? 'lecture' : 'aperçu'} : « ${info.title || info.id} » → ${LABELS[verdict]} (${reason})`);
    if (settings.debug && info.playingAudio && info.playingAudio !== info.originalAudio) {
      console.info(`${TAG} doublage détecté : YouTube joue « ${info.playingAudio} », l'original est « ${info.originalAudio} »`);
    }
  }

  YouTube.listen({
    onList: (list) => whenReady(() => handleList(list)),
    onPlayer: (info) => whenReady(() => handlePlayer(info)),
    onError: reportError
  });
  send({ type: 'hello' });
})();
