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

## 2. Elegir y aplicar mejoras (máx. 5 archivos, cambios pequeños)
Prioridad: diversión, personajes (sin tocar los reales), animaciones cinematográficas, inmersión, sencillez, debates,
mítines, decisiones y consecuencias visibles. Ideas: menos pantallas de "Continuar", consecuencias visibles tras decidir,
transiciones y animaciones CSS, feedback visual en la cabecera al cambiar los números, mejoras de legibilidad.
Verifica en el código antes de tocar. Revisa `node --check` de cada .js modificado.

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
