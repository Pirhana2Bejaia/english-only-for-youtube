// language.js — Guesses the language. This file knows NOTHING about YouTube.
//
// Three possible answers:
//   "english"   = English
//   "other"     = not English
//   "uncertain" = we do not know (better to say so than to be wrong)

(function () {
  'use strict';

  // Small, very frequent words of each language. A word shared by several
  // languages counts less: "on" exists in English AND in French.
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
      meilleur meilleure meilleurs pire monde vie jour jours ans heures minutes temps homme femme gens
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

  // English words that are common in titles, but also seen in other languages:
  // they count half as much.
  const ENGLISH_TITLE_WORDS = new Set(`win wins won hit eat eating ate beat lose lost survive escape leave keep
    keeps spend spent hunted ranked built drive drove earth city house home school car money food girls trip travel
    together target grocery store professional athlete deadliest strictest craziest scariest happened morning night
    week weekend month months year christmas lights walk things places history science secret secrets truth story
    explaining explains review tips mistakes easy hard simple beautiful funny moments behind scenes ultimate
    news tech skills speed being social after parties meal cooking recipe healthy workout guide beginners english speaking
    full one two three later already another same few many much documentary practice lesson lessons surprising facts
    funniest awesome oddly serious issues cute horse natural entire spot stars calls break breaks character cards
    yellow scores strikers sink end ending dream dreams cheap worth young woman women men kids friends fight
    against season round finally reacts reaction explained visit music nature peaceful calming movie works summary
    spain germany italy japan french german spanish japanese chinese`.split(/\s+/));

  // French words that are common in titles, on top of the small words.
  const FRENCH_TITLE_WORDS = new Set(`deux trois quatre cinq six sept huit neuf dix crée créer créé créent découvre
    découvrent découvrir découverte teste testé testent tester piège pièges piégé fin mot mots oublié complet complète
    bon bonne bonnes prof extrait recette recettes facile rapide humour parisien parisiens parisienne joueur joueurs
    dernier derniers dernière dernières première histoire français française françaises vidéo vidéos
    épisode veux veut dois doit devient deviens joue jouer jouent mange manger cuisine maison monter gagne gagner
    réagit réagis réaction raconte explique expliqué expliquée expliqués expliquées intégrale gratuit gratuite payant choisir secret secrets débat enquête reportage émission santé argent
    apprendre comprendre meurtre guerre école travail nuit semaine mois année années petite petits grande
    vulgarisation scientifique bêtisier astuces remplacé téléphone personnes répondent pires cours voyage japon chine espagne commencer
    seule seul moi parfait nourriture inconnu inconnus essaie essaient rediffusion partie horreur
    quel quelle quels quelles acheter conduit conduire chevaux voiture voitures famille frérot`.split(/\s+/));

  // Many words in -ing are English, except the ones French has borrowed.
  const BORROWED_ING = new Set(`gaming shopping camping parking marketing streaming training casting coaching meeting
    building planning unboxing footing jogging brushing dressing ring king string boeing beijing trading bowling
    boxing karting living timing lifting stretching`.split(/\s+/));

  // "Paris vlog in French": the title is English, but it announces another spoken language.
  const OTHER_LANGUAGE_NOTICE = /\b(?:in|speaking|speak) (?:french|spanish|german|italian|portuguese|arabic|hindi|japanese|korean|chinese|russian|turkish|dutch|polish)\b|\b(?:vostfr|vost|eng(?:lish)? subs?|english subtitles)\b/i;

  // Letters that give away a language other than English, even without a known word.
  const TELLTALE_LETTERS = [
    [/[¿¡ñ]/i, 'es'], [/[ãõ]/i, 'pt'], [/ß/i, 'de'], [/[ğş]|ı/i, 'tr'],
    [/[łżźśćąę]/i, 'pl'], [/[șță]/i, 'ro'], [/å/i, 'sv'],
    [/[ơưđạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, 'vi']
  ];
  const FRENCH_LETTERS = /[éèêëàâîïôùûçœ]/i;

  // Accented words that are common in English titles: they prove nothing.
  const NEUTRAL_WORDS = new Set(['pokémon', 'beyoncé', 'café', 'cafés', 'cliché', 'fiancé',
    'fiancée', 'résumé', 'déjà', 'décor', 'naïve', 'rosé', 'touché', 'exposé', 'façade', "d'or"]);

  const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
  function nameOf(code) {
    try { return languageNames.of(code); } catch (error) { return code; }
  }

  // Turns the lists above into an index: word -> languages that use it.
  const WORD_INDEX = new Map();
  for (const lang of Object.keys(COMMON_WORDS)) {
    for (const word of new Set(COMMON_WORDS[lang].split(/\s+/).filter(Boolean))) {
      if (!WORD_INDEX.has(word)) WORD_INDEX.set(word, []);
      WORD_INDEX.get(word).push(lang);
    }
  }

  // Removes what does not help: links, #tags, @names and guests such as "(ft Someone)".
  function cleanTitle(title) {
    return String(title || '')
      .normalize('NFC')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[#@][\p{L}\p{N}_.]+/gu, ' ')
      .replace(/\bUS\b/g, ' ')   // "US Open" is not the English word "us"
      // Guests are only names, but "avec" or "with" says something about the language.
      .replace(/[([](ft|feat|avec|with)\b[^)\]]*[)\]]/giu, (all, word) => (/^f/i.test(word) ? ' ' : ` ${word} `))
      .replace(/[’‘ʼ]/g, "'");
  }

  function splitWords(text) {
    return (text.toLocaleLowerCase('en').match(/\p{L}+(?:['-]\p{L}+)*/gu)) || [];
  }

  // "l'anglais" is not in the list, but "l'" hints at French or Italian.
  const FRENCH_ELISION = /^(?:l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu)'\p{L}{2,}/u;

  // Is the title written like a sentence in another language? Used when it has no usual English word.
  // Names start with a capital letter ("Mbappé"), so only lower-case words count here.
  function looksForeign(text) {
    if (text === text.toLowerCase()) return false;   // all in lower case: we cannot tell names apart
    const lowerCase = (text.match(/\p{L}+(?:['-]\p{L}+)*/gu) || [])
      .filter((word) => /^\p{Ll}/u.test(word) && !NEUTRAL_WORDS.has(word));
    const accented = lowerCase.filter((word) => /[^a-z'-]/.test(word.toLowerCase()));   // not "iPhone"
    return accented.length >= 1 || lowerCase.length >= 4;
  }

  function answer(verdict, reason, language) {
    return { verdict, reason, language: language || null };
  }

  // Analyses an ORIGINAL title (not one translated by YouTube).
  // translated = true if YouTube shows another version of the title: the original is then
  // probably not in the interface language, so slightly less evidence is required.
  // detected = { language, reliable } from the browser's built-in detector, which knows about
  // a hundred languages (see bridge.js), or null. On a short title it can be wrong, so it must
  // say it is reliable, agree with our own word lists, or the title must look foreign.
  // weak = true when only the detector says "other".
  // leaning = the other language that scores higher than English, even if it is not enough to decide.
  function classifyTitle(title, translated = false, detected = null) {
    const text = cleanTitle(title);
    const letters = text.match(/\p{L}/gu) || [];
    if (letters.length === 0) return answer('uncertain', 'no words in the title');

    // 1. Alphabet: Cyrillic, Arabic, Japanese, etc. are not English.
    const latin = text.match(/\p{Script=Latin}/gu) || [];
    const foreignShare = 1 - latin.length / letters.length;
    if (foreignShare >= 0.5) return answer('other', 'non-Latin alphabet');
    if (foreignShare > 0) return answer('uncertain', 'mixed alphabets');

    // 2. Small words: each language scores points.
    const words = splitWords(text);
    const score = {};
    const hits = {};   // number of real words recognized per language (accents do not count)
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
    const details = `English ${english.toFixed(1)} / ` +
      `${otherLang ? nameOf(otherLang) : 'other'} ${other.toFixed(1)}`;

    const leaning = other > english && hits[otherLang] ? otherLang : null;
    const decide = (verdict, reason, language) =>
      ({ ...answer(verdict, reason, language), leaning, hasEnglish: english >= 1 });

    // 3. Decision. It takes enough evidence AND a clear gap. Removing a video also takes
    // two real words: "Mbappé Dembélé Highlights" has accents, but is not necessarily French.
    if (other >= 1.4 && other >= english * 2 && hits[otherLang] >= 2) {
      return decide('other', `${nameOf(otherLang)} title (${details})`, otherLang);
    }
    if (detected && !isEnglishCode(detected.language) && english < 1) {
      const agrees = detected.language === leaning && other >= 1 && words.length >= 4;
      const foreignSentence = english < 0.5 && words.length >= 4 && looksForeign(text);
      if (agrees || foreignSentence || (detected.reliable && english < 0.7 && words.length >= 3)) {
        const reason = `${nameOf(detected.language)} title according to the browser (${details})`;
        return { ...decide('other', reason, detected.language), weak: !agrees };
      }
    }
    if (OTHER_LANGUAGE_NOTICE.test(text)) return decide('uncertain', 'the title announces another language');
    if (words.length < 4) return decide('uncertain', `title too short (${details})`);
    if (english >= (translated ? 1 : 1.8) && english >= other * 2.5) {
      return decide('english', `English title${translated ? ' translated by YouTube' : ''} (${details})`, 'en');
    }
    const confirmed = english >= 0.5 && english >= other;   // our word lists agree
    if (detected && isEnglishCode(detected.language) && (confirmed || (detected.reliable && !leaning))) {
      return decide('english', `English title according to the browser (${details})`, 'en');
    }
    return decide('uncertain', `ambiguous title (${details})`);
  }

  function isEnglishCode(code) {
    return /^en(?:-|$)/i.test(code || '');
  }

  // Analyses the SPOKEN language, from two clues given by YouTube:
  //   originalAudio = language of the original audio track (exists if the video is dubbed)
  //   autoCaptions  = languages of the automatic captions
  // The original track always wins: on a dubbed video, the automatic captions
  // may only exist for a dub.
  function classifySpoken({ originalAudio, autoCaptions }) {
    if (originalAudio) {
      return answer(isEnglishCode(originalAudio) ? 'english' : 'other',
        `original audio track: ${originalAudio}`, originalAudio);
    }
    const captions = autoCaptions || [];
    if (!captions.length) return answer('uncertain', 'YouTube does not give the spoken language');
    const reason = `automatic captions: ${captions.join(', ')}`;
    const english = captions.filter(isEnglishCode).length;
    if (english && english < captions.length) return answer('uncertain', reason);
    return answer(english ? 'english' : 'other', reason, captions[0]);
  }

  // Language of a longer text, such as a description: 'en', 'fr'... or null if it is not clear.
  function detectLanguage(text, detected = null) {
    const start = String(text || '').slice(0, 600);
    if (splitWords(cleanTitle(start)).length < 6) return null;
    if (detected && detected.reliable) return isEnglishCode(detected.language) ? 'en' : detected.language;
    const { verdict, language } = classifyTitle(start);
    return verdict === 'uncertain' ? null : language;
  }

  // Final decision: the spoken language first, then the original title.
  // source = 'audio' or 'title': what the decision is based on.
  // detected = what the browser's detector says about the title (see classifyTitle).
  // descriptionLanguage (see detectLanguage) only helps when the other clues disagree or are missing.
  function classifyVideo({ title, translated, detected, originalAudio, autoCaptions, descriptionLanguage }) {
    const spoken = classifySpoken({ originalAudio, autoCaptions });
    const written = classifyTitle(title, translated, detected);
    // An original audio track, or captions in another language, are always trusted.
    if (originalAudio || spoken.verdict === 'other') return { ...spoken, source: 'audio' };

    // YouTube sometimes announces "en" captions for a French video, or for a recipe without speech.
    // So English captions are only trusted if the title and the description do not contradict them.
    const saysEnglish = spoken.verdict === 'english';
    const despite = saysEnglish ? `, despite ${spoken.reason}` : '';
    const foreign = descriptionLanguage && descriptionLanguage !== 'en' ? descriptionLanguage : null;
    const description = foreign && `${nameOf(foreign)} description`;
    const fromTitle = (verdict, reason, language) => ({ ...answer(verdict, reason + despite, language), source: 'title' });

    if (written.verdict === 'other') {
      // The detector alone is not enough to contradict YouTube.
      if (saysEnglish && written.weak && !foreign) {
        return descriptionLanguage === 'en' ? { ...spoken, source: 'audio' } : fromTitle('uncertain', written.reason);
      }
      return fromTitle('other', written.reason, written.language);
    }
    if (written.verdict === 'english') {
      return saysEnglish ? { ...spoken, source: 'audio' } : fromTitle('english', written.reason, 'en');
    }
    if (foreign) {
      const sameLanguage = [written.leaning, detected && detected.language].includes(foreign);
      if (sameLanguage || (!saysEnglish && !written.hasEnglish)) {
        return fromTitle('other', `${written.reason}, ${description}`, foreign);
      }
    }
    if (!saysEnglish) return fromTitle('uncertain', written.reason);
    if (foreign || (written.leaning && descriptionLanguage !== 'en')) {
      return fromTitle('uncertain', description || written.reason);
    }
    return { ...spoken, source: 'audio' };
  }

  // A channel almost always speaks the same language. This settles what one video alone cannot.
  // votes = { english, other } for the other videos of the channel: 2 points when the spoken
  // language is known, 1 point when only the title is.
  function applyChannel(result, votes) {
    if (result.source === 'audio' || result.verdict === 'other') return result;
    const summary = `channel: ${votes.english} points for English, ${votes.other} against`;
    const speaksOther = votes.other >= 2 && votes.other >= votes.english * 4;
    const speaksEnglish = votes.english >= 2 && votes.english >= votes.other * 4;
    // Contradicting an English title takes more evidence than settling a doubt.
    if (speaksOther && (result.verdict === 'uncertain' || votes.other >= 4)) {
      return { ...result, verdict: 'other', language: null, source: 'channel', reason: `${result.reason}, ${summary}` };
    }
    if (speaksEnglish && result.verdict === 'uncertain') {
      return { ...result, verdict: 'english', source: 'channel', reason: `${result.reason}, ${summary}` };
    }
    return result;
  }

  // Answers without asking YouTube, when at least 3 videos of the channel have a known spoken
  // language, always the same. votes = as above, but only for the spoken language.
  function settleByChannel({ shownTitle, dubbed }, votes) {
    const reason = `channel: ${votes.english} points for English, ${votes.other} against, nothing to ask`;
    if (votes.other >= 6 && !votes.english) return { verdict: 'other', source: 'channel', reason, title: shownTitle };
    // The title must be in English too: if YouTube translated it, we need the original one.
    if (votes.english >= 6 && !votes.other && !dubbed && classifyTitle(shownTitle).verdict === 'english') {
      return { verdict: 'english', source: 'channel', reason, title: shownTitle };
    }
    return null;
  }

  // Playlist, mix or podcast: judged by its first video, then by its own title.
  function classifyCollection(title, firstVideo, detected = null) {
    const written = classifyTitle(String(title || '').replace(/^Mix\s*[-–:]\s*/i, ''), false, detected);
    const { verdict, source } = firstVideo;
    const reason = `first video: ${firstVideo.reason}`;
    if (verdict === 'other') return { verdict, source, reason };
    if (written.verdict === 'other') {
      return { verdict: verdict === 'english' ? 'uncertain' : 'other', source: 'title', reason: `playlist: ${written.reason}` };
    }
    if (verdict === 'uncertain' && written.verdict === 'english') {
      return { verdict: 'english', source: 'title', reason: `playlist: ${written.reason}` };
    }
    return { verdict, source, reason };
  }

  globalThis.EOY_Language = { classifyTitle, classifySpoken, classifyVideo, classifyCollection, applyChannel, settleByChannel, detectLanguage, nameOf };
})();
