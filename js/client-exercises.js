// =============================================================================
// CGM PERFORMANCE · CATÁLOGO SEGURO DEL CLIENTE (SOLO DATOS AUTENTICADOS)
// No contiene enlaces de vídeos ni plantillas maestras en el código público.
// Todos los ejercicios y vídeos llegan exclusivamente desde Cloud Firestore tras
// iniciar sesión como cliente activo.
// =============================================================================

(function(global) {
  'use strict';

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
      }
    } catch (e) {}

    var resultado = [];
    var vistos = {};
    for (var i = 0; i < propios.length; i++) {
      var p = propios[i];
      if (!p || !p.id || vistos[p.id]) continue;
      vistos[p.id] = true;
      resultado.push(p);
    }
    return resultado;
  }

  function buscarEjercicio(nombreOId) {
    if (!nombreOId) return null;
    var lista = obtenerListaCompleta();

    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === nombreOId) return lista[i];
    }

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

  global.ENTRENO_DB = {
    listaBase: [],
    sinonimos: SINONIMOS,
    obtenerLista: obtenerListaCompleta,
    buscar: buscarEjercicio,
    normalizar: normalizar,
    grupos: obtenerGruposMusculares,
    plantillas: []
  };

})(typeof window !== 'undefined' ? window : this);
