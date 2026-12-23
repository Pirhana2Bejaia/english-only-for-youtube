// Test titles: [title, accepted answers].
// To add a case, copy a line and change the title.
const TITLE_CASES = {
  'French titles': [
    ["QUI EST L'IMPOSTEUR ? (ft Mister V, Jonathan Cohen)", ['other']],
    ['100 PERSONNES RÉPONDENT AUX PIRES DILEMMES (ft Inoxtag, Adèle)', ['other']],
    ['LE PIRE DUO VA EN PRISON (ft Joyca, Théodort & Billy)', ['other']],
    ["J'ai construit une maison dans les arbres", ['other']],
    ['Pourquoi les avions ne volent pas plus vite', ['other']],
    ['JANCOVICI recadre MEDIAPART sur le NUCLEAIRE', ['other', 'uncertain']],
    ['Comment apprendre une langue en 3 mois', ['other']]
  ],
  'English titles': [
    ['I Recreated Video Games in Real Life', ['english']],
    ['100 People Vs World’s Biggest Trap!', ['english', 'uncertain']],
    ['Why Planes Don’t Fly Faster', ['english', 'uncertain']],
    ['How to learn a language in 3 months', ['english']],
    ['The Insane Engineering of the SR-71 Blackbird', ['english']],
    ['What Happens If You Fall Into a Black Hole?', ['english']],
    ['I tried every Pokémon game so you don’t have to', ['english']],
    ['How the French Revolution changed the world', ['english']]
  ],
  'Mixed titles (never "english")': [
    ["J'ai testé le MEILLEUR street food in New York", ['other', 'uncertain']],
    ['On joue à Minecraft with friends', ['other', 'uncertain']],
    ['PSY - GANGNAM STYLE(강남스타일) M/V', ['uncertain']],
    ['My morning routine : ma vie à Paris', ['other', 'uncertain']],
    ['Unboxing du nouveau iPhone, best of the year ?', ['other', 'uncertain']]
  ],
  'Very short titles (never "english")': [
    ['Vlog', ['uncertain']],
    ['Highlights', ['uncertain']],
    ['Paris', ['uncertain']],
    ['Me at the zoo', ['english', 'uncertain']],
    ['The End', ['uncertain']],
    ['2026', ['uncertain']],
    ['🔥🔥🔥', ['uncertain']],
    ['', ['uncertain']]
  ],
  'Other languages': [
    ['¿Por qué el cielo es azul?', ['other']],
    ['Eu construí uma casa em 24 horas', ['other']],
    ['Warum ist der Himmel blau und nicht grün', ['other']],
    ['Perché il cielo è blu', ['other']],
    ['Waarom is de lucht blauw en niet groen', ['other']],
    ['Dünyanın en iyi şehri nasıl bir yer', ['other']],
    ['Почему небо голубое', ['other']],
    ['世界で一番大きいピザを作ってみた', ['other']],
    ['لماذا السماء زرقاء', ['other']]
  ],
  'Seen on a real home page (2026-12-23)': [
    ['ON CRÉE UN ROBOT', ['other']],
    ['DEUX PARISIENS DÉCOUVRENT LA FRANCE ?! (GeoGuessr)', ['other']],
    ['iShowSpeed & Jamal BREAK CHARACTER After Rudi Calls Him FAT 😭💀', ['english']],
    ['Pourquoi les couvertures de livres françaises sont si fades', ['other']],
    ['ON PIÈGE DES COACHS AVEC DES JOUEURS PROS (ft. Gotaga, Squeezie)', ['other']],
    ['BÊTISIER : FAIRE UN 2EME ALBUM - MISTER V', ['other']],
    ['Derniers réglages avant la retraite de Jake Paul.', ['other']],
    ['the art of becoming disgustingly locked in (even if you\'re a lazy student)', ['english']],
    ['40 INCONNUS essaient de nous impressionner (ft Seb Sofyan)', ['other']],
    ['Quel iPhone acheter en 2027 ?', ['other']],
    ['ANYME VS GMK 😱😡!! IL CONDUIT MA M5 de 800 CHEVAUX 😱😱', ['other']],
    ['Claude Opus 5.6 / Sonnet 5.6 expliqués en 6 minutes (sans hype) ', ['other']],
    ['Mister V : Compilation Best Vines Française !', ['other', 'uncertain']],
    ['Return My Serve, Win £100 [London]', ['english', 'uncertain']],
    ['BEST OF 2026', ['uncertain']],
    ['Xu Xin at 17', ['uncertain']],
    ['TABLETENNIS YELLOW CARDS COMPILATION #19', ['uncertain']]
  ],
  'Never remove because of a name or an accent': [
    ['Mbappé Dembélé Highlights', ['uncertain']],
    ['Les Misérables - I Dreamed a Dream', ['english', 'uncertain']],
    ['Brentford 1 Newcastle United 4 | Premier League Highlights', ['english', 'uncertain']],
    ["Ballon d'Or: Mbappé & Dembélé Skills", ['english', 'uncertain']],
    ['El Niño Explained', ['english', 'uncertain']],
    ['La La Land - Full Soundtrack', ['english', 'uncertain']],
    ['La Casa de Papel Season 5 Ending Explained', ['english', 'uncertain']],
    ['Le Mans 24 Hours 2026 Full Race', ['english', 'uncertain']],
    ['Le Petit Prince read in English', ['english', 'uncertain']]
  ],
  'Traps: proper nouns and music': [
    ['Luis Fonsi - Despacito ft. Daddy Yankee', ['uncertain', 'other']],
    ['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', ['english', 'uncertain']],
    ['Real Madrid vs Barcelona 3-2 Highlights', ['uncertain']],
    ['Paris vlog in French : The embassy, my friends and the Christmas markets', ['uncertain']],
    ['Mix and Twist 2026 : Kiri + Oreo le MEILLEUR COMBO !', ['other', 'uncertain']]
  ]
};

// English titles that YouTube shows translated: slightly less evidence is enough.
const TRANSLATED_CASES = [
  ['Drive Around Earth In Lamborghini, Keep It!', ['english']],
  ['$250,000 Hunger Games In Real Life', ['english']],
  ['Eat Everything In A Grocery Store, Win $1,000,000', ['english']],
  ['J’ai Joué aux Jeux Vidéo dans TOUTES les Classes d’Avion !', ['other']],
  ['Vlog', ['uncertain']]
];

const SPOKEN_CASES = [
  [{ originalAudio: 'en-US', autoCaptions: ['en'] }, 'english'],
  [{ originalAudio: null, autoCaptions: ['en'] }, 'english'],
  [{ originalAudio: 'en-IN', autoCaptions: [] }, 'english'],
  [{ originalAudio: null, autoCaptions: ['fr'] }, 'other'],
  [{ originalAudio: 'ko', autoCaptions: ['ko'] }, 'other'],
  [{ originalAudio: 'fr-FR', autoCaptions: ['en', 'fr'] }, 'other'],
  [{ originalAudio: 'en', autoCaptions: ['fr', 'en'] }, 'english'],
  [{ originalAudio: 'fr-FR', autoCaptions: ['en'] }, 'other'],
  [{ originalAudio: 'en-US', autoCaptions: ['fr-FR', 'es-US'] }, 'english'],
  [{ originalAudio: null, autoCaptions: ['en', 'fr'] }, 'uncertain'],
  [{ originalAudio: null, autoCaptions: [] }, 'uncertain']
];

// Final decision: [title, original track, automatic captions, answer, expected evidence, description].
const VIDEO_CASES = [
  ['BEST OF 2026', null, ['fr'], 'other', 'audio'],
  ['Highlights', null, ['en'], 'english', 'audio'],
  ['Do The French Watch French Cinema? | Easy French 219', null, ['fr'], 'other', 'audio'],
  ['21 recettes rapides pour une délicieuse soirée', null, ['en'], 'other', 'title'],
  ["Le Défilé L'Oréal Paris 2026 - Paris Fashion Week", 'en-US', ['fr-FR', 'en'], 'english', 'audio'],
  ['Quel iPhone acheter en 2027 ?', null, [], 'other', 'title'],
  ['How to learn a language in 3 months', null, [], 'english', 'title'],
  ['Xu Xin at 17', null, [], 'uncertain', 'title'],
  // YouTube announces English captions, but the title or the description says otherwise.
  ['Claude Opus 5.6 / Sonnet 5.6 expliqués en 6 minutes (sans hype)', null, ['en'], 'other', 'title', 'fr'],
  ['Mister V : Compilation Best Vines Française !', null, ['en'], 'other', 'title', 'fr'],
  ['Mister V : Compilation Best Vines Française !', null, [], 'other', 'title', 'fr'],
  ['BEST OF 2026', null, ['en'], 'uncertain', 'title', 'fr'],
  ['BEST OF 2026', null, ['en'], 'english', 'audio', 'en'],
  ['How to learn a language in 3 months', null, ['en'], 'english', 'audio', 'fr'],
  ['BEST OF 2026', 'en-US', [], 'english', 'audio', 'fr']
];

// Playlists, mixes and podcasts: [title, answer for the first video, expected answer].
const COLLECTION_CASES = [
  ["L'Intégrale des OLD THREAD !", 'other', 'other'],
  ['Cuisiner des plats rapides et faciles (spécial étudiant)', 'uncertain', 'other'],
  ['Mix - Misery', 'uncertain', 'uncertain'],
  ['Mix - Misery', 'english', 'english'],
  ['Mix - Misery', 'other', 'other'],
  ['Pixar Theme Songs From Every Film', 'english', 'english'],
  ['The best of the 90s: every song you need to know', 'uncertain', 'english']
];

const DESCRIPTION_CASES = [
  ['Pour aller plus loin dans l’IA, chaque semaine :\nhttps://example.com\n\nEn plein mouvement, une entreprise sort un nouveau modèle gratuit avec des limites doublées.', 'fr'],
  ['In this video, I explain how the new model works and what you can do with it for free.', 'en'],
  ['Instagram: @someone\n#vlog', null],
  ['', null]
];

// Any language: [title, what the browser's detector really answered in Edge, accepted answers].
const DETECTED_CASES = [
  ["Une perf à 28 à aller chercher !", { language: 'fr', reliable: false }, ['other']],
  ["Jouer à GTA 6 rendrait violent ?", { language: 'fr', reliable: false }, ['other']],
  ["Cómo preparar una cena rápida para toda la familia", { language: 'es', reliable: true }, ['other']],
  ["Como fazer pão caseiro sem complicação", { language: 'pt', reliable: false }, ['other']],
  ["So baust du dein eigenes Regal aus Holz", { language: 'de', reliable: false }, ['other']],
  ["Come preparare la pasta fresca in casa", { language: 'it', reliable: false }, ['other']],
  ["Zo maak je zelf een houten tafel", { language: 'nl', reliable: false }, ['other']],
  ["Jak zrobić domowy chleb bez drożdży", { language: 'pl', reliable: false }, ['other']],
  ["Evde kolay ekmek nasıl yapılır", { language: 'tr', reliable: false }, ['other']],
  ["Cara membuat nasi goreng yang enak", { language: 'id', reliable: false }, ['other']],
  ["Så bygger du en egen koja i skogen", { language: 'no', reliable: false }, ['other']],
  ["Cum să faci pâine de casă rapid", { language: 'ro', reliable: false }, ['other']],
  ["Cách nấu phở bò ngon tại nhà", { language: 'vi', reliable: false }, ['other']],
  ["Jak upéct domácí chléb krok za krokem", { language: 'cs', reliable: false }, ['other']],
  ["Hogyan süssünk otthon finom kenyeret", { language: 'hu', reliable: false }, ['other']],
  ["Näin leivot helpon ruisleivän kotona", { language: 'fi', reliable: false }, ['other']],
  ["Sådan bager du nemt rugbrød derhjemme", { language: 'da', reliable: false }, ['other']],
  ["Slik baker du enkelt brød hjemme", { language: 'no', reliable: false }, ['other']],
  ["Kako napraviti domaći kruh bez kvasca", { language: 'bs', reliable: false }, ['other']],
  ["Paano magluto ng masarap na adobo sa bahay", { language: 'fil', reliable: false }, ['other']],
  ["Jinsi ya kupika wali wa nazi nyumbani", { language: 'sw', reliable: false }, ['other']],
  ["Com fer pa casolà sense complicacions", { language: 'ca', reliable: false }, ['other']],
  ["Πώς να φτιάξετε σπιτικό ψωμί", { language: 'el', reliable: true }, ['other']],
  ["Как испечь домашний хлеб", { language: 'ru', reliable: false }, ['other']],
  ["घर पर रोटी कैसे बनाएं", { language: 'hi', reliable: true }, ['other']],
  ["집에서 빵 만드는 방법", { language: 'ko', reliable: false }, ['other']],
  ["Coach Kompany takes on Olise, Lucho & Musiala! 😳 | Two Touch Shootout Challenge", { language: 'en', reliable: true }, ['english']],
  ["Why the World's Most Advanced Chips Depend on One Dutch Company", { language: 'en', reliable: true }, ['english']],
  ["How to Learn So Fast People Assume You're Naturally Gifted", { language: 'en', reliable: true }, ['english']],
  ["Tech News 2304 | Samsung, iPhone 18, OPPO Reno17, Open AI Marriage", { language: 'gl', reliable: false }, ['english', 'uncertain']],
  ["Lazio End Trophy Drought! | INTER-LAZIO | HIGHLIGHTS", { language: 'es', reliable: false }, ['english', 'uncertain']],
  ["Liverpool 2-1 Tottenham | Premier League Highlights", { language: 'fr', reliable: false }, ['english', 'uncertain']],
  ["Luis Fonsi - Despacito ft. Daddy Yankee", { language: 'jv', reliable: false }, ['english', 'uncertain']],
  ["Les Misérables - I Dreamed a Dream", { language: 'ca', reliable: false }, ['english', 'uncertain']],
  ["La Casa de Papel Season 5 Ending Explained", { language: 'fr', reliable: false }, ['english', 'uncertain']],
  ["100 Oddly Satisfying Gaming Moments", { language: 'en', reliable: false }, ['english']],
  ["10 Minutes of Mbappé at His Absolute PEAK 👑", { language: 'en', reliable: false }, ['english']],
  ["MIKA - Popular Song ft. Ariana Grande", { language: 'en', reliable: false }, ['uncertain']],
  ["Lin Gaoyuan vs Wen Ruibo | MS FINAL | 2026", null, ['english', 'uncertain']]
];

// Detector and spoken language together: [title, detected, automatic captions, description, answer].
const DETECTED_VIDEO_CASES = [
  ['Paano magluto ng masarap na adobo sa bahay', { language: 'fil', reliable: false }, [], null, 'other'],
  ['Paano magluto ng masarap na adobo sa bahay', { language: 'fil', reliable: false }, ['en'], 'fil', 'other'],
  ['Hogyan süssünk otthon finom kenyeret', { language: 'hu', reliable: false }, ['en'], null, 'uncertain'],
  ['Hogyan süssünk otthon finom kenyeret', { language: 'hu', reliable: false }, ['hu'], null, 'other'],
  ['Samsung Oppo Vivo Xiaomi 2304', { language: 'gl', reliable: true }, ['en'], 'en', 'english'],
  ['Lin Gaoyuan vs Wen Ruibo', { language: 'fil', reliable: false }, [], 'zh', 'other'],
  ['Lin Gaoyuan vs Wen Ruibo', { language: 'fil', reliable: false }, ['en'], 'en', 'english']
];

// Channel rule: [verdict of the video, its evidence, points for English, points against, expected answer].
const CHANNEL_CASES = [
  ['uncertain', 'title', 0, 2, 'other'],
  ['uncertain', 'title', 2, 0, 'english'],
  ['uncertain', 'title', 0, 1, 'uncertain'],
  ['uncertain', 'title', 4, 4, 'uncertain'],
  ['uncertain', 'title', 0, 0, 'uncertain'],
  ['english', 'title', 0, 2, 'english'],
  ['english', 'title', 0, 4, 'other'],
  ['english', 'audio', 0, 20, 'english'],
  ['other', 'title', 20, 0, 'other']
];

// Channels known well enough: [shown title, dubbed, points for English, points against, expected answer].
// null = ask YouTube.
const SETTLED_CASES = [
  ['Pourquoi les couvertures sont si fades', false, 0, 6, 'other'],
  ['How to learn anything you want', false, 0, 6, 'other'],
  ['How to learn anything you want', false, 6, 0, 'english'],
  ['How to learn anything you want', false, 4, 0, null],
  ['How to learn anything you want', false, 6, 2, null],
  ['How to learn anything you want', true, 6, 0, null],
  ['Comment apprendre tout ce que vous voulez', false, 6, 0, null]
];
