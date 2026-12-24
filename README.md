<img src="icons/logo-128.png" alt="" width="96">

# English Only for YouTube

A Chrome extension (Manifest V3) for learning English: YouTube only shows videos spoken in
English, without changing the order chosen by your own recommendations. Tested in Edge; it should work the same way in Chrome.

> **Want to watch a video in another language? Turn the extension off first.**
> While it is on, videos in other languages are removed from the home page, search results and
> suggestions, so you will not find them. Click the extension's icon, switch it **Off**, then
> reload YouTube (**F5**). Switch it back **On** when you are done.

## What it does

- **Not in English:** the video is removed before it is displayed.
- **Language unknown:** the video is hidden too, so that only videos identified as English are shown.
  This also hides some English videos. To see them all, with an "Unverified" badge, turn off
  **Hide unverified videos** in the extension's panel.
- **Translated titles:** replaced by the original ones, in lists and on the page of the video.
- **Dubbed videos:** the original audio track is put back when the video starts. If you then choose
  another track yourself, your choice is respected.
- **Opening a video that is not in English:** a small message says so. It does not block the video.
- **Playlists, mixes and podcasts:** judged by the language of their first video, then by their title.
- **Shorts:** hidden, together with the Shorts button. To see them again, turn off **Hide Shorts**
  in the extension's panel.
- **Almost nothing left:** after 4 nearly empty loads in a row, loading pauses and a
  "Keep looking" button appears.
- **Shelves of the home page** ("New music videos this week", etc.): when too few videos are left to
  fill a row, they join the main list, so there is no gap.
- **Smoother scrolling:** the next videos of the home page are loaded about one screen in advance.
- **Longer home page:** when YouTube's main list ends, 2 to 3 screens of videos are added from the
  themes at the top of the page ("Gaming", "Music", etc.), without repeats.
- **End of the home page:** a message then offers to load new suggestions.

It never changes your YouTube settings.

## Install

**[Install it from the Chrome Web Store](https://chromewebstore.google.com/detail/english-only-for-youtube/fkdfchndhanaffkmidlgflcabiggkbmm)**. It also works in Edge: if Edge asks,
allow extensions from other stores.

A start page opens and explains how to get more English recommendations. Then reload the YouTube tabs
that were already open (**F5**).

### Install from the source code

1. On the GitHub page, click **Code**, then **Download ZIP**. Extract the file, and keep the folder:
   the browser needs it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the extracted folder, the one that contains `manifest.json`.
5. A start page opens. It explains how to get more English recommendations: a YouTube channel
   reserved for English, the language, the country and the preferred languages. You can open it
   again from the extension's panel (**Getting started**).
6. Pin the extension: click the puzzle piece in the toolbar, then the pin (or the eye in Edge).
   Reload the YouTube tabs that were already open (**F5**).

After an update or a change in the code, click **Reload** under the extension, then reload every open YouTube tab
(**F5**): until then, they keep running the old version. The version is shown in the panel.

## How the language is found

1. **Spoken language**, requested from YouTube before the video is displayed: the original audio
   track, or else the automatic captions.
2. **Original title**, when YouTube does not give the language (a video without speech, for example).
   It is analysed by the browser's built-in detector (about 100 languages, offline) and by
   word lists for 12 common languages.
3. **Description**, as a tie-breaker: YouTube sometimes announces English captions for a video
   spoken in another language. If the title and description disagree with them, they win.
4. **Channel**: a channel almost always speaks the same language, so the videos already checked
   settle the doubts about the others. This is learned on your computer, as you browse.
5. Still not sure: the video is "unverified" (hidden, or shown with a badge, depending on the option).

To see the reason for each decision, click the version number in the panel, turn on **Debug mode**,
then open the browser console (**F12**).

## Feedback

Ideas, bugs, or a video that should not have been shown? Open an
[issue](https://github.com/Pirhana2Bejaia/english-only-for-youtube/issues) with the link of the video.
If you like the project, a star helps other learners find it.

## Privacy

No server and no data collection. The memory (3,000 videos at most) stays on your computer.
The only added request asks YouTube for the language and original title of a video. It is sent
without cookies (about 3 KB), only for unknown videos: up to 150 at once, then 3 per second at most.
If it fails, the extension only asks for the title (oEmbed). Nothing is asked when the other videos
of the channel already leave no doubt.

Details: [privacy policy](PRIVACY.md).

The only permission is `storage`, to remember your settings and the videos already checked.
The extension only runs on `www.youtube.com`.

## Known limits

- No filter is 100% reliable: a video with an English title can be spoken in another language when
  YouTube does not give the spoken language.
- The spoken language comes from an internal, undocumented YouTube address, which may change.
  The extension then falls back on the title, which is less reliable.
- After many requests, YouTube may refuse language checks for a while. The extension does not
  insist: it only uses titles for 30 minutes, so more videos are unverified, including English ones.
- If no check works at all (network problem, for example), every video is unverified, so lists are
  empty. Turn off **Hide unverified videos** or the extension itself.
- YouTube sometimes gets the language wrong, especially for music and videos without speech.
- A video whose check takes more than 4 seconds is unverified.
- Inside the player (full screen, end of a video), only suggestions that are already checked
  are shown, so that wall may have fewer videos, or none.
- A playlist can mix several languages: only its first video is checked.
- The home page has an end: YouTube only prepares a certain number of suggestions. Since many are
  removed, you reach it sooner, even with the videos added from the themes. Nothing is added when
  YouTube shows no themes, or after you click one.
- If you scroll fast for a while, videos arrive in small groups, a few seconds apart: the number of
  checks is limited, to avoid bothering YouTube. Videos already checked are remembered.
- Ads, autoplay (the "next" button), the suggestions inside the full screen player and the cards that
  authors place at the end of their own videos are not filtered.
- Descriptions and chapters may still be translated by YouTube.
- Putting back the original audio relies on undocumented functions of YouTube's player. If they
  change, the video keeps the audio chosen by YouTube.
- A channel that speaks several languages may be misjudged: once at least 3 of its videos are known
  to be in the same other language, the others are hidden without checking.
- Channel pages, subscriptions and history are not filtered by language.
- Shorts are hidden, not filtered by language. A Short opened from a direct link still plays.
- If YouTube changes its structure, filtering may stop working; the page itself stays normal.

## Files

| File | Role |
|---|---|
| `manifest.json` | Identity card of the extension |
| `youtube.js` | Everything that depends on YouTube's structure |
| `language.js` | Language detection |
| `main.js` | Decides for each video and limits loading |
| `ui.js` | The small messages at the bottom of the page |
| `bridge.js` | Settings and memory |
| `icons/` | The logo in several sizes |
| `popup/` | The panel behind the icon |
| `welcome/` | The start page |
| `background.js` | Opens the start page after the installation |
| `tests/` | Open `tests/tests.html` in the browser to run the tests |

To test another title, add it to `tests/cases.js`.

## License

[MIT](LICENSE): you can use, change and share this code, as long as you keep the copyright notice.
