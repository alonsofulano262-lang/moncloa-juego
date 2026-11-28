# Ciclo 001

## Medido (5 partidas del bot, 60 pasos cada una, Chrome 153 + Playwright)
| | antes | después |
|---|---|---|
| bloqueos / caídas | 0 / 0 | 0 / 0 |
| errores únicos | 8 | 2 |
| % decisiones | 0,29 | 0,28 |
| % solo "Continuar" | 0,55 | 0,53 |

Veredicto de compare.py: **sin cambio claro** (la mejora está en los errores de clic; las métricas de diversión
quedan dentro del ruido de las partidas aleatorias).

## Cambio
- `css/cinema.css`: la capa decorativa `.bd.photo` (con su viñeta `.vig`) interceptaba los clics sobre botones
  (res-ok, cx-go, ev-opt, gd-open, gd-opt, sg-opt) en `.breaking`/`#overlay`. Ahora no captura el puntero.
  Efecto medido: los errores "intercepts pointer events" causados por `.vig` bajan de 8 a 0.
- `css/phone2.css`: el botón verde de contestar llamada deja de pulsar al pasar el ratón.

## Pendientes
- `ph-answer` sigue dando "element is not stable" (animación `cbp` infinita del botón); parece un artefacto del bot,
  no medido con una persona real.
- `sg-opt` interceptado a veces por `.trans` (transición a pantalla completa): revisar que no tape botones.
- No se ha atacado aún el % de "Continuar" (0,53): siguiente ciclo, consecuencias visibles tras decidir.

## Relanzado
check_stop.sh devolvió 0 (1 de 2 ciclos hechos), pero la herramienta fire_trigger fue DENEGADA por el clasificador de permisos
al intentar relanzar "Ciclo autónomo · MONCLOA". No se relanzó; el siguiente ciclo debe lanzarse a mano.
