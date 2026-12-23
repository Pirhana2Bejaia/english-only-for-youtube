// ui.js — What the extension adds to the screen, without depending on YouTube's structure.
// The shadow DOM isolates our styles: they cannot break YouTube, nor the other way round.

(function () {
  'use strict';

  const STYLE = `
    .bar {
      position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 9000;
      display: flex; align-items: center; gap: 16px; max-width: calc(100vw - 32px);
      padding: 10px 10px 10px 18px; border-radius: 10px; background: #17202b; color: #edf1f6;
      font: 14px/1.4 system-ui, sans-serif; box-shadow: 0 4px 16px #0006;
    }
    button {
      flex: none; padding: 8px 14px; border: 0; border-radius: 6px; cursor: pointer;
      font: inherit; font-weight: 600; background: #4fb890; color: #0c1a14;
    }
    button:hover { background: #6cc9a5; }
    button:focus-visible { outline: 2px solid #edf1f6; outline-offset: 2px; }`;

  let host = null;

  function hideContinue() {
    if (host) host.remove();
    host = null;
  }

  function showContinue(onClick) {
    hideContinue();
    host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = 'Few English videos around here.';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Keep looking';
    button.addEventListener('click', onClick);
    bar.append(text, button);
    shadow.append(style, bar);
    document.body.append(host);
  }

  globalThis.EOY_Ui = { showContinue, hideContinue };
})();
