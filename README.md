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
- **Playlists, mixes and podcasts:** judged by the language of their first video, then by their title.
- **Shorts:** hidden, together with the Shorts button. To see them again, turn off **Hide Shorts**
  in the extension's panel.
- **Almost nothing left:** after 4 nearly empty loads in a row, loading pauses and a
  "Keep looking" button appears.

Coming next: original titles and audio instead of translated ones, and a welcome page.

## Install

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.

After changing the code, click **Reload** under the extension, then reload YouTube (**F5**).

## How the language is found

1. **Spoken language**, requested from YouTube before the video is displayed: the original audio
   track, or else the automatic captions.
2. **Original title**, when YouTube does not give the language (a video without speech, for example).
   It is analysed by the browser's built-in detector (about 100 languages, offline) and by
   word lists for 12 common languages.
3. **Description**, as a tie-breaker: YouTube sometimes announces English captions for a video
   spoken in another language. If the title and description disagree with them, they win.
4. Still not sure: the video is "unverified" (hidden, or shown with a badge, depending on the option).

To see the reason for each decision, turn on **Debug mode** in the panel, then open the
browser console (**F12**).

## Privacy

No server and no data collection. The memory (3,000 videos at most) stays on your computer.
The only added request asks YouTube for the language and original title of a video. It is sent
without cookies (about 3 KB), once per unknown video, 200 times per minute at most. If it fails,
the extension only asks for the title (oEmbed).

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
- A list is displayed after 4 seconds at most: a video not checked by then is unverified.
- Inside the player (full screen, end of a video), only suggestions that are already checked
  are shown, so that wall may have fewer videos, or none.
- A playlist can mix several languages: only its first video is checked.
- Ads and autoplay are not filtered.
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
| `ui.js` | The "Keep looking" button |
| `bridge.js` | Settings and memory |
| `popup/` | The panel behind the icon |
| `tests/` | Open `tests/tests.html` in the browser to run the tests |

To test another title, add it to `tests/cases.js`.
