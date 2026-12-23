// popup.js — Le petit panneau qui s'ouvre en cliquant sur l'icône.

const DEFAULTS = { enabled: true, debug: false };
const enabled = document.getElementById('enabled');
const debug = document.getElementById('debug');
const state = document.getElementById('state');
const message = document.getElementById('message');

function showState() {
  state.textContent = enabled.checked ? 'Activée' : 'Désactivée';
}

async function load() {
  const { settings } = await chrome.storage.local.get({ settings: DEFAULTS });
  enabled.checked = { ...DEFAULTS, ...settings }.enabled;
  debug.checked = { ...DEFAULTS, ...settings }.debug;
  showState();
}

async function save() {
  showState();
  await chrome.storage.local.set({ settings: { enabled: enabled.checked, debug: debug.checked } });
  message.textContent = 'Enregistré. Recharge la page YouTube pour voir le résultat.';
}

enabled.addEventListener('change', save);
debug.addEventListener('change', save);
document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove('cache');
  message.textContent = 'Mémoire vidée.';
});

load();
