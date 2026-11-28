// Cuentas, medios y plantillas de texto ficticios. Nada de esto corresponde a perfiles ni noticias reales.
export const OUTLETS = [
  { id: 'meridiano', name: 'Diario Meridiano', ideo: -0.4, kind: 'Prensa', sens: 0.3, color: '#b53a3a' },
  { id: 'atlantico', name: 'El Atlántico', ideo: 0.4, kind: 'Prensa', sens: 0.3, color: '#2b5f9e' },
  { id: 'vozpublica', name: 'La Voz Pública', ideo: -0.8, kind: 'Digital', sens: 0.6, color: '#c23a8a' },
  { id: 'observador', name: 'El Observador Liberal', ideo: 0.75, kind: 'Digital', sens: 0.6, color: '#2f7f5f' },
  { id: 'canal24', name: 'Canal 24 Noticias', ideo: 0.0, kind: 'TV', sens: 0.7, color: '#d98b1a' },
  { id: 'agora', name: 'Radio Ágora', ideo: -0.1, kind: 'Radio', sens: 0.4, color: '#6a5acd' },
  { id: 'nacionaltv', name: 'Nacional TV', ideo: 0.0, kind: 'TV', sens: 0.2, color: '#4a6a8a' },
  { id: 'pulso', name: 'Pulso Digital', ideo: 0.1, kind: 'Digital', sens: 0.8, color: '#e0457b' },
];
export const OUTLET = Object.fromEntries(OUTLETS.map(o => [o.id, o]));
export const JOURNALISTS = [
  ['Clara Montoya', 'meridiano'], ['Raúl Beltrán', 'atlantico'], ['Inés Aguirre', 'vozpublica'], ['Tomás Villar', 'observador'],
  ['Lidia Cordero', 'canal24'], ['Marcos Ibáñez', 'agora'], ['Elena Soriano', 'nacionaltv'], ['Gael Pardo', 'pulso'],
  ['Natalia Ferrer', 'meridiano'], ['Aurelio Campos', 'atlantico'], ['Bea Quintana', 'canal24'], ['Íñigo Larrea', 'nacionaltv'],
];

export const FIRST = ['Marta', 'Luis', 'Carmen', 'Javier', 'Lucía', 'Pablo', 'Elena', 'Sergio', 'Nuria', 'Iván', 'Rocío', 'Andrés', 'Paula', 'Hugo', 'Alba', 'Dani', 'Marina', 'Rafa', 'Sofía', 'Óscar', 'Noelia', 'Gonzalo', 'Aitana', 'Beltrán'];
export const HANDLE_TAIL = ['_opina', '_desdemadrid', '_enlared', '_real', '_sinfiltro', '_vota', '_88', '_de_barrio', '_cañas', '_enserio', '_pienso', '_hoy'];
export const COMMUNITIES = [
  { n: 'Foro Progresistas', lean: -0.7 }, { n: 'Liberales en Red', lean: 0.6 }, { n: 'Mundo Rural', lean: 0.3 },
  { n: 'Jóvenes Precarios', lean: -0.4 }, { n: 'Pensionistas Conectados', lean: 0.0 }, { n: 'Autónomos Unidos', lean: 0.4 },
];
export const CREATORS = ['PolíticaSinFiltro', 'ElResumenDeHoy', 'La Cuenta Pendiente', 'Mini Debates', 'DatosYCañas', 'Zasca Express'];
export const MEME_ACCTS = ['memes_del_hemiciclo', 'zasca_politico', 'el_tuit_del_dia', 'politica_en_gif'];

export const CIT_PRE_POS = ['Por fin alguien lo dice claro.', 'Esto es lo que necesitábamos oír.', 'Gran punto.', 'Hilo para guardar.', 'Con esto sí me convences.', 'Ojalá se cumpla.', 'Respeto, esto es valentía.'];
export const CIT_PRE_NEG = ['Otra vez lo mismo…', 'No cuela.', 'Palabras, palabras…', 'Qué poca vergüenza.', 'Me parece insuficiente.', 'Qué fácil es decirlo desde ahí.', 'Esperaré a verlo.'];
export const CIT_PRE_NEU = ['Interesante, a ver cómo se concreta.', 'Veremos qué dice la letra pequeña.', 'No sé qué pensar.', 'Hay matices que conviene debatir.', 'Habrá que ver los números.'];
export const CIT_SUF = ['', '', '', ' ¿Y los plazos?', ' Lo comparto con mi grupo.', ' Que alguien explique cómo se financia.', ' Me quedo con la idea.', ' Y luego dirán que no es para tanto.'];

export const JOURN = {
  pos: ['Análisis | «{frag}»: el movimiento coloca a {P} en una posición cómoda en el debate sobre {topic}.', 'Fuentes de su entorno defienden que «{frag}» es un mensaje calculado para ampliar su base.', '{topic}: la propuesta de {P} gana tracción entre votantes indecisos, según sondeos internos.'],
  neg: ['Críticas a {P} por «{frag}»: expertos dudan de su viabilidad en {topic}.', 'Cuestionan a {P}: ¿cómo se financia «{frag}»? Silencio en su equipo.', 'Revuelo por «{frag}»: aliados toman distancia y piden concreción sobre {topic}.'],
  neu: ['{P} lanza «{frag}» y reabre el debate sobre {topic}. Los analistas piden letra pequeña.', 'Lo que dice y lo que calla {P} en {topic}: una lectura de «{frag}».'],
  contr: ['Hemeroteca | El {date} {P} defendía lo contrario sobre {topic}. «{old}» frente a «{frag}».', 'Contradicción: {P} cambia de posición en {topic} (antes: «{old}»).'],
};
export const RIVAL = {
  atk: ['Portavoz de {R}: «Mucho eslogan sobre {topic} y ninguna solución. Los ciudadanos merecen más que titulares.»', 'Desde {R} replican: «Hablar de {topic} sin presupuesto es propaganda».', 'Fuentes de {R}: «{P} improvisa en {topic}; nosotros traemos un plan».'],
  mock: ['{R} ironiza sobre «{frag}»: «Nos alegra que {P} descubra {topic} a estas alturas».', 'Respuesta de {R}: «Cuando se llega tarde a {topic}, se intenta ocultar con ruido».'],
  praise: ['{R} admite que en {topic} «hay coincidencias» con {P}, aunque pide más detalle.', 'Sorpresa: {R} tiende la mano a {P} en {topic}.'],
};
export const MEMES = ['Yo escuchando el discurso sobre {topic}: 🧍‍♂️🔥🙂', 'Cuando dicen «{frag}» y tú ya has leído el programa del 2019 😐', 'POV: llevas tres semanas con {topic} como único tema de conversación 🫠', 'Me: no voy a hablar de política. El grupo de WhatsApp: «{frag}» 💀', 'Sin ánimo de ofender, pero {topic} merece algo mejor que un tuit 🙃'];
export const CREATOR_T = ['🎬 «{frag}» — lo que NO te cuentan (2:14)', '🎬 Reacciono a lo último sobre {topic} y me quedo a cuadros', '🎬 {topic} en 60 segundos: ¿humo o realidad?', '🎬 Comparo lo que se dijo antes y lo que se dice hoy sobre {topic}'];
export const COMM_T = ['Hilo en {C}: ¿qué opináis de «{frag}»? Va fuerte.', 'Debate abierto en {C} sobre {topic}: la comunidad está dividida.', '{C} organiza una votación sobre «{frag}».'];

// Reacciones en escenas de prensa según resultado (tier)
export const PRESS_BEATS = {
  good: ['Se escucha un murmullo de aprobación en la sala.', 'Los periodistas toman nota con interés.', 'Alguien al fondo asiente mientras teclea.'],
  mid: ['La sala queda en silencio, esperando más.', 'El moderador pasa a la siguiente pregunta sin comentarios.', 'Hay miradas cruzadas entre los reporteros.'],
  bad: ['Un murmullo incómodo recorre la sala.', 'El periodista levanta la ceja y repregunta con gesto escéptico.', 'Dos cámaras se acercan para captar el momento.'],
};

// Titulares de portada por postura del medio respecto al protagonista: favor / neutral / contra
export const HEAD = {
  playerGood: { f: ['{P} marca el paso del debate: «{q}»', '{P} conecta con la calle y refuerza su liderazgo'], n: ['{P} defiende «{q}» y gana terreno en {topic}', 'Declaraciones de {P}: la lectura de {topic}'], c: ['{P} intenta tapar sus carencias con «{q}»', 'Mucho ruido de {P}; el fondo sigue sin llegar'] },
  playerBad: { f: ['Se orquesta una campaña contra {P} por «{q}»', 'Los de siempre cargan contra {P}'], n: ['{P} abre una polémica con «{q}»', 'Tropiezo de {P} en {topic}'], c: ['Error de bulto de {P}: «{q}»', '{P}, contra las cuerdas por «{q}»'] },
  pollUp: { f: ['{P} se dispara en las encuestas', 'La ola de {P} se consolida: {x}%'], n: ['{P} sube hasta el {x}% en el último sondeo', 'Encuesta: {P} crece {d} puntos'], c: ['Una encuesta generosa sube a {P} hasta el {x}%: cautela', '{P} mejora, pero el sondeo no despeja dudas'] },
  pollDown: { f: ['Sondeo sesgado hunde a {P}: dudas sobre la metodología', '{P} resiste pese a una encuesta desfavorable'], n: ['{P} cae hasta el {x}% en el último sondeo', 'Encuesta: {P} pierde {d} puntos'], c: ['{P} se desploma en las encuestas: {x}%', 'La crisis de {P} se refleja ya en los sondeos'] },
  event: { f: ['{E}: el Gobierno no puede mirar a otro lado', '{E}: se necesita unidad'], n: ['{E}: lo que sabemos hasta ahora', '{E}: reacciones políticas'], c: ['{E} y la gestión: ¿quién responde?', '{E}: crece la presión sobre las instituciones'] },
  govWear: { f: ['El Gobierno resiste el desgaste de la legislatura', 'Balance de gestión: luces y sombras'], n: ['El desgaste del Ejecutivo se nota en los sondeos', 'Legislatura: ¿cuánto aguanta el Gobierno?'], c: ['Un Gobierno agotado: crecen las voces que piden elecciones', 'El desgaste golpea al Gobierno'] },
};

export const ADVISOR_LINES = {
  moderado: ['Yo bajaría el tono: {topic} se gana con serenidad y datos.', 'Prudencia. Cualquier exceso en {topic} lo pagarás en la hemeroteca.'],
  agresivo: ['Contraataca ya en {topic}: quien marca el ritmo, gana la semana.', 'No dejes que {topic} sea el tema del rival. Golpea primero.'],
  populista: ['Dilo con palabras que entienda tu abuela: {topic} es cosa de la gente, no de expertos.', 'Sal a la calle con {topic}: un acto vale más que diez comunicados.'],
  tecnocratico: ['Prepara números sólidos sobre {topic} antes de abrir la boca.', 'En {topic}, una propuesta con coste y calendario te blindará.'],
};
export const ENEMY_NAMES = ['Ramón Casal', 'Berta Olmos', 'Eusebio Vidal', 'Carlota Mena', 'Aurelio Pons', 'Inma Roldán', 'Nacho Ferrán', 'Mercedes Lago'];
export const FICT_SCANDAL = ['Operación Faro', 'Caso Lindero', 'Trama Cantera', 'Caso Mareas', 'Operación Zarza'];
export const FICT_PEOPLE = ['Evaristo Lobato', 'Genoveva Ruiz-Serra', 'Cándido Marín', 'Leocadia Prado', 'Anselmo Vega', 'Herminia Torre'];
