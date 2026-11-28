# Ciclo 003

## Medido (5 partidas del bot, 60 pasos)
| | antes | después |
|---|---|---|
| bloqueos / caídas | 0 / 0 | 0 / 0 |
| errores únicos | 6 | 6 |
| errores `ph-answer` "not stable" | presentes | 0 |
| % decisiones | 0,28 | 0,29 |
| % solo "Continuar" | 0,55 | 0,56 |

compare.py dice `mejora`, pero las diferencias de % (±0,01) están dentro del ruido (n=5, partidas aleatorias): NO se afirma mejora de diversión medida.

## Cambios
- `css/phone2.css`: el pulso del botón verde de contestar usa `box-shadow` en vez de `transform: scale` → la caja no cambia y deja de dar "element is not stable" (medido: 0 casos).
- `css/cinema.css`: los chips de consecuencias (`.fxs .fxc`) entran escalonados con brillo verde/rojo; respeta `prefers-reduced-motion`. Efecto visual NO medido por el bot (no mide estética); revisar a ojo.

## Pendientes
- Los 6 errores restantes son clics del bot sobre botones tapados por un modal `.breaking` (noticia de última hora) legítimo o por `.trans` activo: probable artefacto de temporización del bot, no confirmado.
- % de "Continuar" (~0,55) sigue sin bajar: requiere cambios de lógica (fusionar pantallas de resultado con la siguiente escena), no solo CSS.
