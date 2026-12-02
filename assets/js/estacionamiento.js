(() => {
  const endpoint = "https://admin.lagunacanrash.com/api/public/v1/estacionamiento/foto";
  const status = document.getElementById("estado");
  const capture = document.getElementById("captura");
  const image = document.getElementById("foto");
  const date = document.getElementById("fecha");
  const formatter = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });
  let pending = false;
  let ended = false;

  function hideImage(message) {
    capture.hidden = true;
    image.removeAttribute("src");
    status.textContent = message;
  }

  function show(payload) {
    if (payload.estado === "foto" && payload.imagen && payload.capturada_en) {
      date.dateTime = payload.capturada_en;
      date.textContent = formatter.format(new Date(payload.capturada_en));
      image.src = `data:image/jpeg;base64,${payload.imagen}`;
      capture.hidden = false;
      status.textContent = payload.actualizacion_pendiente
        ? "No se pudo actualizar la foto. Se muestra la última captura disponible."
        : "";
    } else if (payload.estado === "espera" && payload.proxima_captura) {
      hideImage(`Próxima captura el ${formatter.format(new Date(payload.proxima_captura))} (hora de Perú).`);
    } else {
      hideImage("Imagen no disponible.");
    }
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
        show(await response.json());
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

  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  setInterval(refresh, 60_000);
  void refresh();
})();
