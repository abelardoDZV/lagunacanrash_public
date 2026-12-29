const assert = require("node:assert/strict");
const fs = require("node:fs");
const { resolve } = require("node:path");
const { setImmediate: next } = require("node:timers/promises");
const vm = require("node:vm");
const test = require("node:test");

const script = fs.readFileSync(resolve(__dirname, "../assets/js/movilidades.js"), "utf8");
const token = "a".repeat(32);
const item = { capacidad: 6, referencia: "b".repeat(24) };
const ok = data => ({ ok: true, status: 200, json: async () => ({ data }) });
const directory = () => ok({ items: [item], vence_en: new Date(Date.now() + 3600000).toISOString() });

async function page(hash, responses) {
  const requests = [];
  const opened = [];
  const elements = {};
  const timers = new Map();
  const createElement = () => ({
    children: [],
    append(...items) { this.children.push(...items); },
    replaceChildren() { this.children = []; },
    setAttribute(key, value) { this[key] = value; },
    addEventListener(name, fn) { this[name] = fn; },
  });
  const document = {
    documentElement: {},
    createElement,
    getElementById(id) { return elements[id] ??= createElement(); },
  };
  const window = { location: { hash, assign(url) { opened.push(url); } }, addEventListener() {} };
  vm.runInNewContext(script, {
    window, document, Date, AbortController,
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    async fetch(url, options) {
      requests.push({ url, options });
      return responses.shift();
    },
  });
  await next();
  return { requests, opened, elements, timers };
}

test("sin enlace válido ofrece pedir otro sin consultar el directorio", async () => {
  for (const hash of ["", "#invalido"]) {
    const { elements, requests } = await page(hash, []);
    assert.equal(requests.length, 0);
    assert.equal(elements.solicitar.hidden, false);
  }
});

test("el token viaja en el cuerpo y solo se abre WhatsApp al elegir una movilidad", async () => {
  const url = "https://wa.me/51955551111?text=Hola";
  const { requests, elements, opened, timers } = await page("#" + token, [directory(), ok({ url })]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "https://clientes.lagunacanrash.com/api/public/v1/transportistas/movilidades");
  assert.equal(requests[0].options.credentials, "omit");
  assert.deepEqual(JSON.parse(requests[0].options.body), { token });
  assert.deepEqual(opened, []);
  const row = elements.lista.children[0];
  assert.equal(row.children[0].children[1].textContent, "Hasta 6 pasajeros");
  await row.children[1].click();
  assert.deepEqual(JSON.parse(requests[1].options.body), { token, referencia: item.referencia });
  assert.deepEqual(opened, [url]);
  assert.equal(timers.size, 1);
  [...timers.keys()][0]();
  assert.equal(elements.lista.children.length, 0);
  assert.equal(elements.solicitar.hidden, false);
});

test("al vencer, suspender al conductor o fallar la consulta no se abre el contacto", async () => {
  for (const response of [{ status: 410 }, { status: 409 }, { status: 503 }, ok({ url: "https://otro.test" })]) {
    const { elements, opened } = await page("#" + token, [directory(), response]);
    await elements.lista.children[0].children[1].click();
    assert.deepEqual(opened, []);
    assert.equal(elements.lista.children.length, 0);
    assert.equal(elements.solicitar.hidden, response.status !== 410);
    assert.equal(elements.reintentar.hidden, response.status === 410);
  }
});
