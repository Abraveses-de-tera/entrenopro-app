// =============================================================================
// CGM RENDIMIENTO · BASE DE DATOS MAESTRA DE EJERCICIOS Y PLANTILLAS (v1.0)
// Metadatos base sin URLs públicas: los enlaces de vídeo llegan solo desde Firestore tras iniciar sesión
// 100% compatible sin conexión (PWA)
// =============================================================================

(function(global) {
  'use strict';

  var EJERCICIOS_BASE = [
    {"id":"crunch_abdominal_en_banco_plano","nombre":"Crunch abdominal en banco plano","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"crunch_abdominal_en_maquina","nombre":"Crunch abdominal en máquina","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"crunch_abdominal_declinado","nombre":"Crunch abdominal declinado","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"crunch_abdominal","nombre":"Crunch abdominal","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_de_pierna","nombre":"Elevaciones de pierna","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_de_rodillas","nombre":"Elevaciones de rodillas","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"plancha_abdominal","nombre":"Plancha abdominal","grupo":"Abdomen","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_antebrazo_barra_z","nombre":"Curl antebrazo barra z","grupo":"Antebrazo","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"extension_antebrazo_barra_z","nombre":"Extensión antebrazo barra z","grupo":"Antebrazo","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_arana","nombre":"Curl araña","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_bayesian_unilateral","nombre":"Curl bayesian unilateral","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_alterno","nombre":"Curl biceps alterno","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_barra_z","nombre":"Curl biceps barra z","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_mancuerna_banco_inclinado","nombre":"Curl biceps mancuerna banco inclinado","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_mancuernas","nombre":"Curl biceps mancuernas","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_polea","nombre":"Curl biceps polea","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_biceps_polea_alta","nombre":"Curl biceps polea alta","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_concentrado","nombre":"Curl concentrado","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"curl_martillo_mancuernas","nombre":"Curl martillo mancuernas","grupo":"Bíceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"dominadas","nombre":"Dominadas","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"dominadas_asistidas","nombre":"Dominadas asistidas","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"encogimientos_con_barra","nombre":"Encogimientos con barra","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"encogimientos_con_mancuerna","nombre":"Encogimientos con mancuerna","grupo":"Trapecio","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_agarre_abierto","nombre":"Jalón agarre abierto","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_agarre_cerrado","nombre":"Jalón agarre cerrado","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_agarre_neutro","nombre":"Jalón agarre neutro","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_al_pecho_agarre_neutro","nombre":"Jalón al pecho agarre neutro","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_al_pecho_agarre_v","nombre":"Jalon al pecho agarre v","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_unilateral","nombre":"Jalón unilateral","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"jalon_unilateral_en_polea","nombre":"Jalón unilateral en polea","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"pullover","nombre":"Pullover","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"remo_con_barra","nombre":"Remo con barra","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"remo_con_barra_polea","nombre":"Remo con barra polea","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"remo_con_mancuerna","nombre":"Remo con mancuerna","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"remo_gironda","nombre":"Remo gironda","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_frontales","nombre":"Elevaciones frontales","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_frontales_apoyado_en_banco","nombre":"Elevaciones frontales apoyado en banco","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_frontales_polea","nombre":"Elevaciones frontales polea","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales","nombre":"Elevaciones laterales","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales_apoyado_en_banco","nombre":"Elevaciones laterales apoyado en banco","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales_en_maquina","nombre":"Elevaciones laterales en máquina","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales_en_polea","nombre":"Elevaciones laterales en polea","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales_polea","nombre":"Elevaciones laterales polea","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"elevaciones_laterales_sentado","nombre":"Elevaciones laterales sentado","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"facepull","nombre":"Facepull","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"hombro_posterior_en_polea","nombre":"Hombro posterior en polea","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"hombro_posterior_mancuerna","nombre":"Hombro posterior mancuerna","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"pajaros_en_maquina","nombre":"Pájaros en máquina","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_militar_con_mancuerna","nombre":"Press militar con mancuerna","grupo":"Hombro","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"aparturas_en_maquina","nombre":"Aparturas en máquina","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"aperturas_con_mancuerna","nombre":"Aperturas con mancuerna","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"aperturas_con_mancuerna_banco_plano","nombre":"Aperturas con mancuerna banco plano","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"contractora","nombre":"Contractora","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"cruces_en_polea_desde_abajo","nombre":"Cruces en polea desde abajo","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"cruces_en_polea_desde_arriba","nombre":"Cruces en polea desde arriba","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"flexiones","nombre":"Flexiones","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"fondos","nombre":"Fondos","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_banca","nombre":"Press banca","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_con_mancuerna","nombre":"Press con mancuerna","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_declinado","nombre":"Press declinado","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_inclinado_con_mancuerna","nombre":"Press inclinado con mancuerna","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_inclinado_en_maquina","nombre":"Press inclinado en máquina","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_plano_en_maquina","nombre":"Press plano en máquina","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_sentado_en_maquina","nombre":"Press sentado en máquina","grupo":"Pecho","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"aduccion_en_maquina","nombre":"Aducción en máquina","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"aductor_en_maquina","nombre":"Aductor en máquina","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"extension_de_cuadriceps","nombre":"Extensión de cuadriceps","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"femoral_de_pie","nombre":"Femoral de pie","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"femoral_de_pie_en_maquina","nombre":"Femoral de pie en máquina","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"femoral_sentado","nombre":"Femoral sentado","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"femoral_tumbado","nombre":"Femoral tumbado","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"femoral_tumbado_en_maquina","nombre":"Femoral tumbado en máquina","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"gemelo_de_pie","nombre":"Gemelo de pie","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"gemelo_sentado","nombre":"Gemelo sentado","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"gemelos_en_maquina","nombre":"Gemelos en máquina","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"gemelos_en_prensa","nombre":"Gemelos en prensa","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"hip_thrust","nombre":"Hip thrust","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"patada_de_gluteo","nombre":"Patada de glúteo","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"patada_de_gluteo_2","nombre":"Patada de glúteo (2)","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"peso_muerto_con_barra","nombre":"Peso muerto con barra","grupo":"Espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"peso_muerto_convencional","nombre":"Peso muerto convencional","grupo":"Pierna espalda","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"peso_muerto_rumano_con_barra","nombre":"Peso muerto rumano con barra","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"prensa","nombre":"Prensa","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"prensa_horizontal","nombre":"Prensa horizontal","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sentadilla_bulgara_en_maquina_smith","nombre":"Sentadilla búlgara en máquina smith","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sentadilla_multipower","nombre":"Sentadilla multipower","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sentadilla_hack","nombre":"Sentadilla hack","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sentadilla_profunda_pies_juntos","nombre":"Sentadilla profunda pies juntos","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sentadilla_sumo","nombre":"Sentadilla sumo","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"sldl","nombre":"SLDL","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"zancada_en_smith","nombre":"Zancada en smith","grupo":"Pierna","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"patada_de_triceps","nombre":"Patada de triceps","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_frances","nombre":"Press francés","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_frances_con_mancuerna","nombre":"Press francés con mancuerna","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_frances_sobre_cabeza","nombre":"Press frances sobre cabeza","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_trasnuca","nombre":"Press trasnuca","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_trasnuca_con_mancuerna","nombre":"Press trasnuca con mancuerna","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_trasnuca_con_mancuerna_a_una_mano","nombre":"Press trasnuca con mancuerna a una mano","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"press_triceps_fuerza","nombre":"Press triceps Fuerza","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"triceps_en_polea_con_barra","nombre":"Triceps en polea con barra","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"triceps_en_polea_con_cuerda","nombre":"Triceps en polea con cuerda","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""},
    {"id":"triceps_polea_unilateral","nombre":"Triceps polea unilateral","grupo":"Tríceps","video_url":"","video_type":"none","driveId":"","driveUrl":""}
  ];

  // Sinónimos comunes en castellano para facilitar búsquedas y matching PDF
  var SINONIMOS = {
    'pull over en polea': 'pullover',
    'pullover en polea': 'pullover',
    'pullover en polea alta': 'pullover',
    'remo dorian': 'remo con barra',
    'posterior en maquina': 'pajaros en maquina',
    'remo al menton en polea': 'facepull',
    'press inclinado': 'press inclinado en maquina',
    'aperturas': 'aperturas con mancuerna',
    'cruce de poleas': 'cruces en polea desde abajo',
    'cruces de polea': 'cruces en polea desde abajo',
    'press militar': 'press militar con mancuerna',
    'sentadilla pendular': 'sentadilla hack',
    'extensiones de cuadriceps': 'extension de cuadriceps',
    'extension cuadriceps': 'extension de cuadriceps',
    'aductor': 'aductor en maquina',
        'prensa de piernas': 'prensa',
    'prensa inclinada': 'prensa',
    'curl de biceps con mancuernas': 'curl biceps mancuernas',
    'curl con mancuernas': 'curl biceps mancuernas',
    'triceps en polea con cuerda': 'triceps en polea con cuerda',
    'curl de biceps en banco scott': 'curl arana',
    'curl banco scott': 'curl arana',
    'triceps tras nuca unilateral': 'press trasnuca con mancuerna a una mano',
    'curl martillo': 'curl martillo mancuernas',
    'aperturas en maquina': 'aparturas en maquina',
    'press frances con barra z': 'press frances',
    'sldl peso muerto piernas rigidas': 'sldl'
  };

  function normalizar(texto) {
    if (!texto) return '';
    return texto.toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\.mp4/gi, '')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Obtiene la lista base + ejercicios personalizados/Excel desde Firestore sin duplicar IDs
  function obtenerListaCompleta() {
    var propios = [];
    try {
      if (Array.isArray(global.CGM_CUSTOM_EXERCISES)) {
        propios = global.CGM_CUSTOM_EXERCISES;
      } else if (global.CGM_CLIENT_STORAGE && typeof global.CGM_CLIENT_STORAGE.obtenerDatos === 'function') {
        var datosCliente = global.CGM_CLIENT_STORAGE.obtenerDatos();
        if (datosCliente && Array.isArray(datosCliente.ejerciciosNube)) {
          propios = datosCliente.ejerciciosNube;
        }
      } else if (global.ENTRENO_STORAGE && typeof global.ENTRENO_STORAGE.obtenerEjerciciosPropios === 'function') {
        propios = global.ENTRENO_STORAGE.obtenerEjerciciosPropios();
      }
    } catch (e) {}

    if (!propios || propios.length === 0) return EJERCICIOS_BASE;

    var resultado = [];
    var vistos = {};
    for (var i = 0; i < propios.length; i++) {
      var p = propios[i];
      if (!p || !p.id || vistos[p.id]) continue;
      vistos[p.id] = true;
      resultado.push(p);
    }
    for (var j = 0; j < EJERCICIOS_BASE.length; j++) {
      var b = EJERCICIOS_BASE[j];
      if (!b || !b.id || vistos[b.id]) continue;
      vistos[b.id] = true;
      resultado.push(b);
    }
    return resultado;
  }

  function buscarEjercicio(nombreOId) {
    if (!nombreOId) return null;
    var lista = obtenerListaCompleta();

    // 1. Búsqueda por ID exacto
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === nombreOId) return lista[i];
    }

    // 2. Normalización y sinónimos
    var norm = normalizar(nombreOId);
    if (SINONIMOS[norm]) {
      norm = normalizar(SINONIMOS[norm]);
    }
    for (var j = 0; j < lista.length; j++) {
      var ex = lista[j];
      if (normalizar(ex.id) === norm || normalizar(ex.nombre) === norm) {
        return ex;
      }
    }

    // 3. Subcadena
    for (var m = 0; m < lista.length; m++) {
      var cand = lista[m];
      var normCand = normalizar(cand.nombre);
      if (normCand && (norm.indexOf(normCand) !== -1 || normCand.indexOf(norm) !== -1)) {
        return cand;
      }
    }
    return null;
  }

  function obtenerGruposMusculares() {
    var lista = obtenerListaCompleta();
    var mapa = {};
    for (var i = 0; i < lista.length; i++) {
      var g = (lista[i].grupo || 'Otro').split(' ')[0];
      mapa[g] = true;
    }
    return Object.keys(mapa).sort();
  }

  // Plantillas modulares opcionales (incluyendo el Plan Oficial de Carlos Graña CGM)
  var PLANTILLAS_BASE = [
    {
      id: 'tpl_cgm_oficial_4d',
      nombre: 'Plan Oficial CGM · Frecuencia 1,5 (Carlos Graña)',
      nivel: 'Carlos Graña · 4 Días Rotativos',
      descripcion: 'Sistema oficial de 4 días de Carlos Graña (Espalda, Pecho/Hombro, Pierna y Brazos) con Top Set + Descarga −20 % y Descendentes.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Espalda y Deltoides Posterior',
          ejercicios: [
            { id: 'd1_e1', dbId: 'pullover', nombre: 'Pull over en polea', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Movimiento controlado, estiramiento completo arriba sin doblar muñecas.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e2', dbId: 'dominadas', nombre: 'Dominadas', descansoSegs: 120, indicaciones: '1 serie con peso añadido (lastre) a 8 repeticiones + 1 serie sin peso al fallo muscular.', series: [{ tipo: 'lastre', insignia: 'CON LASTRE', repeticionesObjetivo: 8 }, { tipo: 'fallo', insignia: 'AL FALLO', repeticionesObjetivo: 'Al fallo' }] },
            { id: 'd1_e3', dbId: 'remo_con_barra', nombre: 'Remo con barra', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %) + 3.ª serie con el peso de la descarga y descendente.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 8 }] },
            { id: 'd1_e4', dbId: 'jalon_agarre_cerrado', nombre: 'Jalón agarre cerrado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. En la última serie, baja de peso al terminar y continúa (descendente).', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e5', dbId: 'remo_con_barra', nombre: 'Remo Dorian', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Agarre con palmas hacia arriba (supino), torso a 45 grados, tirando hacia la cadera.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e6', dbId: 'pajaros_en_maquina', nombre: 'Posterior en máquina', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. Pájaros en máquina. Codos alineados con los hombros.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd1_e7', dbId: 'facepull', nombre: 'Remo al mentón en polea', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. Agarre medio en polea baja, subiendo hacia el pecho/mentón.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Pecho y Hombro',
          ejercicios: [
            { id: 'd2_e1', dbId: 'press_inclinado_en_maquina', nombre: 'Press inclinado', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Banco inclinado a 30-45 grados. Saca pecho y junta escápulas.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }] },
            { id: 'd2_e2', dbId: 'aperturas_con_mancuerna', nombre: 'Aperturas', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Con mancuernas o en polea. Siente el estiramiento en el pecho al bajar.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e3', dbId: 'press_declinado', nombre: 'Press declinado', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Gran trabajo para la zona baja y media del pectoral.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }] },
            { id: 'd2_e4', dbId: 'cruces_en_polea_desde_abajo', nombre: 'Cruce de poleas', descansoSegs: 90, indicaciones: '2 series de 12 repeticiones. Aguanta 1 segundo apretando fuerte en el centro.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e5', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 75, indicaciones: '4 series de 12 repeticiones. En la 4.ª serie, baja de peso inmediatamente al terminar y sigue sacando repeticiones.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e6', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar', descansoSegs: 120, indicaciones: '2 series de 8 repeticiones. Con barra o mancuernas. Abdomen y glúteos firmes.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'd2_e7', dbId: 'elevaciones_frontales', nombre: 'Elevaciones frontales', descansoSegs: 75, indicaciones: '2 series de 12 repeticiones. Con mancuernas o polea. Subida controlada hasta la altura de los ojos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Pierna Completa',
          ejercicios: [
            { id: 'd3_e1', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Mantén la cadera bien pegada al banco.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e2', dbId: 'extension_de_cuadriceps', nombre: 'Extensiones de cuádriceps', descansoSegs: 90, indicaciones: '3 series de 15 repeticiones. Haz una pausa de 1 segundo arriba para apretar el músculo.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd3_e3', dbId: 'sentadilla_hack', nombre: 'Sentadilla pendular', descansoSegs: 120, indicaciones: '3 series de 12 repeticiones. Si en tu gimnasio no hay péndulo, usa sentadilla Hack o Multipower.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e4', dbId: 'prensa', nombre: 'Prensa', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Baja profundo sin redondear la zona lumbar.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 8 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 10 }] },
            { id: 'd3_e5', dbId: 'aductor_en_maquina', nombre: 'Aductor', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. En máquina de aductores, movimiento controlado.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd3_e6', dbId: 'femoral_sentado', nombre: 'Femoral sentado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Controla bien la subida y la bajada sin balanceos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D4', numero: 4, titulo: 'DÍA 4', nombre: 'Brazos (Bíceps y Tríceps)',
          ejercicios: [
            { id: 'd4_e1', dbId: 'curl_biceps_mancuernas', nombre: 'Curl de bíceps con mancuernas', descansoSegs: 75, indicaciones: '3 series de 12 repeticiones. Gira la muñeca hacia afuera en la parte más alta.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e2', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 75, indicaciones: '3 series de 12 repeticiones. Separa los extremos de la cuerda al final de la extensión.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e3', dbId: 'curl_arana', nombre: 'Curl de bíceps en banco Scott', descansoSegs: 75, indicaciones: '3 series de 10 repeticiones. Brazos bien apoyados en la almohadilla.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e4', dbId: 'press_trasnuca_con_mancuerna_a_una_mano', nombre: 'Tríceps tras nuca unilateral', descansoSegs: 75, indicaciones: '3 series de 10 repeticiones con cada brazo. En polea o con mancuerna por detrás de la cabeza.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e5', dbId: 'curl_martillo_mancuernas', nombre: 'Curl martillo', descansoSegs: 75, indicaciones: '2 series de 10 repeticiones. Con las palmas mirándose entre sí para dar grosor al brazo.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e6', dbId: 'fondos', nombre: 'Fondos', descansoSegs: 90, indicaciones: '2 series de 10 repeticiones. En barras paralelas o entre dos bancos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_torso_pierna_4d',
      nombre: 'Torso / Pierna (4 Días)',
      nivel: 'Intermedio · Hipertrofia / Fuerza',
      descripcion: 'División equilibrada en 4 sesiones semanales: Torso A, Pierna A, Torso B y Pierna B.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Torso A (Énfasis Empuje)',
          ejercicios: [
            { id: 'd1_e1', dbId: 'press_inclinado_en_maquina', nombre: 'Press inclinado en máquina', descansoSegs: 150, indicaciones: 'Top set pesado + descarga -20%', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd1_e2', dbId: 'jalon_agarre_abierto', nombre: 'Jalón agarre abierto', descansoSegs: 120, indicaciones: 'Controlando la fase excéntrica', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd1_e3', dbId: 'aperturas_con_mancuerna', nombre: 'Aperturas con mancuerna', descansoSegs: 90, indicaciones: 'Estiramiento profundo abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e4', dbId: 'remo_gironda', nombre: 'Remo Gironda', descansoSegs: 90, indicaciones: 'Pausa 1 segundo al contraer espalda', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e5', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 75, indicaciones: 'Última serie descendente', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Pierna A (Cuádriceps y Glúteo)',
          ejercicios: [
            { id: 'd2_e1', dbId: 'sentadilla_hack', nombre: 'Sentadilla hack', descansoSegs: 150, indicaciones: 'Profundidad controlada sin rebotes', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd2_e2', dbId: 'peso_muerto_rumano_con_barra', nombre: 'Peso muerto rumano con barra', descansoSegs: 120, indicaciones: 'Bisagra de cadera, tensión en isquios', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd2_e3', dbId: 'prensa', nombre: 'Prensa', descansoSegs: 120, indicaciones: 'Pies medios en la plataforma', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e4', dbId: 'extension_de_cuadriceps', nombre: 'Extensión de cuádriceps', descansoSegs: 75, indicaciones: 'Apretando arriba en cada repetición', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd2_e5', dbId: 'gemelos_en_prensa', nombre: 'Gemelos en prensa', descansoSegs: 60, indicaciones: 'Pausa de 2s abajo en máximo estiramiento', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Torso B (Énfasis Tracción y Brazos)',
          ejercicios: [
            { id: 'd3_e1', dbId: 'dominadas', nombre: 'Dominadas', descansoSegs: 120, indicaciones: 'Rango completo desde abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'fallo', insignia: 'FALLO', repeticionesObjetivo: 'Al fallo' }] },
            { id: 'd3_e2', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar con mancuerna', descansoSegs: 120, indicaciones: 'Espalda bien apoyada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd3_e3', dbId: 'remo_con_barra', nombre: 'Remo con barra', descansoSegs: 120, indicaciones: 'Torso estable a 45 grados', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd3_e4', dbId: 'curl_biceps_mancuernas', nombre: 'Curl bíceps mancuernas', descansoSegs: 75, indicaciones: 'Sin balanceo de tronco', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e5', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 75, indicaciones: 'Abriendo la cuerda abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D4', numero: 4, titulo: 'DÍA 4', nombre: 'Pierna B (Isquios y Glúteo)',
          ejercicios: [
            { id: 'd4_e1', dbId: 'hip_thrust', nombre: 'Hip thrust', descansoSegs: 120, indicaciones: 'Bloqueo glúteo arriba 1 segundo', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e2', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: 'Cadera pegada al banco', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e3', dbId: 'sentadilla_bulgara_en_maquina_smith', nombre: 'Sentadilla búlgara en máquina Smith', descansoSegs: 120, indicaciones: 'Enfocada en glúteo y cuádriceps', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e4', dbId: 'aductor_en_maquina', nombre: 'Aductor en máquina', descansoSegs: 75, indicaciones: 'Controlado', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd4_e5', dbId: 'crunch_abdominal', nombre: 'Crunch abdominal', descansoSegs: 60, indicaciones: 'Flexión de columna controlada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_ppl_3d',
      nombre: 'Empuje · Tirón · Pierna (PPL 3 Días)',
      nivel: 'Todos los niveles',
      descripcion: 'Clásica división Push / Pull / Legs ideal para entrenar 3 o 6 días por semana.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Empuje (Pecho, Hombro, Tríceps)',
          ejercicios: [
            { id: 'ppl1_e1', dbId: 'press_banca', nombre: 'Press banca', descansoSegs: 150, indicaciones: 'Retracción escapular firme', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'ppl1_e2', dbId: 'press_inclinado_con_mancuerna', nombre: 'Press inclinado con mancuerna', descansoSegs: 120, indicaciones: 'Banco a 30 grados', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'ppl1_e3', dbId: 'elevaciones_laterales_polea', nombre: 'Elevaciones laterales polea', descansoSegs: 75, indicaciones: 'Tensión constante', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl1_e4', dbId: 'press_frances', nombre: 'Press francés', descansoSegs: 90, indicaciones: 'Codos fijos', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Tirón (Espalda, Posterior, Bíceps)',
          ejercicios: [
            { id: 'ppl2_e1', dbId: 'jalon_agarre_neutro', nombre: 'Jalón agarre neutro', descansoSegs: 120, indicaciones: 'Tirando con codos hacia abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'ppl2_e2', dbId: 'remo_con_mancuerna', nombre: 'Remo con mancuerna', descansoSegs: 90, indicaciones: 'Unilateral, estira bien abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'ppl2_e3', dbId: 'facepull', nombre: 'Facepull', descansoSegs: 75, indicaciones: 'Rotación externa al final', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl2_e4', dbId: 'curl_biceps_barra_z', nombre: 'Curl bíceps barra Z', descansoSegs: 90, indicaciones: 'Subida explosiva y bajada en 2s', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Pierna Completa',
          ejercicios: [
            { id: 'ppl3_e1', dbId: 'sentadilla_multipower', nombre: 'Sentadilla multipower', descansoSegs: 150, indicaciones: 'Control total en bajada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'ppl3_e2', dbId: 'femoral_sentado', nombre: 'Femoral sentado', descansoSegs: 90, indicaciones: 'Rango completo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'ppl3_e3', dbId: 'extension_de_cuadriceps', nombre: 'Extensión de cuádriceps', descansoSegs: 90, indicaciones: 'Controlado', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl3_e4', dbId: 'gemelos_en_maquina', nombre: 'Gemelos en máquina', descansoSegs: 60, indicaciones: 'Máxima flexión y extensión', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_fullbody_3d',
      nombre: 'Full Body (Cuerpo Completo 3 Días)',
      nivel: 'Principiante / Frecuencia 3',
      descripcion: 'Entrena todo el cuerpo en cada sesión con alta eficiencia semanal.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Full Body A',
          ejercicios: [
            { id: 'fb1_e1', dbId: 'prensa', nombre: 'Prensa', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb1_e2', dbId: 'press_plano_en_maquina', nombre: 'Press plano en máquina', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb1_e3', dbId: 'jalon_agarre_abierto', nombre: 'Jalón agarre abierto', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb1_e4', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'fb1_e5', dbId: 'plancha_abdominal', nombre: 'Plancha abdominal', descansoSegs: 60, indicaciones: 'Aguantar 45-60 segundos', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 45 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 45 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Full Body B',
          ejercicios: [
            { id: 'fb2_e1', dbId: 'peso_muerto_rumano_con_barra', nombre: 'Peso muerto rumano con barra', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb2_e2', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar con mancuerna', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb2_e3', dbId: 'remo_gironda', nombre: 'Remo Gironda', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb2_e4', dbId: 'curl_biceps_mancuernas', nombre: 'Curl bíceps mancuernas', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb2_e5', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Full Body C',
          ejercicios: [
            { id: 'fb3_e1', dbId: 'sentadilla_hack', nombre: 'Sentadilla hack', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb3_e2', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e3', dbId: 'cruces_en_polea_desde_arriba', nombre: 'Cruces en polea desde arriba', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e4', dbId: 'pullover', nombre: 'Pullover', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e5', dbId: 'gemelos_en_prensa', nombre: 'Gemelos en prensa', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    }
  ];

  global.ENTRENO_DB = {
    listaBase: EJERCICIOS_BASE,
    sinonimos: SINONIMOS,
    obtenerLista: obtenerListaCompleta,
    buscar: buscarEjercicio,
    normalizar: normalizar,
    grupos: obtenerGruposMusculares,
    plantillas: PLANTILLAS_BASE
  };

  // Alias de compatibilidad para el parser PDF
  global.CGM_BASE_DATOS_EJERCICIOS = {
    get lista() { return obtenerListaCompleta(); },
    buscar: buscarEjercicio,
    normalizar: normalizar
  };

})(typeof window !== 'undefined' ? window : this);
