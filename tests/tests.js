// Lance tous les tests et affiche le résultat dans la page.

const { classifyTitle, classifySpoken } = EOY_Language;
const { readVideos, readPlayer, findSurface } = EOY_YouTube;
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
    { id: 'aaaaaaaaaaa', shownTitle: 'Ancien format' }, { id: 'bbbbbbbbbbb', shownTitle: 'Nouveau format' }]),
  check('Structure inconnue : aucune vidéo, aucune erreur', readVideos({ x: { y: [1, null, 'z'] } }), []),
  check('Réponse vide : aucune erreur', [readVideos(null), readPlayer({}), readPlayer(null)], [[], null, null]),
  check('Vidéo doublée : original et doublage distingués', readPlayer(dubbed),
    { id: 'ccccccccccc', title: 'Hello', originalAudio: 'en-US', playingAudio: 'fr', autoCaptions: ['en'] }),
  check('Accueil reconnu, page de chaîne ignorée',
    [findSurface('browse', home), findSurface('browse', {})], ['accueil', null])
]);

document.getElementById('summary').textContent = `${passed} réussis, ${failed} échecs`;
document.title = `${failed ? 'ÉCHEC' : 'OK'} — ${document.title}`;
