// youtube.js — Le SEUL fichier qui connaît la structure interne de YouTube.
// Si YouTube change ses pages, c'est ici (et seulement ici) qu'il faut réparer.
//
// Règle de sécurité : au moindre imprévu (format inconnu, erreur), on rend à YouTube
// sa réponse d'origine, sans y toucher.

(function () {
  'use strict';

  const originalFetch = window.fetch;

  // Les 3 endroits que l'extension surveille.
  const HOME = 'accueil';
  const SEARCH = 'recherche';
  const SUGGESTIONS = 'suggestions';

  // Adresses que YouTube appelle lui-même quand on navigue ou qu'on défile.
  const API = /^\/youtubei\/v1\/(browse|search|next|player|get_watch)$/;

  // ---------- Outils de lecture ----------

  // Parcourt tout l'objet et appelle visit(clé, valeur) sur chaque élément.
  function walk(node, visit) {
    if (!node || typeof node !== 'object') return;
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (value && typeof value === 'object') {
        if (visit(key, value) !== false) walk(value, visit);
      }
    }
  }

  function readText(node) {
    if (!node) return '';
    if (typeof node.content === 'string') return node.content;
    if (typeof node.simpleText === 'string') return node.simpleText;
    if (Array.isArray(node.runs)) return node.runs.map((run) => run.text || '').join('');
    return '';
  }

  // ---------- Listes de vidéos ----------

  // YouTube a deux formats de vignette : l'ancien (videoRenderer) et le nouveau (lockupViewModel).
  // endScreenVideoRenderer = les suggestions affichées à la fin d'une vidéo.
  const OLD_ITEMS = new Set(['videoRenderer', 'compactVideoRenderer', 'gridVideoRenderer',
    'endScreenVideoRenderer']);

  // YouTube marque « Doublée » les vidéos dont la langue d'origine n'est pas la tienne.
  // On reconnaît l'icône, qui ne change pas avec la langue de l'interface.
  function isDubbed(value) {
    const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
    return JSON.stringify([value.badges, metadata && metadata.metadata]).includes('PERSON_RADAR');
  }

  function readListItem(key, value) {
    if (OLD_ITEMS.has(key) && value.videoId) {
      return { id: value.videoId, shownTitle: readText(value.title), dubbed: isDubbed(value) };
    }
    if (key === 'lockupViewModel' && value.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && value.contentId) {
      const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
      return { id: value.contentId, shownTitle: readText(metadata && metadata.title), dubbed: isDubbed(value) };
    }
    return null;
  }

  // Renvoie les vidéos d'une réponse, sans doublon et dans l'ordre de YouTube.
  // Les Shorts, playlists, mix et publicités ont d'autres formats : ils sont ignorés.
  function readVideos(data) {
    const videos = new Map();
    walk(data, (key, value) => {
      const item = readListItem(key, value);
      if (!item) return true;
      if (item.shownTitle && !videos.has(item.id)) videos.set(item.id, item);
      return false;
    });
    return [...videos.values()];
  }

  // « browse » sert à l'accueil, mais aussi aux chaînes, à l'historique, etc.
  function isHomeResponse(data) {
    const groups = (data && data.responseContext && data.responseContext.serviceTrackingParams) || [];
    return groups.some((group) => (group.params || [])
      .some((param) => param.key === 'browse_id' && param.value === 'FEwhat_to_watch'));
  }

  function findSurface(endpoint, data) {
    if (endpoint === 'search') return SEARCH;
    if (endpoint === 'next') return SUGGESTIONS;
    if (endpoint === 'browse' && isHomeResponse(data)) return HOME;
    return null;
  }

  // ---------- Filtrage ----------

  // Une case de liste contient soit la vidéo directement, soit une boîte « richItemRenderer ».
  function findItem(element) {
    if (!element || typeof element !== 'object') return null;
    const inside = element.richItemRenderer ? element.richItemRenderer.content : element;
    for (const key of Object.keys(inside || {})) {
      const value = inside[key];
      const item = value && typeof value === 'object' && readListItem(key, value);
      if (item) return { id: item.id, key, value };
    }
    return null;
  }

  // Le badge utilise le format de YouTube : il s'affiche comme « Nouveau » ou « 4K ».
  function addBadge({ key, value }, text) {
    if (key === 'lockupViewModel') {
      const rows = value.metadata.lockupMetadataViewModel.metadata.contentMetadataViewModel.metadataRows;
      const badge = { badgeViewModel: { badgeText: text, badgeStyle: 'BADGE_DEFAULT' } };
      const row = rows.find((candidate) => candidate.badges);
      if (row) row.badges.push(badge); else rows.push({ badges: [badge] });
    } else if (key !== 'endScreenVideoRenderer') {
      value.badges = [...(value.badges || []),
        { metadataBadgeRenderer: { style: 'BADGE_STYLE_TYPE_SIMPLE', label: text } }];
    }
  }

  // Applique les décisions : actions = Map(identifiant -> 'remove' | 'badge' | 'keep').
  // Une vidéo absente de la Map n'est pas touchée.
  function applyActions(node, actions, badgeText) {
    if (!node || typeof node !== 'object') return;
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (!Array.isArray(value)) { applyActions(value, actions, badgeText); continue; }
      node[key] = value.filter((element) => {
        const item = findItem(element);
        if (!item) {
          // Une rangée (« À la une », etc.) dont toutes les vidéos partent est retirée aussi.
          const isShelf = element && (element.richSectionRenderer || element.shelfRenderer);
          const hadVideos = isShelf && readVideos(element).length > 0;
          applyActions(element, actions, badgeText);
          return !(hadVideos && readVideos(element).length === 0);
        }
        const action = actions.get(item.id);
        if (action === 'badge') {
          try { addBadge(item, badgeText); } catch (error) { /* format inconnu : pas de badge */ }
        }
        return action !== 'remove';
      });
    }
  }

  // Le mur de suggestions dans le lecteur (plein écran, fin de vidéo) est rempli trop tôt pour
  // être vérifié. On n'y garde que les vidéos déjà connues ; les autres restent dans la colonne.
  function keepKnownOnEndScreen(data, known) {
    walk(data, (key, value) => {
      if (key !== 'watchNextEndScreenRenderer' || !Array.isArray(value.results)) return true;
      value.results = value.results.filter(({ endScreenVideoRenderer: video }) => !video || known.has(video.videoId));
      return false;
    });
  }

  // Les listes principales, et la façon dont YouTube y ajoute la suite.
  const FEEDS = {
    'browse-feedFEwhat_to_watch': { endpoint: 'browse', answer: 'onResponseReceivedActions' },
    'search-feed': { endpoint: 'search', answer: 'onResponseReceivedCommands' },
    'watch-next-feed': { endpoint: 'next', answer: 'onResponseReceivedEndpoints' }
  };

  function findFeed(data) {
    let found = null;
    walk(data, (key, value) => {
      if (!found && FEEDS[value.targetId] && Array.isArray(value.contents)) found = value;
      return !found;
    });
    return found;
  }

  function isContinuation(data) {
    return Object.values(FEEDS).some(({ answer }) => Array.isArray(data[answer]) &&
      data[answer].some((command) => command.appendContinuationItemsAction));
  }

  // Quand on clique sur une vidéo, YouTube reçoit [ {lecteur}, {suggestions} ] au fil de l'eau.
  // Ce découpeur rend chaque morceau dès qu'il est complet, après l'avoir passé à rewrite(texte).
  function createSplitter(rewrite) {
    let base = null;        // profondeur des morceaux : 1 dans une liste, 0 sinon
    let depth = 0;
    let open = false;
    let inString = false;
    let escaped = false;
    let piece = '';
    function push(text) {
      let output = '';
      let start = 0;
      for (let i = 0; i < text.length; i += 1) {
        const char = text[i];
        if (inString) {
          if (escaped) escaped = false;
          else if (char === '\\') escaped = true;
          else if (char === '"') inString = false;
        } else if (char === '"') {
          inString = true;
        } else if (char === '{' || char === '[') {
          if (base === null) base = char === '[' ? 1 : 0;
          if (depth === base && char === '{') {
            output += text.slice(start, i);
            start = i;
            open = true;
          }
          depth += 1;
        } else if (char === '}' || char === ']') {
          depth -= 1;
          if (open && depth === base) {
            output += rewrite(piece + text.slice(start, i + 1));
            piece = '';
            start = i + 1;
            open = false;
          }
        }
      }
      if (open) piece += text.slice(start); else output += text.slice(start);
      return output;
    }
    return { push, end: () => piece };
  }

  // ---------- Vidéo en cours de lecture ----------

  // Chaque piste audio porte une étiquette encodée, du genre « acont original lang en-US ».
  // Elle ne dépend pas de la langue de l'interface.
  function readAudioLabel(xtags) {
    try {
      const label = atob(String(xtags).replace(/-/g, '+').replace(/_/g, '/'));
      const lang = label.match(/lang[\x00-\x1f]+([a-zA-Z]{2,3}(?:-[a-zA-Z0-9]+)*)/);
      return { isOriginal: /acont[\x00-\x1f]+original/.test(label), lang: lang ? lang[1] : null };
    } catch (error) {
      return { isOriginal: false, lang: null };
    }
  }

  function readPlayer(data) {
    const details = data && data.videoDetails;
    if (!details || !details.videoId) return null;

    let originalAudio = null;
    let playingAudio = null;
    for (const format of (data.streamingData && data.streamingData.adaptiveFormats) || []) {
      if (!format.audioTrack) continue;
      const label = readAudioLabel(format.xtags);
      if (label.isOriginal) originalAudio = label.lang;
      if (format.audioTrack.audioIsDefault) playingAudio = label.lang;
    }

    const captions = data.captions && data.captions.playerCaptionsTracklistRenderer;
    const automatic = ((captions && captions.captionTracks) || []).filter((track) => track.kind === 'asr');

    return {
      id: details.videoId,
      title: details.title || '',
      originalAudio,
      playingAudio,
      autoCaptions: automatic.map((track) => track.languageCode)
    };
  }

  // Identifiant de la vidéo ouverte. Sert à ne pas confondre la vidéo avec une publicité,
  // que YouTube charge avec le même type de réponse.
  function currentVideoId() {
    return location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null;
  }

  // ---------- Écoute de YouTube ----------

  // handlers :
  //   isActive()        -> true, false, ou null si les réglages ne sont pas encore connus
  //   knownActions(videos) -> Map des vidéos déjà en mémoire (réponse immédiate)
  //   plan(list)        -> promesse d'une Map complète, ou de null pour ne rien changer
  //   onPlayer(info), onNavigate(), onError(où, erreur)
  function listen(handlers, badgeText) {
    const deferred = [];   // premières listes mises en attente

    function receivePlayer(data) {
      try {
        const info = readPlayer(data);
        if (info) handlers.onPlayer(info);
      } catch (error) {
        handlers.onError('lecteur', error);
      }
    }

    // --- 1. Première page ---
    // YouTube lit ses données ~25 ms après les avoir reçues : trop tôt pour vérifier les titres.
    // On lui donne donc une liste « en cours de chargement ». Quand il demande la suite,
    // on répond nous-mêmes avec la vraie liste, déjà filtrée. Aucune requête en plus.
    function handleFirstPage(data, endpoint) {
      const active = handlers.isActive();
      if (active === false) return;
      const surface = endpoint && findSurface(endpoint, data);
      if (!surface) return;
      const videos = readVideos(data);
      if (!videos.length) return;

      const known = active ? handlers.knownActions(videos) : new Map();
      const feed = findFeed(data);
      const loader = feed && feed.contents.find((element) => element.continuationItemRenderer);
      const waiting = feed ? readVideos(feed.contents).filter((video) => !known.has(video.id)) : [];

      if (loader && (waiting.length || !active)) {
        const { endpoint: feedEndpoint, answer } = FEEDS[feed.targetId];
        const token = `EOY${Date.now()}${Math.random().toString(36).slice(2)}`;
        const fakeLoader = structuredClone(loader);
        fakeLoader.continuationItemRenderer.continuationEndpoint.continuationCommand.token = token;
        const items = { contents: feed.contents };
        const targetId = feed.targetId;
        const response = handlers.plan({ surface, videos: readVideos(items), isContinuation: false })
          .then((actions) => { if (actions) applyActions(items, actions, badgeText); })
          .catch((error) => handlers.onError('première liste', error))
          .then(() => ({
            responseContext: data.responseContext,
            [answer]: [{ appendContinuationItemsAction: { continuationItems: items.contents, targetId } }]
          }));
        feed.contents = [fakeLoader];
        deferred.push({ endpoint: feedEndpoint, token, response });
      } else if (active) {
        handlers.plan({ surface, videos, isContinuation: false })   // tout est connu : pour la console
          .catch((error) => handlers.onError('première liste', error));
      }
      if (active) keepKnownOnEndScreen(data, known);
      if (known.size) applyActions(data, known, badgeText);
    }

    function watchVariable(name, receive) {
      let stored = window[name];
      if (stored) receive(stored);
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: true,
        get: () => stored,
        set: (value) => {
          stored = value;
          if (value) receive(value);
        }
      });
    }
    try {
      watchVariable('ytInitialData', (data) => {
        const endpoint = { '/results': 'search', '/watch': 'next', '/': 'browse' }[location.pathname];
        try { handleFirstPage(data, endpoint); } catch (error) { handlers.onError('première page', error); }
      });
      watchVariable('ytInitialPlayerResponse', receivePlayer);
    } catch (error) {
      handlers.onError('première page', error);
    }

    // --- 2. Navigation et défilement ---
    function toResponse(data, original) {
      const response = new Response(JSON.stringify(data), original
        ? { status: original.status, statusText: original.statusText, headers: original.headers }
        : { status: 200, headers: { 'Content-Type': 'application/json; charset=UTF-8' } });
      if (original) Object.defineProperty(response, 'url', { value: original.url });
      return response;
    }

    // YouTube compresse ses demandes : on décompresse une copie pour reconnaître notre jeton.
    async function readBody(input, init) {
      const body = new Request(input, init).body;
      if (!body) return '';
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
      const stream = new Blob([bytes]).stream();
      return new Response(isGzip ? stream.pipeThrough(new DecompressionStream('gzip')) : stream).text();
    }

    async function takeDeferred(endpoint, bodyText) {
      const text = await bodyText;
      const index = deferred.findIndex((entry) => entry.endpoint === endpoint && text.includes(entry.token));
      return index === -1 ? null : deferred.splice(index, 1)[0];
    }

    async function fetchList(endpoint, self, args) {
      if (deferred.some((entry) => entry.endpoint === endpoint)) {
        const copy = args[0] instanceof Request ? args[0].clone() : args[0];
        try {
          const entry = await takeDeferred(endpoint, readBody(copy, args[1]));
          if (entry) return toResponse(await entry.response);
        } catch (error) {
          handlers.onError('liste en attente', error);
        }
      }
      const response = await originalFetch.apply(self, args);
      if (!response.ok || handlers.isActive() === false) return response;
      try {
        const data = await response.clone().json();
        const surface = findSurface(endpoint, data);
        const videos = surface ? readVideos(data) : [];
        if (!videos.length) return response;
        const actions = await handlers.plan({ surface, videos, isContinuation: isContinuation(data) });
        if (!actions) return response;
        applyActions(data, actions, badgeText);
        return toResponse(data, response);
      } catch (error) {
        handlers.onError(endpoint, error);
        return response;
      }
    }

    // Clic sur une vidéo : la partie « lecteur » passe tout de suite, pour ne pas retarder la vidéo.
    // Les suggestions suivent le même chemin que sur une première page.
    function rewriteWatch(text) {
      try {
        const data = JSON.parse(text);
        if (data.playerResponse) receivePlayer(data.playerResponse);
        if (!data.watchNextResponse) return text;
        handleFirstPage(data.watchNextResponse, 'next');
        return JSON.stringify(data);
      } catch (error) {
        handlers.onError('suggestions', error);
        return text;
      }
    }

    async function fetchWatch(self, args) {
      const response = await originalFetch.apply(self, args);
      if (!response.ok || !response.body || handlers.isActive() === false) return response;
      const splitter = createSplitter(rewriteWatch);
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      const body = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          const text = splitter.push(decoder.decode(chunk, { stream: true }));
          if (text) controller.enqueue(encoder.encode(text));
        },
        flush(controller) {
          const rest = splitter.push(decoder.decode()) + splitter.end();
          if (rest) controller.enqueue(encoder.encode(rest));
        }
      }));
      const { status, statusText, headers, url } = response;
      const result = new Response(body, { status, statusText, headers });
      Object.defineProperty(result, 'url', { value: url });
      return result;
    }

    window.fetch = function (input) {
      let match = null;
      try {
        const address = typeof input === 'string' ? input : (input && (input.url || String(input)));
        const url = new URL(address, location.href);
        match = url.origin === location.origin && url.pathname.match(API);
      } catch (error) { /* adresse illisible : ce n'est pas pour nous */ }
      if (!match) return originalFetch.apply(this, arguments);
      if (match[1] === 'get_watch') return fetchWatch(this, arguments);
      if (match[1] !== 'player') return fetchList(match[1], this, [...arguments]);

      const promise = originalFetch.apply(this, arguments);
      promise.then((response) => (response.ok ? response.clone().json().then(receivePlayer) : null))
        .catch(() => { /* requête annulée ou illisible : on ignore */ });
      return promise;
    };

    // --- 3. Changement de page ---
    document.addEventListener('yt-navigate-start', () => handlers.onNavigate());
    document.addEventListener('yt-navigate-finish', () => {
      if (location.pathname !== '/watch') return;
      const player = document.getElementById('movie_player');
      if (player && typeof player.getPlayerResponse === 'function') receivePlayer(player.getPlayerResponse());
    });
  }

  // ---------- Titre d'origine ----------

  // Seule requête ajoutée par l'extension. oEmbed est l'adresse publique que les sites
  // utilisent pour intégrer une vidéo : elle donne le titre non traduit.
  // credentials: 'omit' = envoyée sans tes cookies, donc sans lien avec ton compte.
  // Résultat : { title } si trouvé, { missing: true } si privée/supprimée, sinon une erreur.
  async function fetchOriginalTitle(videoId) {
    const target = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const response = await originalFetch.call(window, `/oembed?format=json&url=${target}`, {
      credentials: 'omit',
      signal: AbortSignal.timeout(5000)
    });
    if ([400, 401, 403, 404].includes(response.status)) return { missing: true };
    if (!response.ok) throw new Error(`oEmbed a répondu ${response.status}`);
    const data = await response.json();
    return data.title ? { title: data.title } : { missing: true };
  }

  globalThis.EOY_YouTube = { listen, fetchOriginalTitle, currentVideoId, readVideos, readPlayer, findSurface, applyActions, createSplitter };
})();
