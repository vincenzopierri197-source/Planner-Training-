(() => {
  'use strict';

  const FORMAT = 'planner-training-backup';
  const VERSION = 1;
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const MAX_ENTRIES = 2000;
  const KEYS = [
    'planner-ibrido-settings-v2',
    'planner-ibrido-log-v2',
    'planner-ibrido-chat-v1',
    'planner-week-exercises-v1',
    'planner-custom-exercises-v1',
    'planner-workout-log-v1',
    'planner-coach-provider-v1'
  ];
  const CHECKLIST_PREFIX = 'planner-ibrido-v1-';
  const DATE_KEY = /^planner-ibrido-v1-(\d{4})-(\d{2})-(\d{2})$/;

  const make = (tag, attrs = {}, value = '') => {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, attrValue]) => node.setAttribute(key, attrValue));
    if (value) node.textContent = value;
    return node;
  };

  function isValidChecklistKey(key) {
    const match = DATE_KEY.exec(key);
    if (!match) return false;
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return date.getUTCFullYear() === Number(year)
      && date.getUTCMonth() === Number(month) - 1
      && date.getUTCDate() === Number(day);
  }

  const allowed = (key) => KEYS.includes(key) || isValidChecklistKey(key);

  function collect() {
    const data = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && allowed(key)) data[key] = localStorage.getItem(key);
    }
    return data;
  }

  function status(message, error = false) {
    const node = document.getElementById('plannerBackupStatus');
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('text-rose-300', error);
    node.classList.toggle('text-emerald-300', !error);
  }

  function exportJSON() {
    try {
      const data = collect();
      const payload = {
        format: FORMAT,
        version: VERSION,
        createdAt: new Date().toISOString(),
        app: 'Planner Training',
        data
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = make('a', {
        href: url,
        download: 'planner-training-backup-' + new Date().toISOString().slice(0, 10) + '.json'
      });
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      status('Backup creato: ' + Object.keys(data).length + ' archivi inclusi. Le chiavi API Gemini e Groq sono escluse.');
    } catch (error) {
      status('Impossibile creare il backup: ' + (error instanceof Error ? error.message : 'errore di archiviazione.'), true);
    }
  }

  function validate(payload) {
    if (!payload || payload.format !== FORMAT || payload.version !== VERSION
      || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
      throw new Error('File non riconosciuto o versione non supportata.');
    }

    const entries = Object.entries(payload.data);
    if (!entries.length) throw new Error('Il file non contiene dati da ripristinare.');
    if (entries.length > MAX_ENTRIES) throw new Error('Il file contiene troppe voci per essere ripristinato in sicurezza.');

    for (const [key, value] of entries) {
      if (!allowed(key) || typeof value !== 'string') {
        throw new Error('Il file contiene una voce non valida.');
      }
      if (key === 'planner-coach-provider-v1') {
        if (!['gemini', 'groq'].includes(value)) {
          throw new Error('Il provider del coach nel backup non è valido.');
        }
      } else {
        try {
          JSON.parse(value);
        } catch {
          throw new Error('Dati non validi nell’archivio ' + key + '.');
        }
      }
    }

    return Object.fromEntries(entries);
  }

  async function restore(file) {
    if (!file) return;
    try {
      if (file.size > MAX_FILE_SIZE) {
        throw new Error('Il file supera il limite di sicurezza di 10 MB.');
      }

      const payload = JSON.parse(await file.text());
      const incoming = validate(payload);
      const current = collect();
      const dateLabel = typeof payload.createdAt === 'string' ? payload.createdAt : 'data non indicata';
      const confirmed = window.confirm(
        'Ripristinare ' + Object.keys(incoming).length + ' archivi dal backup del ' + dateLabel + '?\n\n'
        + 'I dati locali attuali del Planner e dello storico allenamenti saranno sostituiti. '
        + 'Le chiavi API Gemini e Groq resteranno invariate.'
      );
      if (!confirmed) return;

      try {
        Object.keys(current).forEach((key) => localStorage.removeItem(key));
        Object.entries(incoming).forEach(([key, value]) => localStorage.setItem(key, value));
      } catch (writeError) {
        try {
          Object.keys(collect()).forEach((key) => localStorage.removeItem(key));
          Object.entries(current).forEach(([key, value]) => localStorage.setItem(key, value));
        } catch {
          throw new Error('Ripristino non riuscito e recupero automatico incompleto. Non chiudere la pagina e verifica lo spazio disponibile nel browser.');
        }
        throw writeError;
      }

      status('Ripristino completato. Ricarico la pagina per aggiornare i dati.');
      window.setTimeout(() => window.location.reload(), 900);
    } catch (error) {
      status(error instanceof Error ? error.message : 'Impossibile leggere il backup.', true);
    }
  }

  function mount() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('plannerBackupPanel')) return;

    const section = make('section', {
      id: 'plannerBackupPanel',
      class: 'card panel p-5 md:p-6'
    });
    const title = make('h2', { class: 'text-xl font-semibold' }, 'Backup e ripristino dei dati');
    const description = make(
      'p',
      { class: 'muted text-sm mt-2' },
      'Esporta in JSON lo storico delle sedute, gli esercizi personalizzati, le impostazioni, il diario, la chat e le checklist. Il file resta sul tuo dispositivo.'
    );
    const actions = make('div', { class: 'flex flex-wrap gap-3 mt-4' });
    const exportButton = make(
      'button',
      { type: 'button', class: 'rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-semibold' },
      'Esporta backup JSON'
    );
    const input = make('input', { type: 'file', accept: '.json,application/json', hidden: '' });
    const restoreButton = make(
      'button',
      { type: 'button', class: 'rounded-lg border border-slate-600 hover:border-violet-400 px-4 py-2 text-sm font-semibold' },
      'Ripristina da JSON'
    );
    const message = make(
      'p',
      { id: 'plannerBackupStatus', class: 'text-xs text-emerald-300 mt-3', 'aria-live': 'polite' },
      'Consigliato: scarica periodicamente un backup e conserva una copia anche fuori dal dispositivo.'
    );
    const note = make(
      'p',
      { class: 'muted text-xs mt-2' },
      'Le chiavi API Gemini e Groq sono escluse e non vengono modificate dal ripristino. Nessun dato viene caricato su un server.'
    );

    exportButton.addEventListener('click', exportJSON);
    restoreButton.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (file) restore(file);
      input.value = '';
    });

    actions.append(exportButton, restoreButton, input);
    section.append(title, description, actions, message, note);
    main.prepend(section);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
