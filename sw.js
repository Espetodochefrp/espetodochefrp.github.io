// Service worker simples: permite instalar o app no celular.
// Não guarda dados offline: o ponto sempre precisa de internet.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
