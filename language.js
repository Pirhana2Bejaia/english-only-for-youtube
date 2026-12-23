// language.js — Devine la langue. Ce fichier ne connaît RIEN de YouTube.
//
// Trois réponses possibles :
//   "english"   = anglais
//   "other"     = pas anglais
//   "uncertain" = on ne sait pas (on préfère le dire plutôt que de se tromper)

(function () {
  'use strict';

  // Petits mots très fréquents dans chaque langue. Un mot présent dans plusieurs
  // langues compte moins : « on » existe en anglais ET en français.
  const COMMON_WORDS = {
    en: `the and of to in is are was were be been it its it's this that these those with for from
      you your i i'm my me we our us they their them he his she her what when where why how who which
      do does did don't doesn't didn't can can't cannot will won't would could should has have had
      not no if but or as at by on an a about into over after before than then there here just only
      every everything everyone most more all any some never ever still again out up down off
      without through while until because let's that's there's i've you're you'll we're
      make made making get got getting go going went build built building try tried trying
      people world life things thing time day days years hours minutes first last best worst
      biggest smallest fastest greatest faster
      new old big real good better great know need want should think learn learning watch
      using used inside behind against became become happened happens explained survived found
      actually really why's how's what's nobody someone something`,
    fr: `le la les un une des du de et est sont était être ce cette ces cet c'est ça je j'ai tu il elle on nous vous
      ils elles mon ma mes ton ta tes son sa ses notre votre leur leurs que qui quoi quand où pourquoi
      comment dans sur sous avec sans pour par plus moins très pas ne n'est n'a jamais toujours tout
      tous toute toutes mais ou donc car si au aux en y a ont fait faire fais va vais peut peux
      j'étais d'un d'une qu'il qu'on qu'est-ce l'on aussi encore après avant entre chez vers
      meilleur meilleure meilleurs pire monde vie jour jours ans heures temps homme femme gens
      nouveau nouvelle grand petit vraiment enfin voici voilà contre personne rien`,
    es: `el la los las un una unos unas de del y es son era fue ser este esta estos estas esto eso yo tú él ella
      nosotros mi mis tu tus su sus que qué quien quién cuando cuándo donde dónde por porque cómo como
      en con sin para más menos muy no nunca siempre todo todos toda todas pero o si al ha han he hay
      hacer hace hice puede puedo así también después antes entre mejor peor mundo vida día días años
      hombre mujer gente nuevo nueva contra nadie nada real
      entrevista completa españa española gobierno`,
    pt: `o a os as um uma uns umas de do da dos das e é são era foi ser este esta isso isto eu você vocês ele ela nós
      meu minha seu sua que quem quando onde por porque como em no na nos nas com sem para pra mais menos
      muito não nunca sempre tudo todos todas mas ou se ao há tem fazer fiz pode também depois antes
      melhor pior mundo vida dia dias anos homem mulher novo nova contra ninguém nada`,
    it: `il lo la i gli le un uno una di del della dei delle e è sono era essere questo questa questi io tu lui lei noi
      mio mia tuo tua suo sua che chi quando dove perché come in nel nella con senza per più meno molto
      non mai sempre tutto tutti tutte ma o se al alla ha hanno ho fare fatto può anche dopo prima tra
      migliore peggiore mondo vita giorno giorni anni uomo donna nuovo nuova contro nessuno niente`,
    de: `der die das den dem des ein eine einen einem einer und ist sind war waren sein dies diese dieser ich du er sie
      wir ihr mein meine dein deine was wer wann wo warum wie in im mit ohne für von vom zu zum zur auf aus
      bei nach mehr weniger sehr nicht kein keine nie immer alles alle aber oder wenn als auch noch
      hat haben habe machen macht kann besten beste welt leben tag tage jahre mann frau neue neuer gegen
      über so geht wird werden deutsch deutsche lernen sprechen verstehen sätze wörter durch`,
    nl: `de het een en is zijn was dit dat deze ik jij je hij zij wij we mijn jouw wat wie wanneer waar waarom hoe
      in met zonder voor van naar op uit bij meer minder zeer niet geen nooit altijd alles alle maar of
      als ook nog heeft hebben heb maken kan beste wereld leven dag dagen jaar man vrouw nieuwe tegen`,
    pl: `i w z na do nie jest są był to ten ta te ja ty on ona my jak co kto kiedy gdzie dlaczego czy się od po
      za dla przez o ale lub już tylko bardzo najlepszy świat życie dzień dni lat nowy`,
    tr: `ve bir bu şu o ben sen biz siz ne kim neden nasıl nerede ile için çok daha en değil var yok ama veya
      gibi kadar sonra önce her hiç dünya hayat gün yıl yeni iyi`,
    id: `yang dan di ke dari ini itu saya aku kamu dia kami kita apa siapa kapan dimana kenapa bagaimana dengan
      tanpa untuk lebih sangat tidak bukan jangan selalu semua tapi atau jika juga sudah bisa ada
      terbaik dunia hidup hari tahun baru orang`,
    sv: `och att det är en ett som på av för med den till inte om jag du han hon vi min mitt din vad vem när var
      varför hur utan mer mycket aldrig alltid allt alla men eller har kan bästa världen dag år ny mot`,
    ro: `și în este sunt un o de la cu fără pentru pe din nu mai cel cea ce cine când unde cum eu tu el ea noi
      meu mea dar sau dacă foarte niciodată totul toți lume viață zi ani nou`
  };

  // Mots anglais courants dans les titres, mais qu'on croise aussi ailleurs :
  // ils comptent moitié moins.
  const ENGLISH_TITLE_WORDS = new Set(`win wins won hit eat eating ate beat lose lost survive escape leave keep
    keeps spend spent hunted ranked built drive drove earth city house home school car money food girls trip travel
    together target grocery store professional athlete deadliest strictest craziest scariest happened morning night
    week weekend month months year christmas lights walk things places history science secret secrets truth story
    explaining explains review tips mistakes easy hard simple beautiful funny moments behind scenes ultimate
    being social after parties meal cooking recipe healthy workout guide beginners english speaking
    full one two three later already another same few many much documentary practice lesson lessons surprising facts
    funniest awesome oddly serious issues cute horse natural entire spot stars calls break breaks character cards
    yellow scores strikers sink end ending dream dreams cheap worth young woman women men kids friends fight
    against season round finally reacts reaction explained visit music nature peaceful calming movie works summary
    spain germany italy japan french german spanish japanese chinese`.split(/\s+/));

  // Mots français courants dans les titres, en plus des petits mots.
  const FRENCH_TITLE_WORDS = new Set(`deux trois quatre cinq six sept huit neuf dix crée créer créé créent découvre
    découvrent découvrir découverte teste testé testent tester piège pièges piégé fin mot mots oublié complet complète
    bon bonne bonnes prof extrait recette recettes facile rapide humour parisien parisiens parisienne joueur joueurs
    dernier derniers dernière dernières première histoire français française françaises vidéo vidéos
    épisode veux veut dois doit devient deviens joue jouer jouent mange manger cuisine maison monter gagne gagner
    réagit réagis réaction raconte explique expliqué secret secrets débat enquête reportage émission santé argent
    apprendre comprendre meurtre guerre école travail nuit semaine mois année années petite petits grande
    vulgarisation scientifique bêtisier astuces remplacé téléphone personnes répondent pires cours voyage japon chine espagne commencer
    seule seul moi parfait nourriture inconnu inconnus essaie essaient rediffusion partie horreur
    quel quelle quels quelles acheter conduit conduire chevaux voiture voitures famille frérot`.split(/\s+/));

  // Beaucoup de mots en -ing sont anglais, sauf ceux que le français a empruntés.
  const BORROWED_ING = new Set(`gaming shopping camping parking marketing streaming training casting coaching meeting
    building planning unboxing footing jogging brushing dressing ring king string boeing beijing trading bowling
    boxing karting living timing lifting stretching`.split(/\s+/));

  // « Paris vlog in French » : le titre est anglais, mais il annonce une autre langue parlée.
  const OTHER_LANGUAGE_NOTICE = /\b(?:in|speaking|speak) (?:french|spanish|german|italian|portuguese|arabic|hindi|japanese|korean|chinese|russian|turkish|dutch|polish)\b|\b(?:vostfr|vost|eng(?:lish)? subs?|english subtitles)\b/i;

  // Lettres qui trahissent une langue autre que l'anglais, même sans petit mot connu.
  const TELLTALE_LETTERS = [
    [/[¿¡ñ]/i, 'es'], [/[ãõ]/i, 'pt'], [/ß/i, 'de'], [/[ğş]|ı/i, 'tr'],
    [/[łżźśćąę]/i, 'pl'], [/[șță]/i, 'ro'], [/å/i, 'sv'],
    [/[ơưđạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, 'vi']
  ];
  const FRENCH_LETTERS = /[éèêëàâîïôùûçœ]/i;

  // Mots accentués courants dans les titres anglais : ils ne prouvent rien.
  const NEUTRAL_WORDS = new Set(['pokémon', 'beyoncé', 'café', 'cafés', 'cliché', 'fiancé',
    'fiancée', 'résumé', 'déjà', 'décor', 'naïve', 'rosé', 'touché', 'exposé', 'façade', "d'or"]);

  const LANGUAGE_NAMES = {
    en: 'anglais', fr: 'français', es: 'espagnol', pt: 'portugais', it: 'italien', de: 'allemand',
    nl: 'néerlandais', pl: 'polonais', tr: 'turc', id: 'indonésien', sv: 'suédois', ro: 'roumain',
    vi: 'vietnamien'
  };

  // Transforme les listes ci-dessus en index : mot -> langues qui l'utilisent.
  const WORD_INDEX = new Map();
  for (const lang of Object.keys(COMMON_WORDS)) {
    for (const word of new Set(COMMON_WORDS[lang].split(/\s+/).filter(Boolean))) {
      if (!WORD_INDEX.has(word)) WORD_INDEX.set(word, []);
      WORD_INDEX.get(word).push(lang);
    }
  }

  // Enlève ce qui n'aide pas : liens, #mots, @noms et invités « (ft Untel) ».
  function cleanTitle(title) {
    return String(title || '')
      .normalize('NFC')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[#@][\p{L}\p{N}_.]+/gu, ' ')
      .replace(/\bUS\b/g, ' ')   // « US Open » n'est pas le mot anglais « us »
      .replace(/[([](?:ft|feat|avec|with)\b[^)\]]*[)\]]/giu, ' ')
      .replace(/[’‘ʼ]/g, "'");
  }

  function splitWords(text) {
    return (text.toLocaleLowerCase('en').match(/\p{L}+(?:['-]\p{L}+)*/gu)) || [];
  }

  // « l'anglais » n'est pas dans la liste, mais « l' » est un indice de français ou d'italien.
  const FRENCH_ELISION = /^(?:l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu)'\p{L}{2,}/u;

  function answer(verdict, reason, language) {
    return { verdict, reason, language: language || null };
  }

  // Analyse un titre d'ORIGINE (pas un titre traduit par YouTube).
  // translated = true si YouTube affiche une autre version du titre : l'original n'est donc
  // probablement pas dans la langue de l'interface, et on demande un peu moins d'indices.
  function classifyTitle(title, translated = false) {
    const text = cleanTitle(title);
    const letters = text.match(/\p{L}/gu) || [];
    if (letters.length === 0) return answer('uncertain', 'aucun mot dans le titre');

    // 1. Alphabet : le cyrillique, l'arabe, le japonais, etc. ne sont pas de l'anglais.
    const latin = text.match(/\p{Script=Latin}/gu) || [];
    const foreignShare = 1 - latin.length / letters.length;
    if (foreignShare >= 0.5) return answer('other', 'alphabet non latin');
    if (foreignShare > 0) return answer('uncertain', 'plusieurs alphabets mélangés');

    // 2. Petits mots : chaque langue marque des points.
    const words = splitWords(text);
    const score = {};
    const hits = {};   // nombre de vrais mots reconnus par langue (les accents ne comptent pas)
    const add = (lang, points) => { score[lang] = (score[lang] || 0) + points; };
    const addWord = (lang, points) => { add(lang, points); hits[lang] = (hits[lang] || 0) + 1; };
    let accentPoints = 0;
    for (const word of words) {
      const langs = WORD_INDEX.get(word);
      if (langs) {
        for (const lang of langs) addWord(lang, 1 / langs.length);
      } else if (FRENCH_ELISION.test(word) && !NEUTRAL_WORDS.has(word)) {
        addWord('fr', 1);
      } else {
        const looksEnglish = ENGLISH_TITLE_WORDS.has(word) || /\p{L}{3,}'s$/u.test(word) ||
          (/^[a-z]{3,}ing$/.test(word) && !BORROWED_ING.has(word));
        if (looksEnglish) addWord('en', 0.5);
        if (FRENCH_TITLE_WORDS.has(word)) addWord('fr', looksEnglish ? 0.5 : 1);
      }
      if (NEUTRAL_WORDS.has(word)) continue;
      const telltale = TELLTALE_LETTERS.find(([letter]) => letter.test(word));
      if (telltale) add(telltale[1], 1);
      else if (FRENCH_LETTERS.test(word) && accentPoints < 1.5) { add('fr', 0.75); accentPoints += 0.75; }
    }
    if (/[¿¡]/.test(text)) { addWord('es', 1.5); addWord('es', 0); }
    if (/\bin english\b/i.test(text)) add('en', 1);

    const english = score.en || 0;
    const [otherLang, other] = Object.entries(score)
      .filter(([lang]) => lang !== 'en')
      .sort((a, b) => b[1] - a[1])[0] || [null, 0];
    const details = `anglais ${english.toFixed(1)} / ` +
      `${otherLang ? LANGUAGE_NAMES[otherLang] : 'autre'} ${other.toFixed(1)}`;

    // 3. Décision. Il faut assez d'indices ET un écart net. Pour retirer une vidéo, il faut en plus
    // deux vrais mots : « Mbappé Dembélé Highlights » a des accents, mais n'est pas forcément français.
    if (other >= 1.4 && other >= english * 2 && hits[otherLang] >= 2) {
      return answer('other', `titre ${LANGUAGE_NAMES[otherLang]} (${details})`, otherLang);
    }
    if (OTHER_LANGUAGE_NOTICE.test(text)) return answer('uncertain', 'le titre annonce une autre langue');
    if (words.length < 4) return answer('uncertain', `titre trop court (${details})`);
    if (english >= (translated ? 1 : 1.8) && english >= other * 2.5) {
      return answer('english', `titre anglais${translated ? ' traduit par YouTube' : ''} (${details})`, 'en');
    }
    return answer('uncertain', `titre ambigu (${details})`);
  }

  function isEnglishCode(code) {
    return /^en(?:-|$)/i.test(code || '');
  }

  // Analyse la langue PARLÉE, à partir de deux indices fournis par YouTube :
  //   originalAudio = langue de la piste audio d'origine (existe si la vidéo est doublée)
  //   autoCaptions  = langues des sous-titres automatiques
  // La piste d'origine l'emporte toujours : sur une vidéo doublée, les sous-titres
  // automatiques peuvent n'exister que pour un doublage.
  function classifySpoken({ originalAudio, autoCaptions }) {
    if (originalAudio) {
      return answer(isEnglishCode(originalAudio) ? 'english' : 'other',
        `piste audio d'origine : ${originalAudio}`, originalAudio);
    }
    const captions = autoCaptions || [];
    if (!captions.length) return answer('uncertain', 'YouTube ne donne pas la langue parlée');
    const reason = `sous-titres automatiques : ${captions.join(', ')}`;
    const english = captions.filter(isEnglishCode).length;
    if (english && english < captions.length) return answer('uncertain', reason);
    return answer(english ? 'english' : 'other', reason, captions[0]);
  }

  // Décision finale : la langue parlée d'abord, le titre d'origine ensuite.
  // source = 'audio' ou 'titre' : ce qui a permis de décider.
  function classifyVideo({ title, translated, originalAudio, autoCaptions }) {
    const spoken = classifySpoken({ originalAudio, autoCaptions });
    const written = classifyTitle(title, translated);
    // Une recette sans paroles peut avoir des sous-titres « en » : un titre clairement
    // français est alors plus fiable. Une piste d'origine anglaise, elle, est respectée.
    if (!originalAudio && spoken.verdict === 'english' && written.verdict === 'other') {
      return { ...written, reason: `${written.reason}, malgré les ${spoken.reason}`, source: 'titre' };
    }
    if (spoken.verdict !== 'uncertain') return { ...spoken, source: 'audio' };
    return { ...written, source: 'titre' };
  }

  globalThis.EOY_Language = { classifyTitle, classifySpoken, classifyVideo };
})();
