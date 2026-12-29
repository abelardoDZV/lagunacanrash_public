(() => {
  const endpoint = "https://clientes.lagunacanrash.com/api/public/v1/transportistas/movilidades";
  const token = window.location.hash.slice(1);
  const element = id => document.getElementById(id);
  const list = element("lista");
  const status = element("estado");
  const retry = element("reintentar");
  const renew = element("solicitar");
  const language = element("idioma");
  const expiry = element("vence");
  const labels = {
    es: {
      title: element("titulo").textContent,
      notice: element("aviso").textContent,
      loading: "Consultando movilidades…",
      missing: "Solicita un enlace para ver las movilidades inscritas.",
      ended: "Este enlace venció o ya no es válido.",
      empty: "Por ahora no hay movilidades inscritas activas.",
      removed: "Esta movilidad ya no está activa. Vuelve a consultar la lista.",
      error: "No pudimos completar la consulta. Inténtalo de nuevo.",
      opening: "Abriendo WhatsApp…",
      retry: "Volver a consultar",
      renew: "Solicitar enlace por WhatsApp",
      driver: "Movilidad",
      capacity: n => n === 1 ? "Hasta 1 pasajero" : "Hasta " + n + " pasajeros",
      expires: "Vence el ",
    },
    en: {
      title: "Registered drivers",
      notice: "Drivers are independent and do not work for Laguna Canrash. The customer and driver are responsible for the agreement, fares and delivery of the service.",
      loading: "Loading drivers…",
      missing: "Request a link to see the registered drivers.",
      ended: "This link has expired or is no longer valid.",
      empty: "There are currently no active drivers on the list.",
      removed: "This driver is no longer active. Please refresh the list.",
      error: "We couldn't complete your request. Please try again.",
      opening: "Opening WhatsApp…",
      retry: "Refresh list",
      renew: "Request a link on WhatsApp",
      driver: "Driver",
      capacity: n => n === 1 ? "Up to 1 passenger" : "Up to " + n + " passengers",
      expires: "Link valid until ",
    },
  };
  let lang = "es";
  let state = "loading";
  let items = [];
  let until;
  let timer;
  let pending = false;

  function render() {
    const text = labels[lang];
    document.documentElement.lang = lang;
    document.title = text.title + " · Laguna Canrash";
    language.textContent = lang === "es" ? "English" : "Español";
    language.lang = lang === "es" ? "en" : "es";
    element("titulo").textContent = text.title;
    element("aviso").textContent = text.notice;
    retry.textContent = text.retry;
    renew.textContent = text.renew;
    status.textContent = text[state] || "";
    retry.hidden = !["error", "removed", "empty"].includes(state);
    renew.hidden = !["missing", "ended"].includes(state);
    expiry.textContent = until ? text.expires + until.toLocaleString(lang === "es" ? "es-PE" : "en-US", {
      dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima",
    }) + " (Lima)" : "";
    list.replaceChildren();
    items.forEach(({ capacidad, referencia }, index) => {
      const row = document.createElement("li");
      const info = document.createElement("div");
      const name = document.createElement("strong");
      const capacity = document.createElement("small");
      const button = document.createElement("button");
      name.textContent = text.driver + " " + (index + 1);
      capacity.textContent = text.capacity(capacidad);
      button.type = "button";
      button.textContent = "WhatsApp ↗";
      button.setAttribute("aria-label", "WhatsApp · " + name.textContent + " · " + capacity.textContent);
      button.addEventListener("click", () => request(referencia));
      info.append(name, capacity);
      row.append(info, button);
      list.append(row);
    });
  }

  function clear(next) {
    clearTimeout(timer);
    state = next;
    items = [];
    until = null;
    render();
  }

  async function request(referencia) {
    if (pending) return;
    if (!/^[0-9a-f]{32}$/.test(token)) return clear(token ? "ended" : "missing");
    pending = true;
    if (referencia) {
      state = "opening";
      status.textContent = labels[lang].opening;
    } else {
      clear("loading");
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ token, referencia }),
        signal: controller.signal,
      });
      if (response.status === 410) return clear("ended");
      if (response.status === 409) return clear("removed");
      if (!response.ok) throw new Error();
      const { data } = await response.json();
      if (window.location.hash !== "#" + token || state === "ended") return;
      if (referencia) {
        if (!/^https:\/\/wa\.me\/[1-9]\d{9,14}\?text=/.test(data.url)) throw new Error();
        state = "";
        status.textContent = "";
        window.location.assign(data.url);
        return;
      }
      until = new Date(data.vence_en);
      if (!Number.isFinite(until.getTime()) || !Array.isArray(data.items)) throw new Error();
      items = data.items;
      state = items.length ? "" : "empty";
      timer = setTimeout(() => clear("ended"), Math.max(0, until.getTime() - Date.now()));
      render();
    } catch {
      clear("error");
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }

  language.addEventListener("click", () => {
    lang = lang === "es" ? "en" : "es";
    render();
  });
  retry.addEventListener("click", () => request());
  window.addEventListener("hashchange", () => window.location.reload());
  window.addEventListener("pageshow", event => {
    if (event.persisted) request();
  });
  request();
})();
