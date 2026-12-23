// popup.js — The small panel that opens when you click the icon.

const DEFAULTS = { enabled: true, hideUnverified: true, hideShorts: true, debug: false };
const switches = Object.keys(DEFAULTS).map((name) => document.getElementById(name));
const [enabled, hideUnverified, hideShorts, debug] = switches;
const debugRow = document.getElementById('debugRow');
const version = document.getElementById('version');
const state = document.getElementById('state');
const message = document.getElementById('message');

function showState() {
  state.textContent = enabled.checked ? 'On' : 'Off';
  // When the extension is off, YouTube is untouched.
  hideShorts.disabled = !enabled.checked;
  hideUnverified.disabled = !enabled.checked;
}

async function load() {
  const { settings } = await chrome.storage.local.get({ settings: DEFAULTS });
  for (const input of switches) input.checked = { ...DEFAULTS, ...settings }[input.id];
  debugRow.hidden = !debug.checked;
  showState();
}

async function save(event) {
  showState();
  const settings = Object.fromEntries(switches.map((input) => [input.id, input.checked]));
  await chrome.storage.local.set({ settings });
  message.textContent = event.target === hideShorts ? 'Saved.' : 'Saved. Reload YouTube to see the change.';
}

for (const input of switches) input.addEventListener('change', save);
document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove('cache');
  message.textContent = 'Memory cleared.';
});

// Debug mode is only useful to understand a mistake: a click on the version shows it.
version.addEventListener('click', () => { debugRow.hidden = false; });
version.textContent = `Version ${chrome.runtime.getManifest().version}`;
load();
