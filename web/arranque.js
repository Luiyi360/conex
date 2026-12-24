// Antes de abrir la app: guardarla para usarla sin internet, o ponerla al día.
(() => {
  const $ = (id) => document.getElementById(id);
  let abierta = false;

  window.conexLista = () => $('inicio').remove();

  const falla = (texto) => {
    if (!$('inicio')) return;
    $('texto').textContent = texto;
    $('barra').hidden = true;
    $('otra').hidden = false;
  };
  $('otra').onclick = () => location.reload();

  const abrir = () => {
    if (abierta) return;
    abierta = true;
    $('texto').textContent = 'Abriendo Conex…';
    $('barra').hidden = true;
    const s = document.createElement('script');
    s.src = 'flutter_bootstrap.js';
    s.onerror = () => falla('No se pudo abrir. Mira si tienes internet y prueba otra vez.');
    document.body.append(s);
  };

  // Un navegador demasiado antiguo no puede con la app.
  if (typeof WebAssembly !== 'object' || !window.caches) {
    return falla('Conex necesita un navegador más nuevo (en iPhone, iOS 15 o más) y una página segura (https).');
  }
  const sw = navigator.serviceWorker;
  if (!sw) return abrir(); // ventana privada de algunos navegadores

  sw.addEventListener('message', (e) => {
    if (abierta || e.data?.tipo !== 'progreso') return;
    $('texto').textContent = 'Guardando Conex para usarla sin internet…';
    $('barra').hidden = false;
    $('barra').value = e.data.parte;
  });

  const espera = (trabajador, estado) => new Promise((ok, mal) => {
    const mira = () => {
      if (trabajador.state === estado || trabajador.state === 'activated') ok();
      if (trabajador.state === 'redundant') mal(new Error('redundant'));
    };
    trabajador.addEventListener('statechange', mira);
    mira();
  });

  (async () => {
    const reg = await sw.register('sw.js', { updateViaCache: 'none' });
    if (reg.waiting && reg.active) {
      // Una versión nueva se bajó la otra vez: entra ahora, antes de abrir.
      const cambio = new Promise((ok) => sw.addEventListener('controllerchange', ok, { once: true }));
      reg.waiting.postMessage('entra');
      await Promise.race([cambio, new Promise((ok) => setTimeout(ok, 4000))]);
      return location.reload();
    }
    if (!reg.active) {
      const nuevo = reg.installing ?? reg.waiting;
      if (nuevo) await espera(nuevo, 'activated');
    }
    if (!sw.controller) {
      await Promise.race([
        new Promise((ok) => sw.addEventListener('controllerchange', ok, { once: true })),
        new Promise((ok) => setTimeout(ok, 1500)),
      ]);
    }
    abrir();
  })().catch((e) => {
    console.warn('Sin modo sin conexión:', e);
    abrir(); // la próxima vez se vuelve a intentar guardar
  });
})();
