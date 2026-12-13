(() => {
  const endpoint = "https://admin.lagunacanrash.com/api/public/v1/estacionamiento/foto";
  const status = document.getElementById("estado");
  const capture = document.getElementById("captura");
  const image = document.getElementById("foto");
  const current = document.getElementById("actual");
  const date = document.getElementById("fecha");
  const age = document.getElementById("antiguedad");
  const upcoming = document.getElementById("siguiente");
  const nextDate = document.getElementById("proxima");
  const remaining = document.getElementById("restante");
  const minute = 60_000;
  const formatter = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "short",
    hour12: true,
    hour: "numeric",
    minute: "2-digit",
  });
  let pending = false;
  let ended = false;
  let clock;
  let visit;

  async function report(token, capturedAt) {
    if (document.hidden || ended || window.location.hash !== `#${token}`) return;
    try {
      if (!visit || visit.token !== token) {
        const bytes = window.crypto.getRandomValues(new Uint8Array(16));
        const id = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
        visit = { token, id, opened: false, confirmed: null };
      }
      const currentVisit = visit;
      if (capturedAt ? currentVisit.confirmed === capturedAt : currentVisit.opened) return;
      const response = await fetch(`${endpoint}/uso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, apertura: currentVisit.id, capturada_en: capturedAt }),
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
      });
      if (response.ok) {
        currentVisit.opened = true;
        if (capturedAt) currentVisit.confirmed = capturedAt;
      }
    } catch {
      return;
    }
  }

  function updateClock() {
    clearTimeout(clock);
    if (capture.hidden || document.hidden) return;
    const now = Date.now();
    let delay = minute;
    if (!current.hidden) {
      const elapsed = Math.max(0, now - Date.parse(date.dateTime));
      const minutes = Math.floor(elapsed / minute);
      age.textContent = minutes ? `(hace ${minutes} min)` : "(hace menos de 1 min)";
      delay = minute - elapsed % minute;
    }
    if (!upcoming.hidden) {
      const until = Date.parse(nextDate.dateTime) - now;
      remaining.textContent = until > 0
        ? `(en ${Math.ceil(until / minute)} min)`
        : "(esperando actualización)";
      if (until > 0) delay = Math.min(delay, until % minute || minute);
    }
    clock = setTimeout(updateClock, delay);
  }

  function hideImage(message) {
    clearTimeout(clock);
    capture.hidden = true;
    image.onload = null;
    image.removeAttribute("src");
    status.textContent = message;
  }

  function show(payload, token) {
    void report(token);
    const hasPhoto = payload.estado === "foto" && payload.imagen
      && Number.isFinite(Date.parse(payload.capturada_en));
    const hasNext = Number.isFinite(Date.parse(payload.proxima_captura));
    if (!hasPhoto && !hasNext) {
      hideImage("Imagen no disponible.");
      return;
    }

    current.hidden = !hasPhoto;
    image.hidden = !hasPhoto;
    upcoming.hidden = !hasNext;
    if (hasPhoto) {
      date.dateTime = payload.capturada_en;
      date.textContent = formatter.format(new Date(payload.capturada_en));
      image.onload = () => {
        if (!capture.hidden && !image.hidden) void report(token, payload.capturada_en);
      };
      image.src = `data:image/jpeg;base64,${payload.imagen}`;
      status.textContent = payload.actualizacion_pendiente
        ? "No se pudo actualizar la foto. Se muestra la última captura disponible."
        : "";
    } else {
      image.onload = null;
      image.removeAttribute("src");
      status.textContent = payload.estado === "espera"
        ? "Esperando la primera foto de tu estadía."
        : "Imagen no disponible.";
    }
    if (hasNext) {
      nextDate.dateTime = payload.proxima_captura;
      nextDate.textContent = formatter.format(new Date(payload.proxima_captura));
    }
    capture.hidden = false;
    updateClock();
  }

  async function refresh() {
    if (pending || ended || document.hidden) return;
    const token = window.location.hash.slice(1);
    if (!/^[a-zA-Z0-9_-]{22}$/.test(token)) {
      ended = true;
      hideImage("Este enlace es inválido o ya terminó el acceso.");
      return;
    }
    pending = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (response.status === 404) {
        ended = true;
        hideImage("Este enlace es inválido o ya terminó el acceso.");
      } else if (response.ok) {
        show(await response.json(), token);
      } else {
        hideImage("Imagen no disponible. Volveremos a intentarlo.");
      }
    } catch {
      hideImage("Imagen no disponible. Volveremos a intentarlo.");
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }

  document.addEventListener("visibilitychange", () => {
    updateClock();
    void refresh();
  });
  window.addEventListener("pageshow", refresh);
  setInterval(refresh, minute);
  void refresh();
})();
