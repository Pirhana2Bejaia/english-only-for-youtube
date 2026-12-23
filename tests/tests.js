// Lance tous les tests et affiche le résultat dans la page.

const { classifyTitle, classifySpoken, classifyVideo } = EOY_Language;
const { readVideos, readPlayer, findSurface, applyActions, createSplitter } = EOY_YouTube;
let passed = 0;
let failed = 0;

function section(name, rows) {
  const title = document.createElement('h2');
  title.textContent = name;
  const table = document.createElement('table');
  for (const [ok, ...cells] of rows) {
    if (ok) passed += 1; else failed += 1;
    const row = table.insertRow();
    row.insertCell().textContent = ok ? 'Réussi' : 'ÉCHEC';
    row.cells[0].className = ok ? 'ok' : 'ko';
    for (const cell of cells) row.insertCell().textContent = cell;
  }
  document.getElementById('results').append(title, table);
}

for (const [name, cases] of Object.entries(TITLE_CASES)) {
  section(name, cases.map(([title, accepted]) => {
    const { verdict, reason } = classifyTitle(title);
    return [accepted.includes(verdict), title || '(vide)', verdict, reason];
  }));
}

section('Titres traduits par YouTube', TRANSLATED_CASES.map(([title, accepted]) => {
  const { verdict, reason } = classifyTitle(title, true);
  return [accepted.includes(verdict), title, verdict, reason];
}));

section('Langue parlée', SPOKEN_CASES.map(([input, expected]) => {
  const { verdict, reason } = classifySpoken(input);
  return [verdict === expected, JSON.stringify(input), verdict, reason];
}));

section('Décision finale (audio + titre)', VIDEO_CASES.map(([title, originalAudio, autoCaptions, verdict, source]) => {
  const result = classifyVideo({ title, translated: false, originalAudio, autoCaptions });
  return [result.verdict === verdict && result.source === source,
    `${title} [${originalAudio || '-'} / ${autoCaptions.join(', ') || '-'}]`, result.verdict, result.reason];
}));

// Fausses réponses YouTube, réduites à l'essentiel (format relevé le 23/12/2026).
const label = (kind, lang) => btoa(`\n\r\n\x05acont\x12${String.fromCharCode(kind.length)}${kind}` +
  `\n\x0a\n\x04lang\x12${String.fromCharCode(lang.length)}${lang}`);
const list = {
  a: { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'Ancien ' }, { text: 'format' }] } } },
  b: [{ lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId: 'bbbbbbbbbbb',
    metadata: { lockupMetadataViewModel: { title: { content: 'Nouveau format' } } } } }],
  c: { lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST', contentId: 'PLxxx',
    metadata: { lockupMetadataViewModel: { title: { content: 'Playlist' } } } } },
  d: { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { simpleText: 'Doublon' } } }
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
section('Lecture des données YouTube', [
  check('Deux formats lus, playlist et doublon ignorés', readVideos(list), [
    { id: 'aaaaaaaaaaa', shownTitle: 'Ancien format', dubbed: false },
    { id: 'bbbbbbbbbbb', shownTitle: 'Nouveau format', dubbed: false }]),
  check('Structure inconnue : aucune vidéo, aucune erreur', readVideos({ x: { y: [1, null, 'z'] } }), []),
  check('Réponse vide : aucune erreur', [readVideos(null), readPlayer({}), readPlayer(null)], [[], null, null]),
  check('Vidéo doublée : original et doublage distingués', readPlayer(dubbed),
    { id: 'ccccccccccc', title: 'Hello', originalAudio: 'en-US', playingAudio: 'fr', autoCaptions: ['en'] }),
  check('Accueil reconnu, page de chaîne ignorée',
    [findSurface('browse', home), findSurface('browse', {})], ['accueil', null])
]);

// Une fausse page d'accueil : 3 vidéos, une rangée, des Shorts et le chargeur de la suite.
const box = (id, badges) => ({ richItemRenderer: { content: { lockupViewModel: {
  contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId: id, metadata: { lockupMetadataViewModel: {
    title: { content: id }, metadata: { contentMetadataViewModel: { metadataRows: badges ? [{ badges }] : [] } } } } } } } });
const fakeHome = () => ({ contents: [
  box('english0001'), box('french00001'), box('unsure00001'),
  { richSectionRenderer: { content: { richShelfRenderer: { contents: [box('french00002')] } } } },
  { richSectionRenderer: { content: { richShelfRenderer: { contents: [{ shortsLockupViewModel: {} }] } } } },
  { continuationItemRenderer: {} }] });
const actions = new Map([['english0001', 'keep'], ['french00001', 'remove'],
  ['unsure00001', 'badge'], ['french00002', 'remove']]);
const filtered = fakeHome();
applyActions(filtered, actions, 'Non vérifiée');
const untouched = fakeHome();
applyActions(untouched, new Map(), 'Non vérifiée');
const strange = { contents: [{ videoRenderer: null }, 'texte', null, { autre: { contents: [1, 2] } }] };
const strangeBefore = JSON.stringify(strange);
applyActions(strange, actions, 'x');

// Découpeur : quelle que soit la taille des paquets, seul le morceau « b » doit changer.
const stream = '[{"a":"accolade } et \\" guillemet {"}\r\n,{"b":[1,{"c":"]"}]}]';
const split = (size) => {
  const splitter = createSplitter((text) => (JSON.parse(text).b ? '{"b":2}' : text));
  let output = '';
  for (let i = 0; i < stream.length; i += size) output += splitter.push(stream.slice(i, i + size));
  return output + splitter.end();
};
const expectedStream = stream.replace('{"b":[1,{"c":"]"}]}', '{"b":2}');
const single = createSplitter((text) => text.replace('1', '2'));

section('Réponse reçue au fil de l\'eau', [
  check('Paquets de 1, 3, 7 et 1000 caractères', [1, 3, 7, 1000].map((size) => split(size) === expectedStream),
    [true, true, true, true]),
  check('Réponse sans liste', single.push('{"a":1}') + single.end(), '{"a":2}')
]);

section('Filtrage', [
  check('Seules les vidéos anglaises et incertaines restent, dans le même ordre',
    readVideos(filtered).map((video) => video.id), ['english0001', 'unsure00001']),
  check('La rangée vidée disparaît, les Shorts et le chargeur restent', filtered.contents.length, 4),
  check('Badge seulement sur la vidéo incertaine',
    filtered.contents.slice(0, 2).map((element) => JSON.stringify(element).includes('Non vérifiée')), [false, true]),
  check('Sans décision, rien ne change', JSON.stringify(untouched) === JSON.stringify(fakeHome()), true),
  check('Structure inconnue laissée intacte', JSON.stringify(strange) === strangeBefore, true),
  check('Badge « Doublée » reconnu', readVideos({ x: [box('dubbed00001',
    [{ badgeViewModel: { iconName: 'PERSON_RADAR_FILLED' } }])] })[0].dubbed, true)
]);

document.getElementById('summary').textContent = `${passed} réussis, ${failed} échecs`;
document.title = `${failed ? 'ÉCHEC' : 'OK'} — ${document.title}`;
