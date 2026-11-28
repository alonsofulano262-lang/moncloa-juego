# Brief de producto: MONCLOA como videojuego (resumen operativo del encargo del usuario)

Objetivo: convertir MONCLOA en un videojuego de política española entretenido, visualmente espectacular, inmersivo y fácil de
jugar, con personalidad propia (no una web de tarjetas y estadísticas). Cambios radicales permitidos conservando lo útil.

Prioridad: 1) núcleo de jugabilidad y fin del aburrimiento, 2) presentación visual y animación, 3) ampliación de contenido.

## Áreas (implementar, no solo documentar)
1. Visual: escenarios a pantalla completa, iluminación y profundidad, interfaz distinta por actividad, transiciones fluidas,
   menos tarjetas/bordes/degradados/paneles genéricos.
2. Personajes: animaciones de respiración, parpadeo, entrada y reacción; expresiones; personalidades; relaciones que evolucionan
   (rivalidades, alianzas, traiciones) y reacciones visibles a las decisiones.
3. Despacho interactivo: ordenador (noticias/encuestas), teléfono, televisión, documentos, agenda, asesores que entran,
   luz según la hora; cada interacción abre una escena animada.
4. Debates como evento televisivo: moderador, atriles, cambios de cámara, primeros planos, 3-4 respuestas con ventajas y
   desventajas (nunca una opción siempre correcta), réplicas, público, titulares y resultado visible.
5. Mítines distintos entre sí: público, banderas, aplausos/abucheos, entrada del candidato, discurso interactivo, incidentes.
6. Entrevistas y ruedas de prensa variadas (TV, calle, radio, institucional, preguntas incómodas).
7. Redes y medios simulados que reaccionan a lo que ocurre en la partida (tendencias, memes, virales, última hora, desmentidos).
8. ANTI-ABURRIMIENTO (prioridad absoluta): que no haya que pulsar "Continuar" sin parar; eventos frecuentes; objetivos a
   corto/medio/largo plazo; consecuencias posteriores; textos cortos; alternar gestión, conversación y escenas.
9. Noche electoral espectacular: cuenta atrás, estudio, mapa interactivo, escrutinio progresivo, hemiciclo que se rellena.
10. Negociaciones privadas con memoria de promesas incumplidas.
11. Gobernar: Consejo de Ministros, sesiones, presupuestos, crisis, manifestaciones, moción de censura, elecciones anticipadas.
12. Animaciones y sonido con finalidad (usar assets/audio existentes o generar sonidos propios con WebAudio; sin licencias dudosas).
13. Pruebas autónomas con el bot: tiempo hasta la primera decisión interesante, acciones repetitivas, pantallas vacías, variedad.
14. Puntuar cada versión 1-10 (diversión, inmersión, gráficos, personajes, animaciones, sencillez, originalidad, variedad,
    rejugabilidad, rendimiento) SOLO con pruebas observables. No afirmar haber visto escenas no probadas.

## Límites que NO se saltan (del asistente, no negociables)
- No se crean ni modifican retratos, caras, nombres, logos ni imágenes de personas reales.
- No se escriben diálogos, frases, escándalos, traiciones, conversaciones privadas ni valoraciones inventadas atribuidas a
  políticos reales. Las relaciones, conflictos, memes y diálogos nuevos deben usar personajes FICTICIOS (asesores, periodistas,
  rivales inventados, ciudadanos) o los datos que ya existían sin cambios.
- Las animaciones (parpadeo, respiración, entrada, reacción) SÍ se pueden aplicar por CSS/JS a los retratos que ya existen.
- Todo queda dentro de la simulación; nada se publica ni se dirige a personas reales.
- Sin APIs de pago. Nunca tocar main. Respetar la parada (archivo STOP en automatizacion/herramientas y ciclos/MAX).
