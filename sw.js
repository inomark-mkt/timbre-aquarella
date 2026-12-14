/* Timbre QR — service worker: recibe los timbres y maneja las respuestas */
const API = new URL(self.location).searchParams.get('api');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch (x) {}
  const d = j.data || j;
  const ring = d.type === 'ring';
  const opts = {
    body: d.body || '',
    tag: d.ring || 'timbre-' + Date.now(),
    renotify: true,
    requireInteraction: ring,
    vibrate: [400, 150, 400, 150, 400],
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: d
  };
  if (ring) opts.actions = [{action: 'bajo', title: 'Ya bajo'}, {action: 'no', title: 'No estoy'}];
  e.waitUntil(self.registration.showNotification(d.title || 'Timbre', opts));
});

self.addEventListener('notificationclick', e => {
  const d = e.notification.data || {};
  e.notification.close();
  if (d.type !== 'ring') return;

  // Respuesta directa desde el botón de la notificación
  if (e.action && API) {
    e.waitUntil(
      fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
        body: JSON.stringify({a: 'answer', ring: d.ring, key: d.key, resp: e.action})})
        .then(r => r.json())
        .then(j => self.registration.showNotification(j.ok ? 'Respuesta enviada ✓' : 'No se pudo responder', {
          body: j.ok ? (e.action === 'bajo' ? 'Le avisamos que ya bajás.' : 'Le avisamos que no estás.') : (j.error || ''),
          tag: 'resp', icon: 'icon-192.png'}))
        .catch(() => self.registration.showNotification('No se pudo responder', {body: 'Revisá tu conexión.', tag: 'resp'}))
    );
    return;
  }

  // Tocó la notificación: abrir la pantalla para responder
  const url = new URL('./', self.registration.scope);
  url.hash = 'responder?' + new URLSearchParams({r: d.ring, k: d.key, l: d.label || '', m: d.body || ''});
  e.waitUntil(self.clients.openWindow(url.href));
});
