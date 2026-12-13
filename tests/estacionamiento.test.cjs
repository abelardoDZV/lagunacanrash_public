const assert = require("node:assert/strict");
const fs = require("node:fs");
const { resolve } = require("node:path");
const { setImmediate: next } = require("node:timers/promises");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const test = require("node:test");

const script = fs.readFileSync(resolve(__dirname, "../assets/js/estacionamiento.js"), "utf8");
const token = "a".repeat(22);

function page(hash, responses, now = "2026-12-02T14:12:15Z") {
  const elements = {
    estado: { textContent: "" },
    captura: { hidden: true },
    foto: { removeAttribute(name) { delete this[name]; } },
    actual: {},
    fecha: {},
    antiguedad: {},
    siguiente: {},
    proxima: {},
    restante: {},
  };
  const requests = [];
  const reports = [];
  const reportResponses = [];
  let timer;
  const timers = new Map();
  const handlers = {};
  class Clock extends Date {
    static now() { return Date.parse(now); }
  }
  const document = {
    hidden: false,
    getElementById(id) { return elements[id]; },
    addEventListener(name, callback) { handlers[name] = callback; },
  };
  vm.runInNewContext(script, {
    document,
    window: { location: { hash }, crypto: webcrypto, addEventListener() {} },
    Intl, Date: Clock, AbortController,
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    setInterval(fn) { timer = fn; },
    async fetch(url, options) {
      if (url.endsWith("/foto/uso")) {
        reports.push({ url, options, data: JSON.parse(options.body) });
        return reportResponses.shift() || { status: 204, ok: true };
      }
      requests.push({ url, options });
      return responses.shift();
    },
  });
  function tick(time) {
    now = time;
    assert.equal(timers.size, 1);
    const [callback] = timers.keys();
    callback();
  }
  function setHidden(hidden) {
    document.hidden = hidden;
    handlers.visibilitychange();
  }
  return { elements, requests, reports, reportResponses, timers, tick, setHidden, refresh: () => timer() };
}

test("consulta privada y retira la foto cuando termina el ingreso", async () => {
  const { elements, requests, timers, refresh } = page(`#${token}`, [
    { status: 200, ok: true, json: async () => ({
      estado: "foto", imagen: "AA==", capturada_en: "2026-12-02T14:00:00Z",
    }) },
    { status: 404, ok: false },
  ]);
  await next();
  assert.equal(elements.captura.hidden, false);
  assert.equal(elements.siguiente.hidden, true);
  assert.equal(elements.foto.src, "data:image/jpeg;base64,AA==");
  assert.ok(!requests[0].url.includes(token));
  assert.equal(JSON.parse(requests[0].options.body).token, token);
  assert.equal(requests[0].options.credentials, "omit");
  assert.equal(requests[0].options.cache, "no-store");
  await refresh();
  assert.equal(elements.captura.hidden, true);
  assert.equal(timers.size, 0);
  assert.equal(elements.foto.src, undefined);
  assert.match(elements.estado.textContent, /terminó el acceso/);
  await refresh();
  assert.equal(requests.length, 2);
});

test("enlace inválido no genera solicitudes", async () => {
  const { elements, requests } = page("#invalido", []);
  await next();
  assert.match(elements.estado.textContent, /enlace es inválido/);
  assert.equal(requests.length, 0);
});

function response(data) {
  return { status: 200, ok: true, json: async () => data };
}

test("muestra ambas horas de Perú y actualiza los minutos sin consultar de nuevo", async () => {
  const { elements, requests, timers, tick, refresh } = page(`#${token}`, [
    response({
      estado: "foto", imagen: "AA==", capturada_en: "2026-12-02T14:00:08Z",
      proxima_captura: "2026-12-02T09:30:00-05:00",
    }),
    response({
      estado: "foto", imagen: "AQ==", capturada_en: "2026-12-02T14:30:07Z",
      proxima_captura: "2026-12-02T15:00:00Z",
    }),
  ]);
  await next();
  assert.equal(elements.actual.hidden, false);
  assert.equal(elements.siguiente.hidden, false);
  assert.match(elements.fecha.textContent, /9:00/);
  assert.match(elements.proxima.textContent, /9:30/);
  assert.equal(elements.antiguedad.textContent, "(hace 12 min)");
  assert.equal(elements.restante.textContent, "(en 18 min)");
  assert.deepEqual([...timers.values()], [45_000]);
  tick("2026-12-02T14:13:00Z");
  assert.equal(elements.antiguedad.textContent, "(hace 12 min)");
  assert.equal(elements.restante.textContent, "(en 17 min)");
  assert.deepEqual([...timers.values()], [8_000]);
  tick("2026-12-02T14:13:08Z");
  assert.equal(elements.antiguedad.textContent, "(hace 13 min)");
  tick("2026-12-02T14:30:10Z");
  assert.match(elements.restante.textContent, /esperando actualización/);
  assert.equal(requests.length, 1);
  await refresh();
  assert.equal(elements.foto.src, "data:image/jpeg;base64,AQ==");
  assert.equal(elements.antiguedad.textContent, "(hace menos de 1 min)");
  assert.equal(elements.restante.textContent, "(en 30 min)");
});

test("indica la primera captura al cambiar de día y mantiene el aviso si falla una actualización", async () => {
  const { elements, refresh, timers } = page(`#${token}`, [
    response({ estado: "espera", proxima_captura: "2026-12-03T05:00:00Z" }),
    response({
      estado: "foto", imagen: "AA==", capturada_en: "2026-12-03T04:30:00Z",
      proxima_captura: "2026-12-03T05:00:00Z", actualizacion_pendiente: true,
    }),
    { status: 404, ok: false },
  ], "2026-12-03T04:59:45Z");
  await next();
  assert.equal(elements.foto.hidden, true);
  assert.equal(elements.actual.hidden, true);
  assert.equal(elements.siguiente.hidden, false);
  assert.match(elements.proxima.textContent, /3 dic.*12:00/);
  assert.equal(elements.restante.textContent, "(en 1 min)");
  await refresh();
  assert.match(elements.estado.textContent, /No se pudo actualizar/);
  assert.equal(elements.foto.hidden, false);
  assert.equal(elements.siguiente.hidden, false);
  assert.equal(elements.antiguedad.textContent, "(hace 29 min)");
  await refresh();
  assert.equal(elements.captura.hidden, true);
  assert.equal(elements.foto.src, undefined);
  assert.equal(timers.size, 0);
});

test("pausa el reloj al ocultar la página y consulta al volver", async () => {
  const { elements, requests, timers, setHidden, refresh } = page(`#${token}`, [
    response({ estado: "no_disponible", proxima_captura: "2026-12-02T14:30:00Z" }),
    { status: 503, ok: false },
  ]);
  await next();
  assert.match(elements.estado.textContent, /Imagen no disponible/);
  assert.equal(elements.foto.hidden, true);
  assert.equal(elements.restante.textContent, "(en 18 min)");
  setHidden(true);
  assert.equal(timers.size, 0);
  await refresh();
  assert.equal(requests.length, 1);
  setHidden(false);
  await next();
  assert.equal(requests.length, 2);
  assert.equal(elements.captura.hidden, true);
  assert.equal(timers.size, 0);
});

test("una carga cuenta una apertura y confirma solo las fotos cargadas con la página visible", async () => {
  const primera = "2026-12-02T14:00:00+00:00";
  const segunda = "2026-12-02T14:30:00+00:00";
  const photo = time => response({ estado: "foto", imagen: "AA==", capturada_en: time });
  const { elements, reports, setHidden, refresh } = page(`#${token}`, [
    response({ estado: "espera", proxima_captura: primera }),
    photo(primera), photo(primera), photo(primera), photo(segunda),
    { status: 404, ok: false },
  ]);
  await next();
  assert.equal(reports.length, 1);
  const { data, url, options } = reports[0];
  assert.equal(url, "https://admin.lagunacanrash.com/api/public/v1/estacionamiento/foto/uso");
  assert.equal(options.credentials, "omit");
  assert.equal(options.referrerPolicy, "no-referrer");
  assert.equal(options.cache, "no-store");
  assert.equal(data.token, token);
  assert.match(data.apertura, /^[a-f0-9]{32}$/);
  assert.equal(data.capturada_en, undefined);
  await refresh();
  assert.equal(reports.length, 1);
  setHidden(true);
  elements.foto.onload();
  assert.equal(reports.length, 1);
  setHidden(false);
  await next();
  elements.foto.onload();
  await next();
  assert.deepEqual(reports[1].data, { ...data, capturada_en: primera });
  await refresh();
  elements.foto.onload();
  assert.equal(reports.length, 2);
  await refresh();
  elements.foto.onload();
  await next();
  assert.deepEqual(reports[2].data, { ...data, capturada_en: segunda });
  await refresh();
  assert.equal(elements.foto.onload, null);
  assert.equal(reports.length, 3);
  const reload = page(`#${token}`, [photo(segunda)]);
  await next();
  assert.notEqual(reload.reports[0].data.apertura, data.apertura);
});

test("un error de registro permite ver la foto y reintentar con la misma clave", async () => {
  const payload = response({ estado: "foto", imagen: "AA==", capturada_en: "2026-12-02T14:00:00Z" });
  const { reports, reportResponses, elements, refresh } = page(`#${token}`, [payload, payload]);
  reportResponses.push({ status: 503, ok: false });
  await next();
  assert.equal(elements.captura.hidden, false);
  assert.equal(elements.estado.textContent, "");
  await refresh();
  assert.equal(reports.length, 2);
  assert.deepEqual(reports[0].data, reports[1].data);
});

test("los enlaces rechazados no registran uso", async () => {
  const { reports } = page(`#${token}`, [{ status: 404, ok: false }]);
  await next();
  assert.equal(reports.length, 0);
});
