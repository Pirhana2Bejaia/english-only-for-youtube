// youtube.js — The ONLY file that knows YouTube's internal structure.
// If YouTube changes its pages, this is the place (and the only place) to fix.
//
// Safety rule: if anything unexpected happens (unknown format, error), YouTube gets
// its original answer back, untouched.

(function () {
  'use strict';

  const originalFetch = window.fetch;

  // The 3 places the extension watches.
  const HOME = 'home';
  const SEARCH = 'search results';
  const SUGGESTIONS = 'suggestions';

  // Addresses YouTube calls by itself when the user navigates or scrolls.
  const API = /^\/youtubei\/v1\/(browse|search|next|player|get_watch)$/;

  // ---------- Reading helpers ----------

  // Walks through the whole object and calls visit(key, value) on each element.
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

  // ---------- Video lists ----------

  // YouTube has two card formats: the old one (videoRenderer) and the new one (lockupViewModel).
  // endScreenVideoRenderer = the suggestions shown at the end of a video.
  const OLD_ITEMS = new Set(['videoRenderer', 'compactVideoRenderer', 'gridVideoRenderer',
    'endScreenVideoRenderer']);

  // YouTube marks videos as "Dubbed" when their original language is not the user's.
  // We recognize the icon, which does not depend on the interface language.
  function isDubbed(value) {
    const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
    return JSON.stringify([value.badges, metadata && metadata.metadata]).includes('PERSON_RADAR');
  }

  // Playlists, mixes and podcasts: we also read their first video, to know their language.
  const COLLECTIONS = /^LOCKUP_CONTENT_TYPE_(PLAYLIST|PODCAST|ALBUM|RADIO|MIX)$/;

  function findFirstVideoId(value) {
    const tap = value.rendererContext && value.rendererContext.commandContext;
    for (const place of [tap, value.itemPlayback, value.metadata]) {
      let id = null;
      walk({ place }, (key, node) => {
        if (!id && key === 'watchEndpoint' && node.videoId) id = node.videoId;
        return !id;
      });
      if (id) return id;
    }
    return null;
  }

  // Channel IDs start with "UC". The first one in a card is the channel of the video.
  function findChannelId(value) {
    let id = null;
    walk(value, (key, node) => {
      if (!id && key === 'browseEndpoint' && /^UC/.test(node.browseId || '')) id = node.browseId;
      return !id;
    });
    return id;
  }

  function readListItem(key, value) {
    if (OLD_ITEMS.has(key) && value.videoId) {
      return { id: value.videoId, shownTitle: readText(value.title), dubbed: isDubbed(value),
        channelId: findChannelId(value) };
    }
    if (key === 'lockupViewModel' && value.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && value.contentId) {
      const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
      return { id: value.contentId, shownTitle: readText(metadata && metadata.title), dubbed: isDubbed(value),
        channelId: findChannelId(value) };
    }
    if (key === 'lockupViewModel' && value.contentId && COLLECTIONS.test(value.contentType)) {
      const metadata = value.metadata && value.metadata.lockupMetadataViewModel;
      return { id: value.contentId, shownTitle: readText(metadata && metadata.title), dubbed: false,
        isCollection: true, firstVideoId: findFirstVideoId(value) };
    }
    return null;
  }

  // Returns the videos of an answer, without duplicates and in YouTube's order.
  // Shorts and ads use other formats: they are ignored here.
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

  // "browse" is used by the home page, but also by channels, history, etc.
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

  // ---------- Filtering ----------

  // A list slot holds either the video itself or a "richItemRenderer" box.
  function findItem(element) {
    if (!element || typeof element !== 'object') return null;
    const inside = element.richItemRenderer ? element.richItemRenderer.content : element;
    for (const key of Object.keys(inside || {})) {
      const value = inside[key];
      const item = value && typeof value === 'object' && readListItem(key, value);
      if (item) return { id: item.id, shownTitle: item.shownTitle, key, value };
    }
    return null;
  }

  // The badge uses YouTube's own format: it looks like "New" or "4K".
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

  // Replaces a title everywhere in a piece of data, including in labels read by screen readers
  // ("Title 12 minutes").
  function renameTitle(node, shownTitle, title) {
    if (!node || typeof node !== 'object' || !shownTitle) return;
    if (Array.isArray(node.runs) && node.runs.length > 1 && readText(node) === shownTitle) node.runs = [{ text: title }];
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (typeof value !== 'string') renameTitle(value, shownTitle, title);
      else if (value === shownTitle) node[key] = title;
      else if (key === 'label' && value.startsWith(`${shownTitle} `)) node[key] = title + value.slice(shownTitle.length);
    }
  }

  // Number of videos per row on the home page. YouTube keeps it in a CSS variable.
  function countPerRow() {
    const grid = document.querySelector('ytd-rich-grid-renderer');
    const count = grid && Number(getComputedStyle(grid).getPropertyValue('--ytd-rich-grid-items-per-row'));
    return count > 0 ? count : 3;
  }

  // The videos of a home page shelf ("New music videos this week", etc.), or null for another shelf.
  function openShelf(element) {
    const content = element.richSectionRenderer && element.richSectionRenderer.content;
    const shelf = content && content.richShelfRenderer;
    const items = (shelf && shelf.contents) || [];
    return items.length && items.every((item) => item.richItemRenderer) ? items : null;
  }

  // Applies the decisions: actions = Map(ID -> { action: 'remove' | 'badge' | 'keep', title }).
  // title = original title to show instead of YouTube's translation, or null.
  // A video missing from the Map is left alone.
  function applyActions(node, actions, badgeText) {
    if (!node || typeof node !== 'object') return;
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (!Array.isArray(value)) { applyActions(value, actions, badgeText); continue; }
      node[key] = value.flatMap((element) => {
        const item = findItem(element);
        if (!item) {
          // A shelf ("Top news", etc.) that loses all its videos is removed too.
          const isShelf = element && (element.richSectionRenderer || element.shelfRenderer);
          const before = isShelf ? readVideos(element).length : 0;
          applyActions(element, actions, badgeText);
          const after = before ? readVideos(element).length : 0;
          if (before && !after) return [];
          // Not enough videos left to fill a row: they join the main list, and leave no gap.
          const isBroken = after < before && after < countPerRow();
          return (isBroken && openShelf(element)) || [element];
        }
        const { action, title } = actions.get(item.id) || {};
        if (title && action !== 'remove') renameTitle(item.value, item.shownTitle, title);
        if (action === 'badge') {
          try { addBadge(item, badgeText); } catch (error) { /* unknown format: no badge */ }
        }
        return action === 'remove' ? [] : [element];
      });
    }
  }

  // The wall of suggestions inside the player (full screen, end of video) is filled too early
  // to be checked. Only videos we already know stay there; the others remain in the side column.
  function keepKnownOnEndScreen(data, known) {
    walk(data, (key, value) => {
      if (key !== 'watchNextEndScreenRenderer' || !Array.isArray(value.results)) return true;
      value.results = value.results.filter(({ endScreenVideoRenderer: video }) => !video || known.has(video.videoId));
      return false;
    });
  }

  // The page of a video: its title is translated too. The player always receives the original one.
  function restorePageTitle(data, originalTitles) {
    const endpoint = data.currentVideoEndpoint && data.currentVideoEndpoint.watchEndpoint;
    const title = endpoint && originalTitles.get(endpoint.videoId);
    let shownTitle = '';
    walk(data.contents, (key, value) => {
      if (!shownTitle && key === 'videoPrimaryInfoRenderer') shownTitle = readText(value.title);
      return !shownTitle;
    });
    if (title && shownTitle && title !== shownTitle) renameTitle(data, shownTitle, title);
  }

  // The main lists, and how YouTube adds more items to them.
  const HOME_FEED = 'browse-feedFEwhat_to_watch';
  const FEEDS = {
    [HOME_FEED]: { endpoint: 'browse', answer: 'onResponseReceivedActions' },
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

  // More items for one of the main lists (and not comments, for example).
  function isFeedLoad(data) {
    return Object.values(FEEDS).some(({ answer }) => Array.isArray(data[answer]) &&
      data[answer].some(({ appendContinuationItemsAction: more }) => more && FEEDS[more.targetId]));
  }

  // Cuts a list in two when checking all of it would take too long: the first videos are shown
  // at once, and the rest is given when YouTube asks for more. data keeps the first part;
  // returns the rest, or null if the list cannot be cut.
  const PART_SIZE = 9;

  function splitList(data, token) {
    for (const { answer } of Object.values(FEEDS)) {
      for (const { appendContinuationItemsAction: more } of Array.isArray(data[answer]) ? data[answer] : []) {
        if (!more || !FEEDS[more.targetId]) continue;
        const items = more.continuationItems || [];
        const loader = items.find((element) => element.continuationItemRenderer);
        let cut = 0;
        for (let count = 0; cut < items.length && count < PART_SIZE; cut += 1) count += readVideos([items[cut]]).length;
        const rest = items.slice(cut);
        if (!loader || !readVideos(rest).length) return null;
        more.continuationItems = [...items.slice(0, cut), createFakeLoader(loader, token)];
        return {
          responseContext: data.responseContext,
          [answer]: [{ appendContinuationItemsAction: { continuationItems: rest, targetId: more.targetId } }]
        };
      }
    }
    return null;
  }

  function createToken() {
    return `EOY${Date.now()}${Math.random().toString(36).slice(2)}`;
  }

  // When YouTube uses this loader, our fetch recognizes the token and answers instead of YouTube.
  function createFakeLoader(loader, token) {
    const fakeLoader = structuredClone(loader);
    fakeLoader.continuationItemRenderer.continuationEndpoint.continuationCommand.token = token;
    return fakeLoader;
  }

  // The home page is not endless: YouTube's last list comes without a loader.
  function isLastList(data) {
    let hasLoader = false;
    walk(data, (key) => {
      if (key === 'continuationItemRenderer') hasLoader = true;
      return !hasLoader;
    });
    return !hasLoader && (isFeedLoad(data) || readVideos(data).length > 0);
  }

  // ---------- Longer home page ----------
  // The buttons at the top of the home page ("Gaming", "Music", etc.) lead to more suggestions
  // chosen for the user. When the main list ends, we add a loader that points to one of them:
  // YouTube sends its usual request by itself, and the answer is added below, without repeats.

  const MAX_THEMES = 6;         // themes used at most...
  const ENOUGH_EXTRA = 18;      // ...or fewer, once this many videos were added (2 to 3 screens)
  const VIDEOS_PER_THEME = 15;  // taken from each theme, before filtering

  // The themes of the home page, or null if this answer does not mention them.
  // Empty if the user chose a theme (the whole list is replaced): the page must stay on it.
  function readThemes(data) {
    const commands = data[FEEDS[HOME_FEED].answer];
    if (Array.isArray(commands) && commands.some(({ reloadContinuationItemsCommand: reload }) =>
      reload && reload.targetId === HOME_FEED)) return [];
    let bar = null;
    walk(data, (key, value) => {
      if (!bar && key === 'feedFilterChipBarRenderer') bar = value;
      return !bar;
    });
    if (!bar) return null;
    const chips = (bar.contents || []).map((chip) => chip.chipCloudChipRenderer).filter(Boolean);
    if (!chips.length || !chips[0].isSelected) return [];
    // The last buttons are not themes ("Watched", "New to you", etc.).
    return chips.slice(1, -3).map((chip) => chip.navigationEndpoint)
      .filter((endpoint) => endpoint && endpoint.continuationCommand && endpoint.continuationCommand.token);
  }

  function createThemeLoader({ clickTrackingParams, commandMetadata, continuationCommand: { token, request } }) {
    return { continuationItemRenderer: {
      trigger: 'CONTINUATION_TRIGGER_ON_ITEM_SHOWN',
      continuationEndpoint: { clickTrackingParams, commandMetadata, continuationCommand: { token, request } }
    } };
  }

  // A theme normally replaces the whole page. Turns its answer into a few more items.
  function convertTheme(data, shownIds) {
    const { answer } = FEEDS[HOME_FEED];
    let items = [];
    walk(data[answer], (key, value) => {
      if (value.targetId === HOME_FEED && Array.isArray(value.continuationItems)) items = items.concat(value.continuationItems);
      return !items.length;
    });
    const taken = [];
    let count = 0;
    for (const element of items) {
      const [video] = element.richItemRenderer ? readVideos(element) : [];
      if (!video || shownIds.has(video.id)) continue;
      taken.push(element);
      count += 1;
      if (count === VIDEOS_PER_THEME) break;
    }
    return {
      responseContext: data.responseContext,
      frameworkUpdates: data.frameworkUpdates,
      [answer]: [{ appendContinuationItemsAction: { continuationItems: taken, targetId: HOME_FEED } }]
    };
  }

  function findShownIds() {
    const links = document.querySelectorAll('ytd-rich-grid-renderer ytd-rich-item-renderer a[href*="/watch?v="]');
    return new Set([...links].map((link) => new URL(link.href).searchParams.get('v')));
  }

  // When a video is clicked, YouTube receives [ {player}, {suggestions} ] as a stream.
  // This splitter releases each piece as soon as it is complete, after passing it to rewrite(text).
  function createSplitter(rewrite) {
    let base = null;        // depth of the pieces: 1 inside a list, 0 otherwise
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

  // ---------- Video being played ----------

  // Each audio track carries an encoded label, such as "acont original lang en-US".
  // It does not depend on the interface language.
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
      channelId: details.channelId || null,
      description: String(details.shortDescription || '').slice(0, 600),
      originalAudio,
      playingAudio,
      autoCaptions: automatic.map((track) => track.languageCode)
    };
  }

  // ID of the open video. Used to tell the video apart from an ad,
  // which YouTube loads with the same kind of answer.
  function currentVideoId() {
    return location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null;
  }

  // ---------- Original audio ----------
  // These player functions are not documented by YouTube: if one is missing, nothing happens.

  let audioDoneFor = null;   // video already handled: a later choice made by the user is respected

  function isOriginalTrack(track) {
    return readAudioLabel(typeof track.getXtags === 'function' ? track.getXtags() : String(track.id).split(';')[1]).isOriginal;
  }

  // Returns true if YouTube was playing a dub and the original track was put back.
  function restoreOriginalAudio() {
    const player = document.getElementById('movie_player');
    const videoId = currentVideoId();
    if (!player || !videoId || audioDoneFor === videoId || typeof player.setAudioTrack !== 'function') return false;
    // During an ad, the player describes the ad: wait for the video itself.
    if (player.getPresentingPlayerType() !== 1 || player.getVideoData().video_id !== videoId) return false;
    const tracks = player.getAvailableAudioTracks() || [];
    const original = tracks.find(isOriginalTrack);
    const current = player.getAudioTrack();
    if (!tracks.length || !current) return false;
    audioDoneFor = videoId;
    if (!original || isOriginalTrack(current)) return false;
    player.setAudioTrack(original);
    return true;
  }

  // ---------- Loading ahead ----------
  // YouTube loads more when its loader enters the screen. Since many videos are removed, that is
  // too late to scroll smoothly. We stretch the loader upwards, invisibly: it enters the screen
  // about one screen earlier, and YouTube sends its usual request by itself.

  const aheadStyle = document.createElement('style');
  aheadStyle.textContent = `
    ytd-rich-grid-renderer > #contents > ytd-continuation-item-renderer {
      margin-top: -120vh !important; padding-top: 120vh !important;
      pointer-events: none;   /* it now covers videos: clicks go through */
    }`;

  function loadAhead(active) {
    if (active) document.documentElement.append(aheadStyle);
    else aheadStyle.remove();
  }

  // ---------- Shorts ----------
  // Shorts are hidden with a style sheet: nothing to reload, and nothing flashes on screen.
  // "Shorts" is a brand name, so YouTube does not translate it.

  const SHORTS_BUTTONS = [
    'ytd-guide-entry-renderer:has(a[title="Shorts"])',             // side menu
    'ytd-mini-guide-entry-renderer:has(a[aria-label="Shorts"])',   // small side menu
    'yt-tab-shape[tab-title="Shorts"]',                            // tab of a channel
    'yt-chip-cloud-chip-renderer[data-eoy-shorts]'                 // search filter (see markShortsFilter)
  ];
  const SHORTS_VIDEOS = [
    'ytd-reel-shelf-renderer',
    'ytm-shorts-lockup-view-model-v2',
    // Shelves that only contain Shorts.
    ':is(ytd-rich-section-renderer, ytd-shelf-renderer, grid-shelf-view-model)' +
      ':has(ytm-shorts-lockup-view-model):not(:has(a[href^="/watch"]))',
    // Shorts shown like normal videos.
    ':is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, yt-lockup-view-model)' +
      ':has(a[href^="/shorts/"])'
  ];
  const shortsStyle = document.createElement('style');
  let shortsHidden = false;

  function updateShorts() {
    if (!shortsHidden) { shortsStyle.remove(); return; }
    // On a page made only of Shorts, hiding the videos would leave it empty and loading forever.
    const isShortsPage = /\/shorts(\/|$)/.test(location.pathname);
    const selectors = isShortsPage ? SHORTS_BUTTONS : [...SHORTS_BUTTONS, ...SHORTS_VIDEOS];
    const css = selectors.map((selector) => `${selector} { display: none !important; }`).join('\n');
    if (shortsStyle.textContent !== css) shortsStyle.textContent = css;
    if (!shortsStyle.isConnected) document.documentElement.append(shortsStyle);
  }

  // Nothing but its text tells this filter apart, and CSS cannot read text: we mark it.
  // YouTube reuses these buttons from one search to the next, so the mark is always refreshed.
  function markShortsFilter() {
    for (const chip of document.querySelectorAll('yt-chip-cloud-chip-renderer')) {
      chip.toggleAttribute('data-eoy-shorts', chip.textContent.trim() === 'Shorts');
    }
  }

  function hideShorts(hidden) {
    shortsHidden = hidden;
    updateShorts();
  }

  // ---------- Listening to YouTube ----------

  // handlers:
  //   isActive()        -> true, false, or null while the settings are still unknown
  //   knownActions(videos) -> Map of the videos already in memory (immediate answer)
  //   isSlow(videos)    -> true if checking them all would take too long
  //   onWait(isWaiting) : YouTube has been waiting for our answer for a while, or no longer is
  //   plan(list)        -> promise of a complete Map, or of null to change nothing
  //   onEmptyLoad()     -> promise: wait for it before giving YouTube a list without any video
  //   onHomeEnd(isVisible), called when the user reaches or leaves the end of the home page
  //   onPlayer(info), onAudioRestored(), onNavigate(), onError(where, error)
  function listen(handlers, badgeText) {
    const deferred = [];   // first lists put on hold
    let homeEnded = false;       // YouTube has nothing more to add to the home page
    let homeEndVisible = false;
    let themes = [];             // themes that can still be used to extend the home page
    let themesUsed = 0;
    let themeToken = null;       // theme that YouTube is about to ask for
    let countBefore = 0;         // videos on the page before the first theme

    function resetThemes(data) {
      const found = readThemes(data);
      if (!found) return;
      themes = found;
      themesUsed = 0;
      themeToken = null;
    }

    // If this list is the last one, adds a loader for the next theme.
    function extendHome(data) {
      if (!isLastList(data) || !themes.length || themesUsed >= MAX_THEMES) return;
      const action = (data[FEEDS[HOME_FEED].answer] || []).map((command) => command.appendContinuationItemsAction)
        .find((more) => more && more.targetId === HOME_FEED);
      if (!action) return;
      const theme = themes.shift();
      themesUsed += 1;
      themeToken = theme.continuationCommand.token;
      action.continuationItems = [...(action.continuationItems || []), createThemeLoader(theme)];
    }

    // The user clicks a theme: YouTube must replace the page as usual, even if we were about to
    // use the same one (both requests look exactly the same).
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest('ytd-feed-filter-chip-bar-renderer, yt-chip-cloud-chip-renderer, chip-view-model')) return;
      themes = [];
      themeToken = null;
    }, true);

    // If YouTube is asking for a theme that we added, returns its answer as more items.
    async function receiveTheme(response, bodyText) {
      const token = themeToken;
      if (!token || !(await bodyText).includes(token)) return null;
      themeToken = null;
      const shownIds = findShownIds();
      if (themesUsed === 1) countBefore = shownIds.size;
      const data = convertTheme(await response.clone().json(), shownIds);
      if (handlers.isActive() && shownIds.size - countBefore < ENOUGH_EXTRA) extendHome(data);
      return data;
    }
    const originalTitles = new Map();   // video ID -> title given to the player

    function receivePlayer(data) {
      try {
        const info = readPlayer(data);
        if (!info) return;
        if (info.title) originalTitles.set(info.id, info.title);
        handlers.onPlayer(info);
      } catch (error) {
        handlers.onError('player', error);
      }
    }

    // --- 1. First page ---
    // YouTube reads its data ~25 ms after receiving it: too early to check the videos.
    // So we give it a list that is "still loading". When it asks for the rest,
    // we answer ourselves with the real list, already filtered. No extra request.
    function handleFirstPage(data, endpoint) {
      const active = handlers.isActive();
      if (active === false) return;
      const surface = endpoint && findSurface(endpoint, data);
      if (!surface) return;
      if (surface === HOME) {
        homeEnded = isLastList(data);
        resetThemes(data);
      }
      if (active && endpoint === 'next') restorePageTitle(data, originalTitles);
      const videos = readVideos(data);
      if (!videos.length) return;

      const known = active ? handlers.knownActions(videos) : new Map();
      const feed = findFeed(data);
      const loader = feed && feed.contents.find((element) => element.continuationItemRenderer);
      const waiting = feed ? readVideos(feed.contents).filter((video) => !known.has(video.id)) : [];

      if (loader && (waiting.length || !active)) {
        const { endpoint: feedEndpoint, answer } = FEEDS[feed.targetId];
        const token = createToken();
        const fakeLoader = createFakeLoader(loader, token);
        const items = { contents: feed.contents };
        const targetId = feed.targetId;
        const response = handlers.plan({ surface, videos: readVideos(items), isContinuation: false })
          .then((actions) => { if (actions) applyActions(items, actions, badgeText); })
          .catch((error) => handlers.onError('first list', error))
          .then(() => ({
            responseContext: data.responseContext,
            [answer]: [{ appendContinuationItemsAction: { continuationItems: items.contents, targetId } }]
          }));
        feed.contents = [fakeLoader];
        deferred.push({ endpoint: feedEndpoint, token, response });
      } else if (active) {
        handlers.plan({ surface, videos, isContinuation: false })   // everything is known: only for the console
          .catch((error) => handlers.onError('first list', error));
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
        try { handleFirstPage(data, endpoint); } catch (error) { handlers.onError('first page', error); }
      });
      watchVariable('ytInitialPlayerResponse', receivePlayer);
    } catch (error) {
      handlers.onError('first page', error);
    }

    // --- 2. Navigation and scrolling ---
    function toResponse(data, original) {
      const response = new Response(JSON.stringify(data), original
        ? { status: original.status, statusText: original.statusText, headers: original.headers }
        : { status: 200, headers: { 'Content-Type': 'application/json; charset=UTF-8' } });
      if (original) Object.defineProperty(response, 'url', { value: original.url });
      return response;
    }

    // YouTube compresses its requests: decompress a copy to recognize our token.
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

    // YouTube loads more when its loader ENTERS the screen. If we removed almost everything,
    // it has not moved, so nothing happens. We hide it for a moment, then show it again:
    // YouTube sees it "enter" and sends its usual request by itself.
    let listRequests = 0;
    const SHORT_LIST = 4;

    function wakeLoader(data) {
      if (readVideos(data).length >= SHORT_LIST) return;
      const before = listRequests;
      const tryAgain = (attempt) => setTimeout(() => {
        if (listRequests !== before || attempt > 3) return;
        const loaders = [...document.querySelectorAll('ytd-continuation-item-renderer')]
          .filter((loader) => loader.offsetParent && !loader.closest('ytd-comments'));
        for (const loader of loaders) loader.style.display = 'none';
        setTimeout(() => { for (const loader of loaders) loader.style.display = ''; }, 100);
        tryAgain(attempt + 1);
      }, 800);
      tryAgain(1);
    }

    // Tells the user when our checks keep YouTube waiting.
    // Only if the bottom of the list is on screen: otherwise there are still videos to look at.
    const WAIT_MS = 2500;
    let waitShown = false;

    function showWait(isWaiting) {
      if (isWaiting === waitShown) return;
      waitShown = isWaiting;
      handlers.onWait(isWaiting);
    }

    function isLoaderOnScreen() {
      return [...document.querySelectorAll('ytd-continuation-item-renderer')].some((loader) => {
        const { bottom, height } = loader.getBoundingClientRect();
        return height > 0 && bottom > 0 && bottom - 60 < window.innerHeight && !loader.closest('ytd-comments');
      });
    }

    async function announceWait(promise) {
      const start = Date.now();
      const timer = setInterval(() => {
        if (Date.now() - start > WAIT_MS) showWait(isLoaderOnScreen());
      }, 500);
      try {
        return await promise;
      } finally {
        clearInterval(timer);
        showWait(false);
      }
    }

    // Filters more items. The rest of a long list is prepared at once, for YouTube's next request.
    async function filterMore(data, endpoint, surface) {
      const token = createToken();
      const rest = handlers.isSlow(readVideos(data)) ? splitList(data, token) : null;
      const planned = handlers.plan({ surface, videos: readVideos(data), isContinuation: isContinuation(data), isPart: Boolean(rest) });
      if (rest) {
        const response = filterMore(rest, endpoint, surface)
          .catch((error) => { handlers.onError('rest of a list', error); return rest; });
        deferred.push({ endpoint, token, response });
      }
      const actions = await planned;
      if (actions) applyActions(data, actions, badgeText);
      return data;
    }

    async function fetchList(endpoint, self, args) {
      listRequests += 1;
      if (deferred.some((entry) => entry.endpoint === endpoint)) {
        const copy = args[0] instanceof Request ? args[0].clone() : args[0];
        try {
          const entry = await takeDeferred(endpoint, readBody(copy, args[1]));
          if (entry) {
            const data = await announceWait(entry.response);
            wakeLoader(data);
            return toResponse(data);
          }
        } catch (error) {
          handlers.onError('list on hold', error);
        }
      }
      const themeCopy = endpoint === 'browse' && themeToken
        ? readBody(args[0] instanceof Request ? args[0].clone() : args[0], args[1]).catch(() => '') : null;
      let response = await originalFetch.apply(self, args);
      if (!response.ok) return response;
      try {
        const themeData = themeCopy && await receiveTheme(response, themeCopy);
        if (themeData) response = toResponse(themeData, response);
        if (handlers.isActive() === false) return response;
        const data = themeData || await response.clone().json();
        const surface = themeData ? HOME : findSurface(endpoint, data);
        const videos = surface ? readVideos(data) : [];
        if (surface === HOME) {
          if (!themeData) {
            resetThemes(data);
            extendHome(data);
            response = toResponse(data, response);
          }
          homeEnded = isLastList(data);
        }
        if (!videos.length) {
          // Only Shorts, for example: nothing to check, but it still counts as a poor load.
          if (surface && isFeedLoad(data) && !isLastList(data)) await handlers.onEmptyLoad();
          return response;
        }
        await announceWait(filterMore(data, endpoint, surface));
        wakeLoader(data);
        return toResponse(data, response);
      } catch (error) {
        handlers.onError(endpoint, error);
        return response;
      }
    }

    // Click on a video: the "player" part goes through at once, so the video is not delayed.
    // The suggestions follow the same path as on a first page.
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
      } catch (error) { /* unreadable address: not for us */ }
      if (!match) return originalFetch.apply(this, arguments);
      if (match[1] === 'get_watch') return fetchWatch(this, arguments);
      if (match[1] !== 'player') return fetchList(match[1], this, [...arguments]);

      const promise = originalFetch.apply(this, arguments);
      promise.then((response) => (response.ok ? response.clone().json().then(receivePlayer) : null))
        .catch(() => { /* request cancelled or unreadable: ignore it */ });
      return promise;
    };

    // --- 3. End of the home page ---
    function checkHomeEnd() {
      const page = document.documentElement;
      const isVisible = homeEnded && location.pathname === '/' && handlers.isActive() === true &&
        window.scrollY + window.innerHeight > page.scrollHeight - 300;
      if (isVisible === homeEndVisible) return;
      homeEndVisible = isVisible;
      handlers.onHomeEnd(isVisible);
    }
    document.addEventListener('scroll', checkHomeEnd, { passive: true });

    // --- 4. Page change ---
    document.addEventListener('yt-navigate-start', () => {
      audioDoneFor = null;
      handlers.onNavigate();
    });
    // Media events do not bubble, but they can be caught on their way down (third argument).
    for (const name of ['loadeddata', 'playing']) {
      document.addEventListener(name, () => {
        try {
          if (handlers.isActive() && restoreOriginalAudio()) handlers.onAudioRestored();
        } catch (error) {
          audioDoneFor = currentVideoId();   // do not insist on this video
          handlers.onError('original audio', error);
        }
      }, true);
    }
    document.addEventListener('yt-navigate-finish', () => {
      updateShorts();
      checkHomeEnd();
      for (const delay of [0, 300, 1000, 3000]) setTimeout(markShortsFilter, delay);
      if (location.pathname !== '/watch') return;
      const player = document.getElementById('movie_player');
      if (player && typeof player.getPlayerResponse === 'function') receivePlayer(player.getPlayerResponse());
    });
  }

  // ---------- Spoken language and original title ----------
  // The only requests added by the extension, sent without cookies (credentials: 'omit'):
  // they are not tied to the user's account and do not change the watch history.

  // Only ask for the fields we need: ~3 KB per video instead of ~250 KB.
  const FIELDS = 'playabilityStatus(status,reason),videoDetails(videoId,title,channelId,shortDescription),' +
    'captions(playerCaptionsTracklistRenderer(captionTracks(languageCode,kind))),' +
    'streamingData(adaptiveFormats(audioTrack,xtags))';

  // YouTube requires two version numbers, which the page already contains.
  async function readVersions() {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const config = window.ytcfg;
      const client = config && config.get && config.get('INNERTUBE_CLIENT_VERSION');
      const player = config && config.get && config.get('STS');
      if (client && player) return { client, player };
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('version numbers not found');
  }

  // YouTube sometimes answers "Sign in to confirm you're not a bot" when it receives many requests.
  // We do not insist: main.js stops asking for a while.
  function isRefusal(data) {
    const status = (data && data.playabilityStatus) || {};
    return status.status === 'LOGIN_REQUIRED' && !data.videoDetails && /\b(ro)?bot/i.test(status.reason || '');
  }

  // 1st choice: the player information, with the spoken language AND the original title.
  // complete = false if YouTube answered but the video is not playable (language may be missing).
  async function fetchDetails(videoId) {
    const versions = await readVersions();
    const response = await originalFetch.call(window,
      `/youtubei/v1/player?prettyPrint=false&fields=${encodeURIComponent(FIELDS)}`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB', clientVersion: versions.client } },
          playbackContext: { contentPlaybackContext: { signatureTimestamp: versions.player } },
          videoId
        }),
        signal: AbortSignal.timeout(5000)
      });
    if (!response.ok) throw new Error(`the player answered ${response.status}`);
    const data = await response.json();
    if (isRefusal(data)) throw Object.assign(new Error('YouTube refuses more requests'), { refused: true });
    const info = readPlayer(data);
    if (!info || !info.title) throw new Error('player answer without a title');
    return { ...info, complete: Boolean(data.playabilityStatus && data.playabilityStatus.status === 'OK') };
  }

  // 2nd choice, if the first one fails: oEmbed, the public address used to embed a video.
  // It only gives the original title. { missing: true } = private or non-embeddable video.
  async function fetchOriginalTitle(videoId) {
    const target = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const response = await originalFetch.call(window, `/oembed?format=json&url=${target}`, {
      credentials: 'omit',
      signal: AbortSignal.timeout(5000)
    });
    if ([400, 401, 403, 404].includes(response.status)) return { missing: true };
    if (!response.ok) throw new Error(`oEmbed answered ${response.status}`);
    const data = await response.json();
    return data.title ? { title: data.title } : { missing: true };
  }

  globalThis.EOY_YouTube = { listen, fetchDetails, fetchOriginalTitle, currentVideoId, hideShorts, loadAhead, readVideos, readPlayer, findSurface, applyActions, createSplitter, isRefusal, isLastList, splitList, readThemes, createThemeLoader, convertTheme };
})();
