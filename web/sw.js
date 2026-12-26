// Guarda la app entera para que abra sin internet. tool/web/construir.py pone
// la lista: cada fichero con su huella, así al actualizar solo baja lo cambiado.
const FICHEROS = {"arranque.js": ["0b3ad1e13505", 2666], "assets/AssetManifest.bin.json": ["91e9a902a8ab", 1546], "assets/FontManifest.json": ["d0e95a67a47b", 490], "assets/assets/AVISO_LEGAL.txt": ["abb6d4cca80f", 1867], "assets/assets/datos/cuba.json": ["ccfb68c3c3b3", 147403], "assets/assets/datos/luz.json": ["62c11b2bbc40", 457367], "assets/assets/datos/luz_cav.json": ["6e0a7a35bfee", 270374], "assets/assets/datos/luz_cmg.json": ["316e517b7f27", 447411], "assets/assets/datos/luz_hol.json": ["73944671625f", 524184], "assets/assets/datos/luz_ltu.json": ["11ce01329545", 269686], "assets/assets/datos/luz_pri.json": ["f11ef37fdae4", 280391], "assets/assets/datos/luz_scu.json": ["c60b4a3739e5", 205203], "assets/assets/datos/luz_ssp.json": ["33a689a552a1", 338126], "assets/assets/datos/luz_vcl.json": ["53efa820b604", 484335], "assets/assets/datos/noticias.json": ["e017084753c6", 4683], "assets/assets/datos/provincias.json": ["06fd9ed67dde", 99203], "assets/fonts/MaterialIcons-Regular.otf": ["e78f326e35c7", 1780], "assets/fonts/Roboto-Black.ttf": ["9fabf9d4f9bf", 81612], "assets/fonts/Roboto-Bold.ttf": ["6c9bee6e9253", 81360], "assets/fonts/Roboto-Medium.ttf": ["f39940948eda", 81640], "assets/fonts/Roboto-Regular.ttf": ["0e845f8c5b79", 81780], "assets/novedades.txt": ["70a2d885ae1f", 555], "assets/packages/flutter_map/lib/assets/flutter_map_logo.png": ["6051ae42fb50", 2424], "assets/packages/flutter_map/lib/assets/fonts/icons/AttributionLayerInfoIcons.ttf": ["c2737db11e8d", 2288], "assets/shaders/ink_sparkle.frag": ["2dca5ab93d4e", 8890], "assets/shaders/stretch_effect.frag": ["ab412f07a5b9", 6737], "canvaskit/canvaskit.js": ["4719b51c8e2a", 87031], "canvaskit/canvaskit.wasm": ["f3c2ff164f32", 7315452], "canvaskit/chromium/canvaskit.js": ["b836e30a284b", 86270], "canvaskit/chromium/canvaskit.wasm": ["e269e717aad8", 5463539], "flutter_bootstrap.js": ["4fed5de2bf3a", 14272], "icons/icono-180.png": ["86c4e452170e", 9650], "icons/icono-192.png": ["27758abebc42", 10197], "icons/icono-512.png": ["024b25d24328", 28868], "index.html": ["ee29f9b29072", 1872], "main.dart.js": ["525971e2ff3c", 4679378], "manifest.json": ["2c0284c92280", 576]};
const CAJA = 'conex-app';
const RAIZ = new URL('./', self.location).pathname;

// Chrome usa un motor de dibujo más pequeño que el de Safari o Firefox.
const chrome = /Chrom(e|ium)\//.test(self.navigator.userAgent);
const hace = (f) => !f.startsWith('canvaskit/') || f.startsWith('canvaskit/chromium/') === chrome;
const clave = (f) => `${RAIZ}${f}?h=${FICHEROS[f][0]}`;

async function avisa(parte) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) {
    c.postMessage({ tipo: 'progreso', parte });
  }
}

async function guarda() {
  const caja = await caches.open(CAJA);
  const faltan = [];
  for (const f of Object.keys(FICHEROS).filter(hace)) {
    if (!(await caja.match(clave(f)))) faltan.push(f);
  }
  const total = faltan.reduce((a, f) => a + FICHEROS[f][1], 0);
  let van = 0, dicho = 0;
  const baja = async (f) => {
    for (let intento = 0; ; intento++) {
      let mios = 0;
      try {
        const r = await fetch(RAIZ + f, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        const trozos = [];
        const lector = r.body.getReader();
        for (let t; !(t = await lector.read()).done;) {
          trozos.push(t.value);
          mios += t.value.length;
          van += t.value.length;
          if (van / total - dicho > 0.01) avisa((dicho = Math.min(1, van / total)));
        }
        const todo = new Blob(trozos);
        // Hay alojamientos que añaden cosas a las páginas: miden más que al
        // construirlas. La marca distingue la nuestra del portal de una WiFi pública.
        const bien = f.endsWith('.html')
          ? mios >= FICHEROS[f][1] && (await todo.text()).includes('arranque.js')
          : mios === FICHEROS[f][1];
        if (!bien) throw new Error(`${f}: llegó a medias`);
        const tipo = r.headers.get('content-type') ?? '';
        await caja.put(clave(f), new Response(todo, { headers: { 'content-type': tipo } }));
        return;
      } catch (e) {
        van -= mios;
        if (intento === 3) throw e;
        await new Promise((ok) => setTimeout(ok, 1500 * (intento + 1)));
      }
    }
  };
  // De tres en tres. Lo que ya bajó se queda aunque falle el resto.
  const cola = faltan.sort((a, b) => FICHEROS[a][1] - FICHEROS[b][1]);
  await Promise.all([0, 1, 2].map(async () => {
    for (let f; (f = cola.shift());) await baja(f);
  }));
}

self.addEventListener('install', (e) => e.waitUntil(guarda()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const caja = await caches.open(CAJA);
  const buenas = new Set(Object.keys(FICHEROS).map(clave));
  for (const r of await caja.keys()) {
    const u = new URL(r.url);
    if (!buenas.has(u.pathname + u.search)) await caja.delete(r);
  }
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => {
  if (e.data === 'entra') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(RAIZ)) return;
  let f = decodeURI(u.pathname.slice(RAIZ.length));
  if (e.request.mode === 'navigate') f = 'index.html';
  if (f.startsWith('assets/emojis/')) { // se guardan al usarlos; el nombre lleva la versión
    e.respondWith((async () => {
      const caja = await caches.open('conex-emojis');
      const guardado = await caja.match(u.pathname);
      if (guardado) return guardado;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(caja.put(u.pathname, r.clone()));
      return r;
    })());
    return;
  }
  if (!Object.hasOwn(FICHEROS, f)) return; // el mapa lo guarda la app
  e.respondWith((async () => {
    const caja = await caches.open(CAJA);
    const guardado = await caja.match(clave(f));
    if (guardado) return guardado;
    const r = await fetch(e.request);
    if (r.ok) e.waitUntil(caja.put(clave(f), r.clone()));
    return r;
  })());
});
