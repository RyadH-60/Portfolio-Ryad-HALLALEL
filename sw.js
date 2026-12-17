/* MODE HORS LIGNE
   Le navigateur garde une copie du site après la première visite.
   - Avec Internet : on prend toujours la version en ligne, puis on met la copie à jour.
   - Sans Internet (ou réseau trop lent) : on affiche la copie. */
const CACHE = "portfolio-v2";
const BASE = ["./", "index.html", "assets/style.css", "assets/archivo.woff2", "assets/app.js", "assets/labo.js", "assets/labo-moteur.js", "assets/scene.js", "assets/scene.webp", "assets/vendor/three.js", "assets/vendor/gsap.js", "assets/vendor/mammoth.min.js"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("portfolio-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

// La page envoie la liste des documents (chapitres, CV, site de veille) lue dans DATA
self.addEventListener("message", e => {
  if (!e.data.fichiers) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.fichiers.map(async u => (await c.match(u)) || c.add(u)))).then(() => e.source.postMessage({ pret: true }), () => { }));
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), copie = () => c.match(e.request, { ignoreSearch: true });
    const reseau = fetch(e.request).then(r => { if (r.status === 200 && !r.redirected) c.put(e.request.url.split("?")[0], r.clone()).catch(() => { }); return r; });
    const lent = new Promise(ok => setTimeout(async () => { const x = await copie(); if (x) ok(x); }, 3000));
    try { return await Promise.race([reseau, lent]); } catch { return (await copie()) || Response.error(); }
  })());
});
