# Exportar las láminas a mano

Para cuando `exportar-laminas.mjs` no encuentra Chrome, o la persona prefiere hacerlo ella. El HTML que dejó
`armar-laminas.mjs` es un archivo local: no hace falta internet para abrirlo.

## Opción 1: instalar Chrome y volver a correr el script

1. Instala Google Chrome desde su página oficial (o Chromium).
2. Si quedó en un lugar raro, pon su ruta en el `.env` del proyecto: `CHROME_PATH=/ruta/a/chrome` (el script lee
   solo esa línea, desde la carpeta del proyecto). O dile la ruta a Claude y la pasa con `--chrome /ruta/a/chrome`.
3. Vuelve a correr `exportar-laminas.mjs`.

## Opción 2: captura desde el navegador (Chrome, Edge o Brave)

1. Abre `laminas.html` con doble clic. Se ven todas las láminas, una debajo de otra.
2. Agrega `#l1` al final de la dirección y presiona Enter: queda solo la lámina 1.
3. Abre las herramientas de desarrollador (Cmd+Opción+I en Mac, Ctrl+Shift+I en Windows).
4. Activa la vista de dispositivo (Cmd+Shift+M o Ctrl+Shift+M) y escribe 1080 × 1350 en las medidas.
5. Abre el menú de la vista (los tres puntos) y elige «Capturar pantalla» (Capture screenshot).
6. Repite con `#l2`, `#l3`… y nombra los archivos `lamina-01.png`, `lamina-02.png`…

## Opción 3: herramienta de diseño

Copia los textos de `laminas.json` a la plantilla de carrusel de la herramienta de diseño que ya uses, con medidas
1080 × 1350, y respeta el margen de 108 px a los lados y 135 px arriba y abajo.

## Antes de subir

- Cada PNG mide 1080 × 1350.
- Ningún texto toca el borde.
- El número de lámina y el usuario están en todas.
