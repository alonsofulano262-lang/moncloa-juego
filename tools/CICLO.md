# Instrucciones de un ciclo autónomo (agente en la nube)

Repositorio: alonsofulano262-lang/moncloa-juego. NUNCA modificar `main`. NUNCA tocar nombres, caras, logos, frases ni
valoraciones de personas reales. Sin APIs de pago. Todo en español.

## 0. Preparación
1. Clona (o actualiza) el repo en /home/claude/moncloa-juego y haz `git fetch origin`.
2. Ejecuta `bash tools/bot/check_stop.sh` desde una copia de la rama `automatizacion/herramientas`. Si devuelve 1: NO hagas nada más; informa del motivo y TERMINA (no relances ciclo).
3. Determina el número de ciclo N = (cantidad de ramas `ciclo/NNN-*` con tres dígitos en origin) + 1. Parte de la rama `ciclo/NNN-*` más reciente
   (o de `automatizacion/herramientas` si no hay ninguna). Crea `ciclo/NNN-AAAAMMDD-HHMM` (NNN con 3 dígitos).
4. Si no hay Chrome/Playwright (`ls /opt/npm-tools/node_modules/playwright`, `which google-chrome chromium`), intenta
   `npx playwright install chromium`. Si es imposible, escribe el bloqueo real en `ciclos/NNN/notas.md`, haz commit y push
   de la rama y TERMINA sin relanzar.

## 1. Medir ANTES
`python3 -m http.server 8765 &` en la raíz del repo y luego
`CHROME_PATH=<ruta chrome> node tools/bot/suite.mjs --out ciclos/NNN/antes --steps 60`.
Mira las capturas (Read) y `summary.json`. Metas: 0 errores, 0 bloqueos, MENOS pulsar "Continuar" sin decidir
(avgPctContinuar), MÁS decisiones con consecuencia visible.

## 2. Elegir y aplicar mejoras (AMBICIOSAS)
Lee `docs/BRIEF.md` (encargo del usuario y límites no negociables) antes de elegir. Todo ciclo debe respetar sus límites
sobre personas reales y puntuar 1-10 las áreas tocadas SOLO con evidencia (capturas/métricas) en `notas.md`.
Ya están hechos los arreglos de clics y errores técnicos: NO pierdas el ciclo en eso. Cada ciclo debe entregar UNA mejora
grande y visible de experiencia de juego (hasta 12 archivos, puedes crear JS/CSS nuevos). Objetivos, por orden:
1. Bajar el % de pasos de solo "Continuar" (hoy ~0,55): fusiona pantallas de resultado con la siguiente escena,
   elimina confirmaciones innecesarias, haz que el resultado de una decisión se vea en la propia escena.
2. Mítines y debates más cinematográficos: cámara lenta/zoom (CSS), barras de cine, música/sonido ya existentes en assets/audio,
   reacciones del público animadas, subtítulos dinámicos.
3. Personajes: animaciones de entrada, respiración, expresiones y reacciones sobre los retratos existentes (SIN cambiar nombres,
   caras ni imágenes de personas reales; las animaciones se aplican por CSS/JS a lo que ya hay).
4. Consecuencias visibles: números de cabecera que cuentan, flashes de color, titulares de noticias tras cada decisión.
5. Que el bot pueda llegar al final de una partida (elecciones o resultado): si se atasca, arregla el bloqueo del juego.
Valida con `node --check` y mirando las capturas (Read). Si algo empeora, revierte.

## 3. Medir DESPUÉS y comparar
`node tools/bot/suite.mjs --out ciclos/NNN/despues --steps 60` y
`python3 tools/bot/compare.py ciclos/NNN/antes ciclos/NNN/despues ciclos/NNN/comparacion.json`.
Si el veredicto es `empeora`: revierte el cambio responsable (git revert) y vuelve a medir una vez.

## 4. Guardar
Escribe `ciclos/NNN/notas.md` (qué se midió, qué se cambió, resultado, pendientes). Borra capturas pesadas salvo
`00_menu.png`, `final.png` y `stuck.png` de cada ejecución. Commit(s) en español, `git push -u origin ciclo/NNN-...`.
Nunca push a `main`.

## 5. Siguiente ciclo (dentro de la MISMA sesión)
La plataforma deniega que un ciclo se relance a sí mismo con `fire_trigger`, así que NO lo uses. En su lugar, al terminar
el paso 4 ejecuta otra vez `bash tools/bot/check_stop.sh`. Si devuelve 0, empieza inmediatamente el ciclo siguiente en esta
misma sesión (vuelve al paso 0.3 partiendo de la rama del ciclo recién subido). Repite hasta que devuelva 1 (STOP o máximo
de ciclos en `ciclos/MAX`). Si devuelve 1, termina. Informe final breve: ramas creadas, veredictos y motivo de parada.
