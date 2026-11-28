# Ciclo 002

## Medido (5 partidas del bot, 60 pasos, Chrome + Playwright)
| | antes | después |
|---|---|---|
| bloqueos / caídas | 0 / 0 | 0 / 0 |
| errores únicos | 7 | 1 |
| % decisiones | 0,30 | 0,28 |
| % solo "Continuar" | 0,56 | 0,55 |

Veredicto de compare.py: **sin cambio claro** (mejora solo en errores de clic; las métricas de diversión
están dentro del ruido de partidas aleatorias; n=5).

## Cambio
- `css/cinema.css`: `.trans` (transición a pantalla completa) y `.bk-bg` (fondo de noticia de última hora), con todos sus
  hijos, ya no capturan el puntero. Elimina los errores medidos en `sg-opt`, `ev-opt`, `cx-go`, `res-ok`, `ob-close`.

## Pendientes
- `ph-answer` sigue con "element is not stable" (animación infinita del botón de contestar): probablemente artefacto del bot, sin medir con persona real.
- No se ha atacado el % de "Continuar" (~0,55): siguiente ciclo, consecuencias visibles tras decidir (shell.js res-ok).
