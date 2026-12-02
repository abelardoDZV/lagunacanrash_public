const assert = require("node:assert/strict");
const fs = require("node:fs");
const { resolve } = require("node:path");
const { setImmediate: next } = require("node:timers/promises");
const vm = require("node:vm");
const test = require("node:test");

const script = fs.readFileSync(resolve(__dirname, "../assets/js/estacionamiento.js"), "utf8");
const token = "a".repeat(22);

function page(hash, responses) {
  const elements = {
    estado: { textContent: "" },
    captura: { hidden: true },
    foto: { removeAttribute(name) { delete this[name]; } },
    fecha: {},
  };
  const requests = [];
  let timer;
  vm.runInNewContext(script, {
    document: {
      hidden: false,
      getElementById(id) { return elements[id]; },
      addEventListener() {},
    },
    window: { location: { hash }, addEventListener() {} },
    Intl, Date, AbortController,
    setTimeout() {},
    clearTimeout() {},
    setInterval(fn) { timer = fn; },
    async fetch(url, options) {
      requests.push({ url, options });
      return responses.shift();
    },
  });
  return { elements, requests, refresh: () => timer() };
}

test("consulta privada y retira la foto cuando termina el ingreso", async () => {
  const { elements, requests, refresh } = page(`#${token}`, [
    { status: 200, ok: true, json: async () => ({
      estado: "foto", imagen: "AA==", capturada_en: "2026-12-02T14:00:00Z",
    }) },
    { status: 404, ok: false },
  ]);
  await next();
  assert.equal(elements.captura.hidden, false);
  assert.equal(elements.foto.src, "data:image/jpeg;base64,AA==");
  assert.ok(!requests[0].url.includes(token));
  assert.equal(JSON.parse(requests[0].options.body).token, token);
  assert.equal(requests[0].options.credentials, "omit");
  assert.equal(requests[0].options.cache, "no-store");
  await refresh();
  assert.equal(elements.captura.hidden, true);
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
