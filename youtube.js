// youtube.js — Le SEUL fichier qui connaît la structure interne de YouTube.
// Si YouTube change ses pages, c'est ici (et seulement ici) qu'il faut réparer.
//
// Règle de sécurité : on ne fait que LIRE. Chaque lecture est protégée par
// try/catch : si quelque chose est inattendu, YouTube continue normalement.

(function () {
  'use strict';

  const originalFetch = window.fetch;

  // Les 3 endroits que l'extension surveille.
  const HOME = 'accueil';
  const SEARCH = 'recherche';
  const SUGGESTIONS = 'suggestions';

  // Adresses que YouTube appelle lui-même quand on navigue ou qu'on défile.
  const API = /^\/youtubei\/v1\/(browse|search|next|player)$/;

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
  const OLD_ITEMS = new Set(['videoRenderer', 'compactVideoRenderer', 'gridVideoRenderer']);

  function readListItem(key, value) {
    if (OLD_ITEMS.has(key) && value.videoId) {
      return { id: value.videoId, shownTitle: readText(value.title) };
    }
    if (key === 'lockupViewModel' && value.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && value.contentId) {
      const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
      return { id: value.contentId, shownTitle: readText(metadata && metadata.title) };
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

  // handlers = { onList({surface, videos}), onPlayer(info), onError(où, erreur) }
  function listen(handlers) {
    function receive(endpoint, data) {
      try {
        if (endpoint === 'player') {
          const info = readPlayer(data);
          if (info) handlers.onPlayer(info);
          return;
        }
        const surface = findSurface(endpoint, data);
        if (!surface) return;
        const videos = readVideos(data);
        if (videos.length) handlers.onList({ surface, videos });
      } catch (error) {
        handlers.onError(endpoint, error);
      }
    }

    // 1. Première page : YouTube range ses données dans deux variables globales.
    function watchVariable(name, getEndpoint) {
      let stored = window[name];
      if (stored) receive(getEndpoint(), stored);
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: true,
        get: () => stored,
        set: (value) => {
          stored = value;
          if (value) receive(getEndpoint(), value);
        }
      });
    }
    try {
      watchVariable('ytInitialData', () => {
        if (location.pathname === '/results') return 'search';
        if (location.pathname === '/watch') return 'next';
        return 'browse';
      });
      watchVariable('ytInitialPlayerResponse', () => 'player');
    } catch (error) {
      handlers.onError('première page', error);
    }

    // 2. Navigation et défilement : YouTube utilise fetch. On lit une COPIE de la réponse.
    window.fetch = function (input) {
      const promise = originalFetch.apply(this, arguments);
      try {
        const address = typeof input === 'string' ? input : (input && (input.url || String(input)));
        const url = new URL(address, location.href);
        const match = url.origin === location.origin && url.pathname.match(API);
        if (match) {
          promise.then((response) => {
            if (!response.ok) return null;
            return response.clone().json().then((data) => receive(match[1], data));
          }).catch(() => { /* requête annulée ou illisible : on ignore */ });
        }
      } catch (error) {
        handlers.onError('fetch', error);
      }
      return promise;
    };

    // 3. Filet de sécurité : après un changement de page, on demande au lecteur ce qu'il joue.
    document.addEventListener('yt-navigate-finish', () => {
      if (location.pathname !== '/watch') return;
      const player = document.getElementById('movie_player');
      if (player && typeof player.getPlayerResponse === 'function') {
        receive('player', player.getPlayerResponse());
      }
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

  globalThis.EOY_YouTube = { listen, fetchOriginalTitle, currentVideoId, readVideos, readPlayer, findSurface };
})();
