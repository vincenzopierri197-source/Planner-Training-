# Planner Training

Planner Training è un'applicazione web statica in italiano, pubblicata tramite **GitHub Pages**. La build genera i file in `dist/` e il workflow GitHub Actions pubblica automaticamente il contenuto a ogni push su `main`.

## Pubblicazione

- Hosting del frontend: GitHub Pages.
- Build: `npm run build` (Node.js, script `build.mjs`).
- Workflow: `.github/workflows/deploy-pages.yml`.
- URL del sito: `https://vincenzopierri197-source.github.io/Planner-Training-/`.

GitHub Pages serve esclusivamente contenuti statici: non esegue Node.js, API server-side o Pages Functions.

## Funzionalità

- `index.html` + `app.css` + `app.js` + `storage.js`: planner settimanale, diario, checklist, chat AI e catalogo; markup, stili, logica e accesso sicuro allo storage sono separati.
- `workout.html` + `workout.css` + `workout.js`: Workout Studio, mappa muscolare, libreria, registro sedute, storico e progressi con suggerimenti di progressione basati su carico, ripetizioni, range guida e RIR dell’ultima seduta; quando tutte le serie raggiungono il limite alto con almeno 2 RIR, propone un incremento indicativo del carico (+1,25 kg per isolamento, +2,5 kg per gli altri pattern). Se il catalogo non specifica un range, usa 8–12 come riferimento generico, non come prescrizione individuale. La sezione Progressi include il riepilogo delle serie settimanali per distretto, separando attribuzione primaria e sinergica, oltre alla distribuzione dei pattern e delle curve di resistenza, con avvisi orientativi per eventuali differenze marcate tra Push/Pull e Squat/Hinge. Durante la seduta sono disponibili sostituzioni filtrate per pattern motorio e ordinate per somiglianza della curva di resistenza, oltre a un timer di recupero con tempi suggeriti in base al tipo di esercizio, modifica manuale, avviso sonoro e vibrazione (se supportati dal dispositivo).
- `backup.js`: esportazione e ripristino locale dei dati in formato JSON, senza includere le chiavi API.
- `exercises.js`: catalogo locale di 40 esercizi con ID, distretto, target, sinergisti, pattern, attrezzatura, curva di resistenza e ROM.
- `anatomia-muscolare.webp`: asset anatomico.
- `coach-core.js`: prompt, schema di risposta, istruzioni di sistema e modello AI condivisi dai due adattatori serverless.
- `storage.js`: funzioni comuni per leggere, scrivere e rimuovere dati locali in modo protetto.
- `build.mjs`: copia HTML, CSS, JavaScript e gli altri asset statici in `dist/`.

## PWA e uso offline

Il progetto include un manifest e un service worker. Dopo la prima visita online, le pagine e gli asset locali principali vengono memorizzati nella cache del browser e possono essere riaperti offline. L'installazione è disponibile dai browser compatibili su HTTPS. Gli aggiornamenti della cache vengono applicati tramite una nuova versione del service worker.

Le richieste a servizi esterni (per esempio Gemini, Groq e Tailwind CDN) richiedono comunque una connessione e non sono garantite offline. Il timer di recupero funziona mentre la pagina è attiva; suoni, vibrazione e notifiche dipendono dai permessi e dal supporto del browser e non sono garantiti a schermo bloccato.

## Coach AI e chiavi API

Su GitHub Pages non esiste un backend server-side. La chat attuale chiama direttamente Gemini o Groq dal browser usando una chiave API personale inserita dall'utente e conservata nel `localStorage` del dispositivo. La chiave non viene inclusa nei file del repository, ma resta accessibile al browser: usare chiavi dedicate, con restrizioni e limiti di spesa, e non usare dispositivi condivisi.

I file `api/coach.js` e `functions/api/coach.js` sono adattatori serverless alternativi rispettivamente per ambienti compatibili con Vercel e Cloudflare Pages. Condividono ora modello, prompt, schema e istruzioni in `coach-core.js`, evitando divergenze nelle regole del coach. **Non vengono eseguiti da GitHub Pages** e non fanno parte del percorso di pubblicazione GitHub Pages.

## Persistenza dei dati

Impostazioni, diario, chat, esercizi personalizzati e sedute vengono conservati nel `localStorage` del browser/dispositivo. Non sono sincronizzati automaticamente tra dispositivi. La cancellazione dei dati del browser può comportare la perdita dello storico: usa regolarmente la funzione di esportazione JSON e conserva una copia anche fuori dal dispositivo.

## Backup e ripristino

Il pannello **Backup e ripristino dei dati** è disponibile sia nel Planner sia in Workout Studio. Esporta un file JSON locale che include impostazioni, diario, chat, checklist giornaliere, piano esercizi, esercizi personalizzati e registro delle sedute. Il ripristino verifica formato e contenuti prima di chiedere conferma e sostituisce i dati locali dell'app. Le chiavi API Gemini e Groq sono escluse dal backup e non vengono modificate dal ripristino. Conserva i file JSON in un luogo sicuro: non vengono caricati automaticamente su GitHub o su altri server.

## Sviluppo locale

```bash
npm run build
```

Per testare il sito compilato, servire la cartella `dist/` tramite un server HTTP locale. Il service worker richiede un contesto sicuro (HTTPS o localhost).
