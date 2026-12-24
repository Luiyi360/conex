// Las versiones salen del servidor al abrir la página; si no contesta, valen
// las que había cuando se publicó.
(() => {
  const [url, clave] = SERVIDOR;
  const el = (tag, props = {}, ...hijos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...hijos);
    return e;
  };
  const megas = (b) => `${Math.round(b / 1e6)} MB`;
  const fecha = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const enlace = (f) => {
    const tipo = f.kind.replace('apk-', '');
    return `${url}/storage/v1/object/public/descargas/${f.path}?download=Conex-${f.version_name}-${tipo}.apk`;
  };
  const notas = (t) => el('ul', {}, ...t.split('\n').filter(Boolean).map((x) => el('li', { textContent: x.replace(/^•\s*/, '') })));

  function pinta(filas) {
    const porVersion = new Map();
    for (const f of filas) {
      if (!porVersion.has(f.version)) porVersion.set(f.version, {});
      porVersion.get(f.version)[f.kind] = f;
    }
    // Solo las que están enteras: las dos APK se publican una detrás de otra.
    const lista = [...porVersion.entries()].filter(([, v]) => v['apk-arm64'] && v['apk-armv7'])
      .sort((a, b) => b[0] - a[0]).map(([, v]) => v);
    if (!lista.length) return;
    const { 'apk-arm64': a, 'apk-armv7': b } = lista[0];
    document.getElementById('ultima').replaceChildren(
      el('p', { className: 'version', textContent: `Versión ${a.version_name}` }),
      el('p', { className: 'gris', textContent: fecha(a.published_at) }),
      el('a', { className: 'boton', href: enlace(a), textContent: `Descargar (${megas(a.bytes)})` }),
      el('p', { className: 'gris' }, '¿No se instala? Tu teléfono es más antiguo: ',
        el('a', { href: enlace(b), textContent: `baja esta otra (${megas(b.bytes)})` }), '.'),
      el('h2', { textContent: 'Qué trae' }), notas(a.notes));
    document.getElementById('todas').replaceChildren(...lista.map((v, i) => {
      const x = v['apk-arm64'], y = v['apk-armv7'];
      return el('details', { open: false },
        el('summary', { textContent: `${x.version_name} · ${fecha(x.published_at)}${i ? '' : ' · la última'}` }),
        notas(x.notes),
        el('p', {}, el('a', { href: enlace(x), textContent: `Normal, ${megas(x.bytes)}` }), ' · ',
          el('a', { href: enlace(y), textContent: `Teléfonos antiguos, ${megas(y.bytes)}` })));
    }));
  }

  pinta(JSON.parse(document.getElementById('versiones').textContent));
  fetch(`${url}/rest/v1/app_files?select=kind,version,version_name,notes,path,bytes,published_at&kind=like.apk-*&order=version.desc`,
    { headers: { apikey: clave } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((f) => f.length && pinta(f))
    .catch((e) => console.warn('Versiones:', e));
})();
