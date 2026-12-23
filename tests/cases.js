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
  [{ originalAudio: 'fr', autoCaptions: ['en'] }, 'uncertain'],
  [{ originalAudio: null, autoCaptions: ['en', 'fr'] }, 'uncertain'],
  [{ originalAudio: null, autoCaptions: [] }, 'uncertain']
];
