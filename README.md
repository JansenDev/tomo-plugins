# Taller de plugins para Tomo

Web para armar plugins de Tomo sin escribir código: se carga el código fuente de tres páginas, se señalan los elementos con el ratón y se descarga el `.json`. Todo ocurre en el navegador; no hay servidor.

- `nucleo.js`: lectura de reglas (igual que `PluginParser.kt` de Tomo) y propuesta de selectores.
- `app.js`: pantalla. `ejemplo/`: webcómic de muestra, propio. `guia.html`: guía escrita.
- Probar en local: `python3 -m http.server` en esta carpeta.

## Tomo (APK)

El APK está en [Releases](https://github.com/JansenDev/tomo-plugins/releases/latest). Requiere Android 8 o superior y procesador de 64 bits (arm64).

Tomo es un derivado de [Mihon](https://github.com/mihonapp/mihon) 0.21.3, con licencia [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Cambia el nombre, el ícono y el identificador, y agrega los plugins. No está afiliado a Mihon ni a Tachiyomi. No incluye contenido: úsalo con tus archivos y con webs que permitan este uso.
