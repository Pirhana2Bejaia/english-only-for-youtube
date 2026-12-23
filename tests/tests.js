// Runs every test and shows the result in the page.

const { classifyTitle, classifySpoken, classifyVideo, classifyCollection, applyChannel, settleByChannel, detectLanguage } = EOY_Language;
const { readVideos, readPlayer, findSurface, applyActions, createSplitter, hideShorts, isRefusal, isLastList, splitList, readThemes, createThemeLoader, convertTheme } = EOY_YouTube;
let passed = 0;
let failed = 0;

function section(name, rows) {
  const title = document.createElement('h2');
  title.textContent = name;
  const table = document.createElement('table');
  for (const [ok, ...cells] of rows) {
    if (ok) passed += 1; else failed += 1;
    const row = table.insertRow();
    row.insertCell().textContent = ok ? 'Passed' : 'FAILED';
    row.cells[0].className = ok ? 'ok' : 'ko';
    for (const cell of cells) row.insertCell().textContent = cell;
  }
  document.getElementById('results').append(title, table);
}

for (const [name, cases] of Object.entries(TITLE_CASES)) {
  section(name, cases.map(([title, accepted]) => {
    const { verdict, reason } = classifyTitle(title);
    return [accepted.includes(verdict), title || '(empty)', verdict, reason];
  }));
}

section('Titles translated by YouTube', TRANSLATED_CASES.map(([title, accepted]) => {
  const { verdict, reason } = classifyTitle(title, true);
  return [accepted.includes(verdict), title, verdict, reason];
}));

section('Any language, with the browser\'s detector', DETECTED_CASES.map(([title, detected, accepted]) => {
  const { verdict, reason } = classifyTitle(title, false, detected);
  return [accepted.includes(verdict), title, verdict, reason];
}));

section('Detector and spoken language together',
  DETECTED_VIDEO_CASES.map(([title, detected, autoCaptions, descriptionLanguage, expected]) => {
    const { verdict, reason } = classifyVideo({ title, detected, autoCaptions, descriptionLanguage });
    return [verdict === expected, `${title} [${autoCaptions.join(', ') || '-'} / ${descriptionLanguage || '-'}]`, verdict, reason];
  }));

section('Spoken language', SPOKEN_CASES.map(([input, expected]) => {
  const { verdict, reason } = classifySpoken(input);
  return [verdict === expected, JSON.stringify(input), verdict, reason];
}));

section('Final decision (audio + title)', VIDEO_CASES.map(([title, originalAudio, autoCaptions, verdict, source, descriptionLanguage]) => {
  const result = classifyVideo({ title, translated: false, originalAudio, autoCaptions, descriptionLanguage });
  return [result.verdict === verdict && result.source === source,
    `${title} [${originalAudio || '-'} / ${autoCaptions.join(', ') || '-'} / ${descriptionLanguage || '-'}]`, result.verdict, result.reason];
}));

section('Playlists, mixes and podcasts', COLLECTION_CASES.map(([title, first, expected]) => {
  const { verdict, reason } = classifyCollection(title, { verdict: first, source: 'audio', reason: first });
  return [verdict === expected, `${title} [first video: ${first}]`, verdict, reason];
}));

section('What the channel usually speaks', CHANNEL_CASES.map(([verdict, source, english, other, expected]) => {
  const result = applyChannel({ verdict, source, reason: '' }, { english, other });
  return [result.verdict === expected, `${verdict} (${source}), channel: ${english} / ${other}`, result.verdict, result.reason];
}));

section('Channel known well enough to ask nothing', SETTLED_CASES.map(([shownTitle, dubbed, english, other, expected]) => {
  const result = settleByChannel({ shownTitle, dubbed }, { english, other });
  const verdict = result ? result.verdict : null;
  return [verdict === expected, `${shownTitle}${dubbed ? ' (dubbed)' : ''}, channel: ${english} / ${other}`, verdict, result ? result.reason : 'ask YouTube'];
}));

section('Language of a description', DESCRIPTION_CASES.map(([text, expected]) => {
  const language = detectLanguage(text);
  return [language === expected, text || '(empty)', String(language)];
}));

// Fake YouTube answers, reduced to the essentials (format seen on 2026-12-23).
const label = (kind, lang) => btoa(`\n\r\n\x05acont\x12${String.fromCharCode(kind.length)}${kind}` +
  `\n\x0a\n\x04lang\x12${String.fromCharCode(lang.length)}${lang}`);
const list = {
  a: { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'Old ' }, { text: 'format' }] },
    ownerText: { runs: [{ navigationEndpoint: { browseEndpoint: { browseId: 'UCaaaaaaaaaaaaaaaaaaaaaa' } } }] } } },
  b: [{ lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId: 'bbbbbbbbbbb',
    metadata: { lockupMetadataViewModel: { title: { content: 'New format' } } } } }],
  c: { lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST', contentId: 'PLxxx',
    rendererContext: { commandContext: { onTap: { innertubeCommand: { watchEndpoint: { videoId: 'ddddddddddd' } } } } },
    metadata: { lockupMetadataViewModel: { title: { content: 'Playlist' } } } } },
  d: { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { simpleText: 'Duplicate' } } }
};
const dubbed = {
  videoDetails: { videoId: 'ccccccccccc', title: 'Hello' },
  streamingData: { adaptiveFormats: [
    { mimeType: 'video/mp4' },
    { audioTrack: { audioIsDefault: true }, xtags: label('dubbed', 'fr') },
    { audioTrack: { audioIsDefault: false }, xtags: label('original', 'en-US') }] },
  captions: { playerCaptionsTracklistRenderer: { captionTracks: [
    { languageCode: 'fr' }, { languageCode: 'en', kind: 'asr' }] } }
};
const home = { responseContext: { serviceTrackingParams: [
  { params: [{ key: 'browse_id', value: 'FEwhat_to_watch' }] }] } };

function check(name, actual, expected) {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  return [a === b, name, a];
}
section('Reading YouTube data', [
  check('Both formats and the playlist read, duplicate ignored', readVideos(list), [
    { id: 'aaaaaaaaaaa', shownTitle: 'Old format', dubbed: false, channelId: 'UCaaaaaaaaaaaaaaaaaaaaaa' },
    { id: 'bbbbbbbbbbb', shownTitle: 'New format', dubbed: false, channelId: null },
    { id: 'PLxxx', shownTitle: 'Playlist', dubbed: false, isCollection: true, firstVideoId: 'ddddddddddd' }]),
  check('Unknown structure: no video, no error', readVideos({ x: { y: [1, null, 'z'] } }), []),
  check('Empty answer: no error', [readVideos(null), readPlayer({}), readPlayer(null)], [[], null, null]),
  check('Dubbed video: original and dub told apart', readPlayer(dubbed),
    { id: 'ccccccccccc', title: 'Hello', channelId: null, description: '', originalAudio: 'en-US', playingAudio: 'fr', autoCaptions: ['en'] }),
  check('"Not a bot" refusal recognized, age limit and normal answer ignored', [
    { playabilityStatus: { status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' } },
    { playabilityStatus: { status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm your age' } },
    { playabilityStatus: { status: 'OK' }, videoDetails: {} }].map(isRefusal), [true, false, false]),
  check('Home page recognized, channel page ignored',
    [findSurface('browse', home), findSurface('browse', {})], ['home', null])
]);

// A fake home page: 3 videos, a shelf, some Shorts and the loader.
const box = (id, badges) => ({ richItemRenderer: { content: { lockupViewModel: {
  contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId: id, metadata: { lockupMetadataViewModel: {
    title: { content: `Title ${id}` }, metadata: { contentMetadataViewModel: { metadataRows: badges ? [{ badges }] : [] } } } } } } } });
const fakeHome = () => ({ contents: [
  box('english0001'), box('french00001'), box('unsure00001'),
  { richSectionRenderer: { content: { richShelfRenderer: { contents: [box('french00002')] } } } },
  { richSectionRenderer: { content: { richShelfRenderer: { contents: [{ shortsLockupViewModel: {} }] } } } },
  { continuationItemRenderer: {} }] });
const actions = new Map([['english0001', { action: 'keep', title: 'The original title' }], ['french00001', { action: 'remove' }],
  ['unsure00001', { action: 'badge', title: null }], ['french00002', { action: 'remove' }]]);
const filtered = fakeHome();
applyActions(filtered, actions, 'Unverified');
const untouched = fakeHome();
applyActions(untouched, new Map(), 'Unverified');
const strange = { contents: [{ videoRenderer: null }, 'text', null, { other: { contents: [1, 2] } }] };
const strangeBefore = JSON.stringify(strange);
applyActions(strange, actions, 'x');

// Splitter: whatever the size of the chunks, only piece "b" must change.
const stream = '[{"a":"brace } and \\" quote {"}\r\n,{"b":[1,{"c":"]"}]}]';
const split = (size) => {
  const splitter = createSplitter((text) => (JSON.parse(text).b ? '{"b":2}' : text));
  let output = '';
  for (let i = 0; i < stream.length; i += size) output += splitter.push(stream.slice(i, i + size));
  return output + splitter.end();
};
const expectedStream = stream.replace('{"b":[1,{"c":"]"}]}', '{"b":2}');
const single = createSplitter((text) => text.replace('1', '2'));

const moreHome = (...items) => ({ onResponseReceivedActions: [
  { appendContinuationItemsAction: { targetId: 'browse-feedFEwhat_to_watch', continuationItems: items } }] });
const homeVideo = { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { simpleText: 'A video' } } };
section('End of the home page', [
  check('With a loader, there is more to come', isLastList(moreHome(homeVideo, { continuationItemRenderer: {} })), false),
  check('Without a loader, this is the end', isLastList(moreHome(homeVideo)), true),
  check('An empty last list is the end too', isLastList(moreHome()), true),
  check('An answer that is not a list says nothing', isLastList({ responseContext: {} }), false)
]);

const richItem = (id) => ({ richItemRenderer: { content: { videoRenderer: { videoId: id, title: { simpleText: `Title ${id}` } } } } });
const homeShelf = (...ids) => ({ richSectionRenderer: { content: { richShelfRenderer: { contents: ids.map(richItem) } } } });
const filterShelf = (shelf, ...removed) => {
  const list = { contents: [richItem('before00001'), shelf, richItem('after000001')] };
  const actionsById = new Map(readVideos(list).map(({ id }) => [id, { action: removed.includes(id) ? 'remove' : 'keep' }]));
  applyActions(list, actionsById, 'Unverified');
  return list.contents.map((element) => (element.richSectionRenderer ? `shelf of ${readVideos(element).length}`
    : element.richItemRenderer.content.videoRenderer.videoId));
};
const fourIds = ['shelf000001', 'shelf000002', 'shelf000003', 'shelf000004'];
section('Home page shelves (3 videos per row here)', [
  check('Too few videos left: they join the main list', filterShelf(homeShelf(...fourIds), 'shelf000001', 'shelf000003'),
    ['before00001', 'shelf000002', 'shelf000004', 'after000001']),
  check('Enough videos to fill a row: the shelf stays', filterShelf(homeShelf(...fourIds), 'shelf000001'),
    ['before00001', 'shelf of 3', 'after000001']),
  check('Nothing left: the shelf goes away', filterShelf(homeShelf(...fourIds), ...fourIds), ['before00001', 'after000001']),
  check('Nothing removed: a small shelf stays as YouTube made it', filterShelf(homeShelf('shelf000001')),
    ['before00001', 'shelf of 1', 'after000001'])
]);

const manyVideos = Array.from({ length: 20 }, (_, index) => (
  { videoRenderer: { videoId: `video${String(index).padStart(6, '0')}`, title: { simpleText: 'A video' } } }));
const realLoader = { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: 'YOUTUBE' } } } };
const longList = moreHome(...manyVideos, realLoader);
const restOfList = splitList(longList, 'EOYtest');
const readTokens = (data) => data.onResponseReceivedActions[0].appendContinuationItemsAction.continuationItems
  .filter((element) => element.continuationItemRenderer)
  .map((element) => element.continuationItemRenderer.continuationEndpoint.continuationCommand.token);
section('Long list shown in parts', [
  check('Every video is kept, in the same order',
    [...readVideos(longList), ...readVideos(restOfList)].map((video) => video.id), manyVideos.map((item) => item.videoRenderer.videoId)),
  check('The first part has 9 videos', readVideos(longList).length, 9),
  check('Our loader ends the first part, YouTube\'s ends the rest', [readTokens(longList), readTokens(restOfList)], [['EOYtest'], ['YOUTUBE']]),
  check('A list without a loader is not cut', splitList(moreHome(...manyVideos), 'EOYtest'), null),
  check('A short list is not cut', splitList(moreHome(homeVideo, realLoader), 'EOYtest'), null)
]);

const chip = (token, isSelected = false) => ({ chipCloudChipRenderer: { isSelected, navigationEndpoint: token
  ? { continuationCommand: { token, request: 'BROWSE', command: { showReloadUiCommand: {} } } } : undefined } });
const homePage = (...chips) => ({ contents: { header: { feedFilterChipBarRenderer: { contents: chips } } } });
const themeAnswer = { onResponseReceivedActions: [{ reloadContinuationItemsCommand: { targetId: 'browse-feedFEwhat_to_watch',
  continuationItems: [...fourIds.map(richItem), realLoader] } }] };
const readThemeTokens = (data) => (readThemes(data) || []).map((theme) => theme.continuationCommand.token);
const converted = convertTheme(themeAnswer, new Set(['shelf000002']));
section('Longer home page', [
  check('Themes: neither "All" nor the last three buttons',
    readThemeTokens(homePage(chip(null, true), chip('music'), chip('games'), chip('recent'), chip('watched'), chip('new'))), ['music', 'games']),
  check('Nothing is added to a theme chosen by the user', readThemes(themeAnswer), []),
  check('An answer without themes changes nothing', readThemes(moreHome(homeVideo)), null),
  check('The theme no longer replaces the page: videos are added, without repeats or its loader',
    [readVideos(converted).map((video) => video.id), isLastList(converted)], [['shelf000001', 'shelf000003', 'shelf000004'], true]),
  check('Our loader keeps the token but not the "replace the page" command',
    createThemeLoader(chip('music').chipCloudChipRenderer.navigationEndpoint).continuationItemRenderer.continuationEndpoint.continuationCommand,
    { token: 'music', request: 'BROWSE' })
]);

section('Streamed answer', [
  check('Chunks of 1, 3, 7 and 1000 characters', [1, 3, 7, 1000].map((size) => split(size) === expectedStream),
    [true, true, true, true]),
  check('Answer without a list', single.push('{"a":1}') + single.end(), '{"a":2}')
]);

section('Filtering', [
  check('Only English and uncertain videos remain, in the same order',
    readVideos(filtered).map((video) => video.id), ['english0001', 'unsure00001']),
  check('The emptied shelf goes away, the Shorts and the loader stay', filtered.contents.length, 4),
  check('Badge only on the uncertain video',
    filtered.contents.slice(0, 2).map((element) => JSON.stringify(element).includes('Unverified')), [false, true]),
  check('The translated title is replaced by the original one',
    readVideos(filtered).map((video) => video.shownTitle), ['The original title', 'Title unsure00001']),
  check('Without a decision, nothing changes', JSON.stringify(untouched) === JSON.stringify(fakeHome()), true),
  check('Unknown structure left untouched', JSON.stringify(strange) === strangeBefore, true),
  check('"Dubbed" badge recognized', readVideos({ x: [box('dubbed00001',
    [{ badgeViewModel: { iconName: 'PERSON_RADAR_FILLED' } }])] })[0].dubbed, true)
]);

// Shorts: a few fake elements, visible or not depending on the option.
const page = document.createElement('div');
page.innerHTML = `
  <ytd-guide-entry-renderer class="short"><a title="Shorts">Shorts</a></ytd-guide-entry-renderer>
  <ytd-mini-guide-entry-renderer class="short"><a aria-label="Shorts">Shorts</a></ytd-mini-guide-entry-renderer>
  <yt-tab-shape class="short" tab-title="Shorts">Shorts</yt-tab-shape>
  <ytd-rich-section-renderer class="short"><ytm-shorts-lockup-view-model>x</ytm-shorts-lockup-view-model></ytd-rich-section-renderer>
  <ytd-video-renderer class="short"><a href="/shorts/aaaaaaaaaaa">x</a></ytd-video-renderer>
  <ytd-guide-entry-renderer><a title="Home">Home</a></ytd-guide-entry-renderer>
  <yt-tab-shape tab-title="Videos">Videos</yt-tab-shape>
  <ytd-rich-section-renderer><a href="/watch?v=aaaaaaaaaaa">x</a></ytd-rich-section-renderer>
  <ytd-video-renderer><a href="/watch?v=aaaaaaaaaaa">x</a></ytd-video-renderer>`;
document.body.append(page);
const hiddenCount = (selector) => [...page.querySelectorAll(selector)]
  .filter((element) => getComputedStyle(element).display === 'none').length;
const countHidden = () => [hiddenCount(':scope > .short'), hiddenCount(':scope > :not(.short)')];
hideShorts(true);
const whenHidden = countHidden();
hideShorts(false);
const whenShown = countHidden();
page.remove();

section('Hide Shorts', [
  check('Option on: the 5 Shorts elements are hidden, the 4 others stay', whenHidden, [5, 0]),
  check('Option off: everything is visible', whenShown, [0, 0])
]);

document.getElementById('summary').textContent = `${passed} passed, ${failed} failed`;
document.title = `${failed ? 'FAILED' : 'OK'} — ${document.title}`;
