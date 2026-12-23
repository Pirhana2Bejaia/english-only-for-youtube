# English Only for YouTube

Extension Chrome (Manifest V3) pour apprendre l'anglais : YouTube ne montre que des vidéos
parlées en anglais, sans changer l'ordre choisi par ton algorithme.

**État : étape B.** L'extension filtre l'accueil, la recherche et les suggestions.
À venir : titres et audio d'origine (étape C), page de démarrage (étape D).

- Vidéo non anglaise : retirée avant l'affichage.
- Langue incertaine : gardée, avec le badge « Non vérifiée ».
- Après 4 chargements presque vides de suite : pause, avec un bouton « Continuer ».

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
| `main.js` | Décide pour chaque vidéo et limite les chargements |
| `ui.js` | Le bouton « Continuer » |
| `bridge.js` | Réglages et mémoire |
| `popup/` | Panneau de l'icône |

## Vie privée

Pas de serveur ni de collecte. La mémoire (3 000 vidéos au plus) reste sur ton ordinateur.
Seule requête ajoutée : le titre d'origine, demandé à YouTube (oEmbed) sans cookies,
une fois par vidéo inconnue, 200 par minute au maximum.

## Limites connues

- Une vidéo parlée en français avec un titre anglais reste visible jusqu'à ce que YouTube
  donne sa langue parlée (lecture ou aperçu). Elle est retirée les fois suivantes.
- Une liste s'affiche après 1,5 s au plus : une vidéo pas encore vérifiée garde le badge.
- Dans le lecteur (plein écran, fin de vidéo), seules les suggestions déjà vérifiées sont
  montrées : le mur peut être moins rempli, ou vide.
- Les Shorts, playlists, mix, publicités et la lecture automatique ne sont pas filtrés.
- Les pages de chaîne, les abonnements et l'historique ne sont pas filtrés.
- Si YouTube change sa structure, le filtrage peut s'arrêter ; la page reste normale.
