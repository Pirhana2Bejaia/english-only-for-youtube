// main.js — The conductor: receives the video lists and decides what to remove.

(function () {
  'use strict';

  const Language = globalThis.EOY_Language;
  const YouTube = globalThis.EOY_YouTube;
  // Do not leave our variables lying around in the YouTube page.
  delete globalThis.EOY_Language;
  delete globalThis.EOY_YouTube;
  const Ui = globalThis.EOY_Ui;
  delete globalThis.EOY_Ui;

  const PARALLEL_REQUESTS = 8;      // videos checked at the same time
  const MAX_PER_MINUTE = 200;       // maximum requests per minute
  const MAX_ROOM_WAIT_MS = 61000;   // longest wait for the limit above, when scrolling very fast
  const ROOM_MESSAGE_MS = 2000;     // explain that wait if it is longer than this
  const MAX_WAIT_MS = 4000;         // longest wait before showing a list (usually < 1 s)
  const DETECTOR_WAIT_MS = 1000;    // longest wait for the browser's language detector (usually a few ms)
  const POOR_LOAD = 4;              // fewer than 4 videos kept = a "poor" load
  const MAX_POOR_LOADS = 4;         // after 4 poor loads in a row, ask the user
  const MAX_ERRORS = 5;             // after about 5 errors...    
  const PAUSE_MS = 5 * 60 * 1000;   // ...stop asking for 5 minutes
  const REFUSED_MS = 30 * 60 * 1000; // if YouTube refuses our requests, stop for 30 minutes
  const REFUSED_KEY = 'eoy-refused-until';

  const BANNER_MS = 12000;          // the "not in English" banner goes away by itself

  const TAG = '[English Only]';
  const LABELS = { english: 'English', other: 'not English', uncertain: 'uncertain' };

  const BADGE = 'Unverified';

  let settings = null;              // unknown until bridge.js has answered
  let settingsArrived;
  const ready = new Promise((resolve) => { settingsArrived = resolve; });
  const known = new Map();          // video ID -> result
  const channels = new Map();       // channel ID -> Map(video ID -> result)
  let lastPlayed = {};              // last video played, to avoid repeating ourselves

  // ---------- Talking to bridge.js (settings and cache) ----------

  function applySettings(newSettings) {
    settings = newSettings;
    YouTube.hideShorts(settings.enabled && settings.hideShorts);
  }

  function send(message) {
    window.postMessage({ eoy: 'to-bridge', ...message }, location.origin);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.eoy !== 'to-page') return;
    const { type } = event.data;
    if (type === 'start') {
      if (settings) return;
      for (const [id, result] of Object.entries(event.data.cache || {})) {
        if (!known.has(id)) learn(id, result);
      }
      applySettings(event.data.settings);
      if (settings.debug) console.info(`${TAG} ready, ${known.size} videos in memory`);
      settingsArrived();
    } else if (type === 'detected') {
      const resolve = detections.get(event.data.key);
      if (resolve) resolve(event.data.results);
    } else if (type === 'outdated') {
      Ui.show('outdated', 'English Only was updated. Reload this page to use the new version.', 'Reload',
        () => location.reload());
    } else if (type === 'settings') {
      applySettings(event.data.settings);
      console.info(`${TAG} ${settings.enabled ? 'on' : 'off'}${settings.debug ? ', debug mode' : ''}`);
    } else if (type === 'cache-cleared') {
      known.clear();
      channels.clear();
      console.info(`${TAG} memory cleared`);
    }
  });

  function reportError(where, error) {
    console.warn(`${TAG} problem ignored (${where}), YouTube keeps working normally:`, error);
  }

  function learn(id, result) {
    known.set(id, result);
    if (!result.channelId) return;
    if (!channels.has(result.channelId)) channels.set(result.channelId, new Map());
    channels.get(result.channelId).set(id, result);
  }

  function remember(id, result) {
    learn(id, result);
    send({ type: 'save', id, result });
  }

  // ---------- Browser's language detector (through bridge.js) ----------

  const detections = new Map();       // questions waiting for an answer
  const detectedTitles = new Map();   // playlist title -> answer
  let lastDetection = 0;

  // Without an answer (extension just updated, for example), we do without the detector.
  function detectTexts(...texts) {
    lastDetection += 1;
    const key = lastDetection;
    const answered = new Promise((resolve) => {
      detections.set(key, resolve);
      setTimeout(resolve, DETECTOR_WAIT_MS, []);
      send({ type: 'detect', key, texts });
    });
    return answered.then((results) => { detections.delete(key); return Array.isArray(results) ? results : []; });
  }

  async function addDetection(info) {
    const [title, description] = await detectTexts(info.title, info.description);
    return { ...info, detected: title || null,
      descriptionLanguage: Language.detectLanguage(info.description, description) };
  }

  // ---------- Asking for the language and title, within limits ----------

  const queue = [];
  const requestTimes = [];
  const inProgress = new Map();     // avoids asking twice for the same video
  let running = 0;
  // The refusal is remembered for this tab, so that reloading the page does not start again.
  function readRefusal() {
    try { return Number(sessionStorage.getItem(REFUSED_KEY)) || 0; } catch (error) { return 0; }
  }

  function pauseAfterRefusal(source) {
    if (Date.now() < source.pausedUntil) return;   // several answers arrive together: say it once
    source.pausedUntil = Date.now() + REFUSED_MS;
    try { sessionStorage.setItem(REFUSED_KEY, source.pausedUntil); } catch (error) { /* this page only */ }
    console.info(`${TAG} YouTube refuses more language checks for now: using titles only for 30 minutes`);
  }

  // One error counter per source: if one is down, the other keeps going.
  const sources = [
    { ask: YouTube.fetchDetails, errors: 0, pausedUntil: readRefusal() },
    { ask: YouTube.fetchOriginalTitle, errors: 0, pausedUntil: 0 }
  ];

  function askDetails(id) {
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
    return requestTimes.length < MAX_PER_MINUTE;
  }

  // When the limit is reached, the next videos could not be checked, and would be hidden for nothing.
  // So the next list waits a little: YouTube shows its loading circle meanwhile.
  async function waitForRoom(videos) {
    const needed = Math.min(MAX_PER_MINUTE, videos.filter((video) => !recall(video)).length);
    const start = Date.now();
    let explained = false;
    const canAsk = () => sources.some((source) => Date.now() >= source.pausedUntil);
    while (needed && settings.enabled && canAsk() && Date.now() - start < MAX_ROOM_WAIT_MS) {
      allowedNow();   // forgets the requests older than a minute
      if (requestTimes.length + needed <= MAX_PER_MINUTE) break;
      if (!explained && Date.now() - start > ROOM_MESSAGE_MS) {
        explained = true;
        Ui.show('room', 'That was fast! Checking the next videos, one moment...');
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (explained) Ui.hide('room');
  }

  async function askSources(id) {
    for (const source of sources) {
      if (Date.now() < source.pausedUntil) continue;
      if (!allowedNow()) return { skipped: true };
      requestTimes.push(Date.now());
      try {
        const result = await source.ask(id);
        source.errors = Math.max(0, source.errors - 1);
        return result;
      } catch (error) {
        if (error.refused) { pauseAfterRefusal(source); continue; }
        source.errors += 1;
        if (source.errors >= MAX_ERRORS) {
          source.errors = 0;
          source.pausedUntil = Date.now() + PAUSE_MS;
          reportError('too many errors, pausing for 5 minutes', error);
        }
      }
    }
    return { failed: true };
  }

  function runQueue() {
    while (running < PARALLEL_REQUESTS && queue.length) {
      const { id, resolve } = queue.shift();
      running += 1;
      askSources(id).then((result) => { running -= 1; resolve(result); runQueue(); });
    }
  }

  // ---------- Decision ----------

  function judge(info, video) {
    const isTranslated = video && video.shownTitle && info.title.trim() !== video.shownTitle.trim();
    const translated = Boolean(video && (video.dubbed || isTranslated));
    const { verdict, reason, source, language } = Language.classifyVideo({ ...info, translated });
    return { verdict, reason, source, language, title: info.title, autoCaptions: info.autoCaptions || [],
      detected: info.detected || null, descriptionLanguage: info.descriptionLanguage || null };
  }

  function judgeCollection(item, firstVideo) {
    return { ...Language.classifyCollection(item.shownTitle, firstVideo, detectedTitles.get(item.shownTitle)),
      title: item.shownTitle, fromCache: firstVideo.fromCache };
  }

  // An "audio" result is final. A "title" result is computed again every time:
  // when language.js improves, the memory benefits too.
  function recall(item) {
    if (item.isCollection) {
      const firstVideo = item.firstVideoId && recall({ id: item.firstVideoId });
      return firstVideo && detectedTitles.has(item.shownTitle) ? judgeCollection(item, firstVideo) : null;
    }
    const cached = known.get(item.id);
    if (!cached) return null;
    if (cached.source === 'audio' || !cached.title) return { ...cached, fromCache: true };
    const { title, autoCaptions, detected, descriptionLanguage } = cached;
    return { ...cached, ...judge({ title, autoCaptions, detected, descriptionLanguage }, item), fromCache: true };
  }

  async function decide(item) {
    const cached = recall(item);
    if (cached) return cached;
    if (item.isCollection) {
      const [detected] = await detectTexts(item.shownTitle);
      detectedTitles.set(item.shownTitle, detected || null);
      const firstVideo = item.firstVideoId ? await decide({ id: item.firstVideoId })
        : { verdict: 'uncertain', source: 'none', reason: 'unknown' };
      return judgeCollection(item, firstVideo);
    }

    const answered = await askDetails(item.id);
    const info = answered.title ? await addDetection(answered) : answered;
    // The video may have been played while we waited: that result is just as good.
    const meanwhile = recall(item);
    if (meanwhile) return meanwhile;

    if (!info.title) {
      const why = info.missing ? 'private or non-embeddable video'
        : info.skipped ? 'request limit reached' : 'no answer';
      return { verdict: 'uncertain', source: 'none', reason: `language and title unavailable (${why})`, title: null };
    }
    const result = judge(info, item);
    remember(item.id, { ...result, channelId: item.channelId || info.channelId, complete: Boolean(info.complete) });
    return result;
  }

  // Last word: the other videos of the channel can settle a doubt.
  function finalize(item, result) {
    if (item.isCollection || !item.channelId) return result;
    const saved = known.get(item.id);
    if (saved && !saved.channelId) learn(item.id, { ...saved, channelId: item.channelId });
    const votes = { english: 0, other: 0 };
    for (const [id, { verdict, source }] of channels.get(item.channelId) || []) {
      if (id !== item.id && verdict in votes) votes[verdict] += source === 'audio' ? 2 : 1;
    }
    return Language.applyChannel(result, votes);
  }

  function toDecision(item, result) {
    const isTranslated = !item.isCollection && result.title && result.title.trim() !== item.shownTitle.trim();
    return { action: toAction(result), title: isTranslated ? result.title : null };
  }

  function toAction(result) {
    if (result.verdict === 'uncertain') return settings.hideUnverified ? 'remove' : 'badge';
    return result.verdict === 'english' ? 'keep' : 'remove';
  }

  function knownActions(videos) {
    const actions = new Map();
    for (const video of videos) {
      const result = recall(video);
      if (result) actions.set(video.id, toDecision(video, finalize(video, result)));
    }
    return actions;
  }

  // ---------- Loading limit ----------
  // When almost everything is removed, YouTube loads more by itself, again and again.
  // After 4 poor loads, hold the answer until the user clicks "Keep looking".

  let bannerTimer = null;
  let poorLoads = 0;
  const releases = [];   // lists on hold (there may be several at once)

  function resetLimit() {
    poorLoads = 0;
    for (const release of releases.splice(0)) release();
    Ui.hide('continue');
  }

  async function holdIfNeeded(kept, isContinuation) {
    if (!isContinuation) return;
    poorLoads = kept < POOR_LOAD ? poorLoads + 1 : 0;
    if (poorLoads < MAX_POOR_LOADS) return;
    console.info(`${TAG} paused after ${MAX_POOR_LOADS} almost empty loads`);
    await new Promise((resolve) => {
      releases.push(resolve);
      Ui.show('continue', 'Few English videos around here.', 'Keep looking', resetLimit);
    });
  }

  // The end of the home page comes sooner than usual, because many videos were removed on the way.
  function handleHomeEnd(isVisible) {
    if (!isVisible) { Ui.hide('end'); return; }
    Ui.show('end', 'YouTube has no more suggestions for now.', 'Get new ones', () => location.assign('/'));
  }

  // ---------- Lists ----------

  function report(surface, videos, results, duration) {
    const count = (verdict) => results.filter((result) => result.verdict === verdict).length;
    console.info(`${TAG} ${surface}: ${videos.length} videos → ${count('english')} kept, ` +
      `${count('uncertain')} unverified (${settings.hideUnverified ? 'hidden' : 'with badge'}), ${count('other')} removed (${duration} ms)`);
    if (!settings.debug) return;
    const labels = { remove: 'removed', badge: 'kept + badge', keep: 'kept' };
    console.table(videos.map((video, index) => {
      const result = results[index];
      return {
        'original title': result.title || '?',
        'shown title': result.title === video.shownTitle ? '(same)' : video.shownTitle,
        language: LABELS[result.verdict],
        action: result.verdict === 'uncertain' && settings.hideUnverified ? 'hidden (unverified)' : labels[toAction(result)],
        why: result.reason,
        evidence: result.source + (result.fromCache ? ' (memory)' : ''),
        id: video.id
      };
    }));
  }

  async function plan({ surface, videos, isContinuation }) {
    await ready;
    if (!settings.enabled) return null;
    if (isContinuation) await waitForRoom(videos);
    const startedAt = performance.now();
    const tooLate = new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS, {
      verdict: 'uncertain', source: 'none', reason: 'not checked in time', title: null
    }));
    const answers = await Promise.all(videos.map((video) => Promise.race([decide(video), tooLate])));
    const results = videos.map((video, index) => finalize(video, answers[index]));
    report(surface, videos, results, Math.round(performance.now() - startedAt));
    const actions = new Map(videos.map((video, index) => [video.id, toDecision(video, results[index])]));
    const kept = [...actions.values()].filter(({ action }) => action !== 'remove').length;
    await holdIfNeeded(kept, isContinuation);
    return actions;
  }

  function showLanguageBanner(language) {
    const name = language ? ` (${Language.nameOf(language)})` : '';
    const close = () => Ui.hide('language');
    Ui.show('language', `This video is not in English${name}.`, 'OK', close);
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(close, BANNER_MS);
  }

  function handleNavigation() {
    resetLimit();
    lastPlayed = {};
    Ui.hide('language');
    Ui.hide('room');
  }

  async function handlePlayer(details) {
    const isCurrent = details.id === YouTube.currentVideoId();
    // Neither the open video nor one already seen in a list: probably an ad.
    if (!isCurrent && !known.has(details.id)) return;
    const info = await addDetection(details);
    const previous = known.get(info.id);

    const primary = judge(info, null);
    const result = finalize({ id: info.id, channelId: info.channelId }, primary);
    // YouTube may send the same video several times: handle it only once.
    if (info.id === lastPlayed.id && result.reason === lastPlayed.reason) return;
    lastPlayed = { id: info.id, reason: result.reason };
    // Without a spoken language, keep what we already knew.
    if (primary.source === 'audio' || !previous) {
      remember(info.id, { ...primary, channelId: info.channelId, complete: true });
    }
    if (isCurrent && result.verdict === 'other' && info.id === YouTube.currentVideoId()) showLanguageBanner(result.language);

    console.info(`${TAG} ${isCurrent ? 'playing' : 'preview'}: "${info.title || info.id}" → ${LABELS[result.verdict]} (${result.reason})`);
    if (settings.debug && info.playingAudio && info.playingAudio !== info.originalAudio) {
      console.info(`${TAG} dub detected: YouTube plays "${info.playingAudio}", the original is "${info.originalAudio}"`);
    }
  }

  YouTube.listen({
    isActive: () => (settings ? settings.enabled : null),
    knownActions,
    plan,
    onEmptyLoad: () => ready.then(() => (settings.enabled ? holdIfNeeded(0, true) : null)),
    onHomeEnd: handleHomeEnd,
    onPlayer: (info) => ready.then(() => (settings.enabled ? handlePlayer(info) : null))
      .catch((error) => reportError('player', error)),
    onAudioRestored: () => console.info(`${TAG} dub replaced by the original audio`),
    onNavigate: handleNavigation,
    onError: reportError
  }, BADGE);
  send({ type: 'hello' });
})();
