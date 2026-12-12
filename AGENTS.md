# Sitio público

Leer las [reglas comunes](https://github.com/abelardoDZV/lagunacanrash/blob/main/AGENTS.md)
en `/home/gd/work/rodolfo/lagunacanrash/AGENTS.md` y aplicar las del workspace.
Consultar [README](README.md) para construir y validar el sitio estático.

- Mantener ES/EN y el CSS compilado. Consultar carta y tarifas de Admin mediante
  `/carta/carta_api` y `/carta/precios-trucha_api`. Preservar CORS, categorías,
  repetidos, precios y anticipación. Ante fallos conservar la última lectura.
- Coordinar el formato con CustomerMenu de Admin. Conservar compatibilidad
  ES5 y Chromium 38 para recursos consumidos por la LG webOS 3.5.
- Las consultas de visita preparan un mensaje sin enviarlo ni confirmar reserva.
- Si cambia el contrato, coordinar primero Admin y después Public. La instalación
  en el VPS se gestiona por separado mediante vps-deploy.
