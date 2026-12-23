// Titres de test : [titre, réponses acceptées].
// Pour ajouter un cas, copie une ligne et change le titre.
const TITLE_CASES = {
  'Titres français': [
    ["QUI EST L'IMPOSTEUR ? (ft Mister V, Jonathan Cohen)", ['other']],
    ['100 PERSONNES RÉPONDENT AUX PIRES DILEMMES (ft Inoxtag, Adèle)', ['other']],
    ['LE PIRE DUO VA EN PRISON (ft Joyca, Théodort & Billy)', ['other']],
    ["J'ai construit une maison dans les arbres", ['other']],
    ['Pourquoi les avions ne volent pas plus vite', ['other']],
    ['JANCOVICI recadre MEDIAPART sur le NUCLEAIRE', ['other', 'uncertain']],
    ['Comment apprendre une langue en 3 mois', ['other']]
  ],
  'Titres anglais': [
    ['I Recreated Video Games in Real Life', ['english']],
    ['100 People Vs World’s Biggest Trap!', ['english', 'uncertain']],
    ['Why Planes Don’t Fly Faster', ['english', 'uncertain']],
    ['How to learn a language in 3 months', ['english']],
    ['The Insane Engineering of the SR-71 Blackbird', ['english']],
    ['What Happens If You Fall Into a Black Hole?', ['english']],
    ['I tried every Pokémon game so you don’t have to', ['english']],
    ['How the French Revolution changed the world', ['english']]
  ],
  'Titres mixtes (jamais « anglais »)': [
    ["J'ai testé le MEILLEUR street food in New York", ['other', 'uncertain']],
    ['On joue à Minecraft with friends', ['other', 'uncertain']],
    ['PSY - GANGNAM STYLE(강남스타일) M/V', ['uncertain']],
    ['My morning routine : ma vie à Paris', ['other', 'uncertain']],
    ['Unboxing du nouveau iPhone, best of the year ?', ['other', 'uncertain']]
  ],
  'Titres très courts (jamais « anglais »)': [
    ['Vlog', ['uncertain']],
    ['Highlights', ['uncertain']],
    ['Paris', ['uncertain']],
    ['Me at the zoo', ['english', 'uncertain']],
    ['The End', ['uncertain']],
    ['2026', ['uncertain']],
    ['🔥🔥🔥', ['uncertain']],
    ['', ['uncertain']]
  ],
  'Autres langues': [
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
  "Vus sur l'accueil (captures du 23/12/2026)": [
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
    ['Return My Serve, Win £100 [London]', ['english', 'uncertain']],
    ['BEST OF 2026', ['uncertain']],
    ['Xu Xin at 17', ['uncertain']],
    ['TABLETENNIS YELLOW CARDS COMPILATION #19', ['uncertain']]
  ],
  'Ne jamais retirer sur un nom ou un accent': [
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
  'Pièges : noms propres et musique': [
    ['Luis Fonsi - Despacito ft. Daddy Yankee', ['uncertain', 'other']],
    ['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', ['english', 'uncertain']],
    ['Real Madrid vs Barcelona 3-2 Highlights', ['uncertain']],
    ['Paris vlog in French : The embassy, my friends and the Christmas markets', ['uncertain']],
    ['Mix and Twist 2026 : Kiri + Oreo le MEILLEUR COMBO !', ['other', 'uncertain']]
  ]
};

// Titres anglais que YouTube affiche traduits : un peu moins d'indices suffisent.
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

// Décision finale : [titre, piste d'origine, sous-titres automatiques, réponse, preuve attendue].
const VIDEO_CASES = [
  ['BEST OF 2026', null, ['fr'], 'other', 'audio'],
  ['Highlights', null, ['en'], 'english', 'audio'],
  ['Do The French Watch French Cinema? | Easy French 219', null, ['fr'], 'other', 'audio'],
  ['21 recettes rapides pour une délicieuse soirée', null, ['en'], 'other', 'titre'],
  ["Le Défilé L'Oréal Paris 2026 - Paris Fashion Week", 'en-US', ['fr-FR', 'en'], 'english', 'audio'],
  ['Quel iPhone acheter en 2027 ?', null, [], 'other', 'titre'],
  ['How to learn a language in 3 months', null, [], 'english', 'titre'],
  ['Xu Xin at 17', null, [], 'uncertain', 'titre']
];
