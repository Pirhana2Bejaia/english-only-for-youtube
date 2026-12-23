# English Only for YouTube

Extension Chrome (Manifest V3) pour apprendre l'anglais : à terme, YouTube ne montrera
que des vidéos parlées en anglais.

**État : étape A.** L'extension détecte la langue et l'écrit dans la console.
Elle ne retire encore aucune vidéo.

## Installer

1. Ouvre `edge://extensions` (ou `chrome://extensions`).
2. Active **Developer mode** (« Mode développeur »).
3. Clique sur **Load unpacked** (« Charger l'extension non empaquetée ») et choisis ce dossier.

Après une modification du code : clique sur **Reload** sous l'extension, puis recharge YouTube (**F5**).

## Tester la détection

Ouvre `tests/tests.html` dans le navigateur. Pour ajouter un titre, modifie `tests/cases.js`.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `manifest.json` | Carte d'identité de l'extension |
| `youtube.js` | Tout ce qui dépend de la structure de YouTube |
| `language.js` | Détection de la langue |
| `main.js` | Décide pour chaque vidéo et écrit dans la console |
| `bridge.js` | Réglages et mémoire |
| `popup/` | Panneau de l'icône |

## Vie privée

Pas de serveur ni de collecte. La mémoire (3 000 vidéos au plus) reste sur ton ordinateur.
Seule requête ajoutée : le titre d'origine, demandé à YouTube (oEmbed) sans cookies,
une fois par vidéo inconnue, 120 par minute au maximum.
