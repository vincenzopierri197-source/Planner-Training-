import { copyFile, mkdir, rm } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all([
  copyFile(new URL('./index.html', import.meta.url), new URL('./dist/index.html', import.meta.url)),
  copyFile(new URL('./app.css', import.meta.url), new URL('./dist/app.css', import.meta.url)),
  copyFile(new URL('./app.js', import.meta.url), new URL('./dist/app.js', import.meta.url)),
  copyFile(new URL('./storage.js', import.meta.url), new URL('./dist/storage.js', import.meta.url)),
  copyFile(new URL('./workout.css', import.meta.url), new URL('./dist/workout.css', import.meta.url)),
  copyFile(new URL('./workout.js', import.meta.url), new URL('./dist/workout.js', import.meta.url)),
  copyFile(new URL('./exercises.js', import.meta.url), new URL('./dist/exercises.js', import.meta.url)),
  copyFile(new URL('./workout.html', import.meta.url), new URL('./dist/workout.html', import.meta.url)),
  copyFile(new URL('./anatomia-muscolare.webp', import.meta.url), new URL('./dist/anatomia-muscolare.webp', import.meta.url)),
  copyFile(new URL('./manifest.webmanifest', import.meta.url), new URL('./dist/manifest.webmanifest', import.meta.url)),
  copyFile(new URL('./service-worker.js', import.meta.url), new URL('./dist/service-worker.js', import.meta.url)),
  copyFile(new URL('./pwa-register.js', import.meta.url), new URL('./dist/pwa-register.js', import.meta.url)),
  copyFile(new URL('./backup.js', import.meta.url), new URL('./dist/backup.js', import.meta.url)),
  copyFile(new URL('./icon.svg', import.meta.url), new URL('./dist/icon.svg', import.meta.url))
]);
