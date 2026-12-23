// ui.js — What the extension adds to the screen, without depending on YouTube's structure.
// The shadow DOM isolates our styles: they cannot break YouTube, nor the other way round.

(function () {
  'use strict';

  const STYLE = `
    .bars {
      position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 9000;
      display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: calc(100vw - 32px);
    }
    .bar {
      display: flex; align-items: center; gap: 16px;
      padding: 10px 18px; border-radius: 10px; background: #17202b; color: #edf1f6;
      font: 14px/1.4 system-ui, sans-serif; box-shadow: 0 4px 16px #0006;
    }
    button {
      flex: none; padding: 8px 14px; border: 0; border-radius: 6px; cursor: pointer;
      font: inherit; font-weight: 600; background: #4fb890; color: #0c1a14;
    }
    button:hover { background: #6cc9a5; }
    button:focus-visible { outline: 2px solid #edf1f6; outline-offset: 2px; }`;

  const bars = new Map();   // name -> element, so that each message can be hidden on its own
  let host = null;
  let list = null;

  function createHost() {
    host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    list = document.createElement('div');
    list.className = 'bars';
    shadow.append(style, list);
  }

  function attachHost() {
    if (bars.size && document.body && !host.isConnected) document.body.append(host);
  }

  function hide(name) {
    if (!bars.has(name)) return;
    bars.get(name).remove();
    bars.delete(name);
    if (!bars.size) host.remove();
  }

  // Shows a small message, with or without a button. It never blocks the page.
  function show(name, message, buttonText, onClick) {
    if (!host) createHost();
    hide(name);
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = message;
    bar.append(text);
    if (buttonText) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = buttonText;
      button.addEventListener('click', onClick);
      bar.append(button);
    }
    list.append(bar);
    bars.set(name, bar);
    if (document.body) attachHost();
    else document.addEventListener('DOMContentLoaded', attachHost, { once: true });
  }

  globalThis.EOY_Ui = { show, hide };
})();
