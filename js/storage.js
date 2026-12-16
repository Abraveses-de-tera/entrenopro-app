// =============================================================================
// ENTRENOPRO · MOTOR DE ALMACENAMIENTO MULTI-USUARIO (v1.0)
// Inspirado en openGym / Hevy / wger: aislamiento total por perfil de atleta
// Cada usuario tiene sus propias rutinas, historial, PRs, medidas y ajustes
// =============================================================================

(function(global) {
  'use strict';

  var CLAVE_INDICE_PERFILES = 'entrenopro_perfiles_v1';
  var CLAVE_PERFIL_ACTIVO = 'entrenopro_perfil_activo_v1';
  var PREFIJO_DATOS = 'entrenopro_datos_';
  var CLAVE_ADMIN_HASH = 'cgm_perf_admin_hash_v1';
  var CLAVE_ADMIN_SESION = 'cgm_perf_admin_sesion';
  var CLAVE_SINONIMOS_PDF = 'cgm_perf_sinonimos_pdf_v1';
  var CLAVE_WA_ENTRENADOR = 'cgm_perf_wa_entrenador_v1';
  var CLAVE_ENTRENO_BORRADOR = 'cgm_perf_entreno_en_curso_v1';

  // Hash SHA-256 predeterminado para acceso de Administración (sin clave en texto plano)
  var HASH_ADMIN_PREDETERMINADO = '83bfdadda0d6802f112ee6cdd0b51500dc6f7ca31da7904041dc031141fd9869';

  function normalizarClaveSinonimo(txt) {
    return String(txt || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function obtenerSinonimosPdf() {
    return leerJSON(CLAVE_SINONIMOS_PDF, {});
  }

  function guardarSinonimoPdf(nombrePdf, dbId) {
    var clave = normalizarClaveSinonimo(nombrePdf);
    if (!clave || !dbId) return false;
    var mapa = obtenerSinonimosPdf();
    mapa[clave] = dbId;
    return guardarJSON(CLAVE_SINONIMOS_PDF, mapa);
  }

  function obtenerWhatsappEntrenador() {
    try {
      return String(localStorage.getItem(CLAVE_WA_ENTRENADOR) || '').replace(/[^0-9]/g, '');
    } catch (e) {
      return '';
    }
  }

  function guardarWhatsappEntrenador(tel) {
    try {
      var limpio = String(tel || '').replace(/[^0-9]/g, '');
      if (limpio) localStorage.setItem(CLAVE_WA_ENTRENADOR, limpio);
      else localStorage.removeItem(CLAVE_WA_ENTRENADOR);
      return limpio;
    } catch (e) {
      return '';
    }
  }

  function obtenerEntrenoEnCurso() {
    var perfil = obtenerPerfilActivo();
    var borrador = leerJSON(CLAVE_ENTRENO_BORRADOR, null);
    if (!borrador || borrador.perfilId !== perfil.id || !borrador.entreno) return null;
    return borrador.entreno;
  }

  function guardarEntrenoEnCurso(entreno) {
    if (!entreno) return false;
    var perfil = obtenerPerfilActivo();
    return guardarJSON(CLAVE_ENTRENO_BORRADOR, {
      perfilId: perfil.id,
      fechaGuardado: Date.now(),
      entreno: entreno
    });
  }

  function limpiarEntrenoEnCurso() {
    try { localStorage.removeItem(CLAVE_ENTRENO_BORRADOR); } catch (e) {}
  }

  async function calcularHashSHA256(cadena) {
    if (!global.crypto || !global.crypto.subtle) {
      var h = 0;
      for (var i = 0; i < cadena.length; i++) {
        h = ((h << 5) - h) + cadena.charCodeAt(i);
        h |= 0;
      }
      return 'hash_' + Math.abs(h);
    }
    var buf = new TextEncoder().encode(cadena);
    var hashBuf = await global.crypto.subtle.digest('SHA-256', buf);
    var arr = Array.from(new Uint8Array(hashBuf));
    return arr.map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function esAdmin() {
    try {
      return sessionStorage.getItem(CLAVE_ADMIN_SESION) === 'ok';
    } catch (e) {
      return false;
    }
  }

  async function autenticarAdmin(clave) {
    if (!clave) return false;
    var hashIngresado = await calcularHashSHA256(String(clave).trim());
    var hashGuardado = localStorage.getItem(CLAVE_ADMIN_HASH) || HASH_ADMIN_PREDETERMINADO;
    if (hashIngresado === hashGuardado) {
      try { sessionStorage.setItem(CLAVE_ADMIN_SESION, 'ok'); } catch (e) {}
      return true;
    }
    return false;
  }

  function cerrarSesionAdmin() {
    try { sessionStorage.removeItem(CLAVE_ADMIN_SESION); } catch (e) {}
  }

  async function cambiarPasswordAdmin(nuevaClave) {
    if (!nuevaClave || String(nuevaClave).trim().length < 4) {
      throw new Error('La nueva contraseña debe tener al menos 4 caracteres.');
    }
    var nuevoHash = await calcularHashSHA256(String(nuevaClave).trim());
    localStorage.setItem(CLAVE_ADMIN_HASH, nuevoHash);
    return true;
  }

  var AJUSTES_POR_DEFECTO = {
    tecladoTactilGym: true,
    sonidoActivado: true,
    vibracionActivada: true,
    descansoDefectoSegs: 90,
    pesoBarraDefectoKg: 20
  };

  function leerJSON(clave, defecto) {
    try {
      var raw = localStorage.getItem(clave);
      if (!raw) return defecto;
      return JSON.parse(raw);
    } catch (e) {
      return defecto;
    }
  }

  function guardarJSON(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (e) {
      console.error('Error guardando en localStorage:', e);
      return false;
    }
  }

  function generarId(prefijo) {
    return (prefijo || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function crearEstructuraDatosVacia(pesoInicial) {
    var historialPeso = [];
    if (pesoInicial && !isNaN(parseFloat(pesoInicial))) {
      historialPeso.push({
        fecha: new Date().toISOString(),
        pesoKg: parseFloat(pesoInicial),
        nota: 'Peso inicial'
      });
    }
    return {
      rutinas: [],
      rutinaActivaId: null,
      rotacionPorRutina: {},
      historial: [],
      records: {},
      notasEjercicios: {},
      pesoCorporal: historialPeso,
      ejerciciosPropios: [],
      ajustes: Object.assign({}, AJUSTES_POR_DEFECTO)
    };
  }

  // Inicializar si no existen perfiles todavía
  function asegurarInicializacion() {
    var perfiles = leerJSON(CLAVE_INDICE_PERFILES, []);
    if (!Array.isArray(perfiles) || perfiles.length === 0) {
      var perfilInicial = {
        id: 'usr_principal',
        nombre: 'Mi Perfil',
        avatar: 'M',
        color: '#dfb85b',
        objetivo: 'Entrenamiento general',
        fechaCreacion: new Date().toISOString()
      };
      perfiles = [perfilInicial];
      guardarJSON(CLAVE_INDICE_PERFILES, perfiles);
      localStorage.setItem(CLAVE_PERFIL_ACTIVO, perfilInicial.id);
      if (!localStorage.getItem(PREFIJO_DATOS + perfilInicial.id)) {
        guardarJSON(PREFIJO_DATOS + perfilInicial.id, crearEstructuraDatosVacia());
      }
    }
    var activoId = localStorage.getItem(CLAVE_PERFIL_ACTIVO);
    var existe = perfiles.some(function(p) { return p.id === activoId; });
    if (!existe) {
      localStorage.setItem(CLAVE_PERFIL_ACTIVO, perfiles[0].id);
    }
  }

  function obtenerPerfiles() {
    asegurarInicializacion();
    return leerJSON(CLAVE_INDICE_PERFILES, []);
  }

  function obtenerPerfilActivo() {
    var perfiles = obtenerPerfiles();
    var activoId = localStorage.getItem(CLAVE_PERFIL_ACTIVO);
    for (var i = 0; i < perfiles.length; i++) {
      if (perfiles[i].id === activoId) return perfiles[i];
    }
    return perfiles[0];
  }

  function cambiarPerfilActivo(perfilId) {
    var perfiles = obtenerPerfiles();
    var encontrado = perfiles.some(function(p) { return p.id === perfilId; });
    if (!encontrado) return false;
    localStorage.setItem(CLAVE_PERFIL_ACTIVO, perfilId);
    return true;
  }

  function crearPerfil(opciones) {
    var perfiles = obtenerPerfiles();
    var nombre = (opciones && opciones.nombre ? opciones.nombre.trim() : '') || ('Atleta ' + (perfiles.length + 1));
    var nuevo = {
      id: generarId('usr'),
      nombre: nombre,
      avatar: (opciones && opciones.avatar) || nombre.charAt(0).toUpperCase() || 'A',
      color: (opciones && opciones.color) || '#dfb85b',
      objetivo: (opciones && opciones.objetivo) || 'Entrenamiento general',
      fechaCreacion: new Date().toISOString()
    };
    perfiles.push(nuevo);
    guardarJSON(CLAVE_INDICE_PERFILES, perfiles);
    guardarJSON(PREFIJO_DATOS + nuevo.id, crearEstructuraDatosVacia(opciones ? opciones.pesoInicialKg : null));
    localStorage.setItem(CLAVE_PERFIL_ACTIVO, nuevo.id);
    return nuevo;
  }

  function actualizarPerfil(perfilId, cambios) {
    var perfiles = obtenerPerfiles();
    for (var i = 0; i < perfiles.length; i++) {
      if (perfiles[i].id === perfilId) {
        if (cambios.nombre) perfiles[i].nombre = cambios.nombre.trim();
        if (cambios.avatar) perfiles[i].avatar = cambios.avatar;
        if (cambios.color) perfiles[i].color = cambios.color;
        if (cambios.objetivo !== undefined) perfiles[i].objetivo = cambios.objetivo;
        guardarJSON(CLAVE_INDICE_PERFILES, perfiles);
        return perfiles[i];
      }
    }
    return null;
  }

  function eliminarPerfil(perfilId) {
    var perfiles = obtenerPerfiles();
    if (perfiles.length <= 1) {
      throw new Error('Debe existir al menos un perfil activo en la aplicación.');
    }
    var filtrados = perfiles.filter(function(p) { return p.id !== perfilId; });
    guardarJSON(CLAVE_INDICE_PERFILES, filtrados);
    try { localStorage.removeItem(PREFIJO_DATOS + perfilId); } catch (e) {}
    if (localStorage.getItem(CLAVE_PERFIL_ACTIVO) === perfilId) {
      localStorage.setItem(CLAVE_PERFIL_ACTIVO, filtrados[0].id);
    }
    return true;
  }

  function obtenerDatosUsuario(perfilId) {
    var id = perfilId || obtenerPerfilActivo().id;
    var datos = leerJSON(PREFIJO_DATOS + id, null);
    if (!datos) {
      datos = crearEstructuraDatosVacia();
      guardarJSON(PREFIJO_DATOS + id, datos);
    }
    if (!Array.isArray(datos.rutinas)) datos.rutinas = [];
    if (!datos.rotacionPorRutina) datos.rotacionPorRutina = {};
    if (!Array.isArray(datos.historial)) datos.historial = [];
    if (!datos.records) datos.records = {};
    if (!datos.notasEjercicios) datos.notasEjercicios = {};
    if (!Array.isArray(datos.pesoCorporal)) datos.pesoCorporal = [];
    if (!Array.isArray(datos.ejerciciosPropios)) datos.ejerciciosPropios = [];
    datos.ajustes = Object.assign({}, AJUSTES_POR_DEFECTO, datos.ajustes || {});
    return datos;
  }

  function guardarDatosUsuario(datos, perfilId) {
    var id = perfilId || obtenerPerfilActivo().id;
    return guardarJSON(PREFIJO_DATOS + id, datos);
  }

  // ===========================================================================
  // GESTIÓN DE RUTINAS DEL USUARIO ACTIVO
  // ===========================================================================
  function guardarRutina(rutina) {
    var datos = obtenerDatosUsuario();
    var r = JSON.parse(JSON.stringify(rutina));
    if (!r.id) r.id = generarId('rut');
    r.fechaActualizacion = new Date().toISOString();
    if (!r.fechaCreacion) r.fechaCreacion = r.fechaActualizacion;

    // Normalizar días y ejercicios
    r.dias = Array.isArray(r.dias) ? r.dias : [];
    for (var d = 0; d < r.dias.length; d++) {
      var dia = r.dias[d];
      dia.numero = d + 1;
      if (!dia.id) dia.id = 'D' + (d + 1);
      if (!dia.titulo) dia.titulo = 'DÍA ' + (d + 1);
      dia.ejercicios = Array.isArray(dia.ejercicios) ? dia.ejercicios : [];
      for (var e = 0; e < dia.ejercicios.length; e++) {
        var ex = dia.ejercicios[e];
        if (!ex.id) ex.id = (ex.dbId || ('ex_' + d + '_' + e));
        if (!Array.isArray(ex.series) || ex.series.length === 0) {
          ex.series = [
            { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
            { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
            { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }
          ];
        }
      }
    }

    var idx = -1;
    for (var i = 0; i < datos.rutinas.length; i++) {
      if (datos.rutinas[i].id === r.id) { idx = i; break; }
    }
    if (idx >= 0) {
      datos.rutinas[idx] = r;
    } else {
      datos.rutinas.unshift(r);
    }

    if (!datos.rutinaActivaId) {
      datos.rutinaActivaId = r.id;
    }
    if (!guardarDatosUsuario(datos)) {
      throw new Error('Tu navegador bloqueó el guardado local o no hay espacio disponible.');
    }
    return r;
  }

  function obtenerRutinaPorId(rutinaId) {
    var datos = obtenerDatosUsuario();
    for (var i = 0; i < datos.rutinas.length; i++) {
      if (datos.rutinas[i].id === rutinaId) return datos.rutinas[i];
    }
    return null;
  }

  function eliminarRutina(rutinaId) {
    var datos = obtenerDatosUsuario();
    datos.rutinas = datos.rutinas.filter(function(r) { return r.id !== rutinaId; });
    if (datos.rutinaActivaId === rutinaId) {
      datos.rutinaActivaId = datos.rutinas.length > 0 ? datos.rutinas[0].id : null;
    }
    guardarDatosUsuario(datos);
    return true;
  }

  function duplicarRutina(rutinaId) {
    var orig = obtenerRutinaPorId(rutinaId);
    if (!orig) return null;
    var copia = JSON.parse(JSON.stringify(orig));
    copia.id = generarId('rut');
    copia.titulo = orig.titulo + ' (Copia)';
    copia.fechaCreacion = new Date().toISOString();
    return guardarRutina(copia);
  }

  function establecerRutinaActiva(rutinaId) {
    var datos = obtenerDatosUsuario();
    datos.rutinaActivaId = rutinaId;
    guardarDatosUsuario(datos);
  }

  // ===========================================================================
  // EJERCICIOS PERSONALIZADOS DEL USUARIO
  // ===========================================================================
  function obtenerEjerciciosPropios() {
    var datos = obtenerDatosUsuario();
    return datos.ejerciciosPropios || [];
  }

  function agregarEjercicioPropio(ej) {
    var datos = obtenerDatosUsuario();
    var nuevo = {
      id: generarId('custom_ex'),
      nombre: (ej.nombre || 'Ejercicio personalizado').trim(),
      grupo: ej.grupo || 'Otro',
      estado: ej.youtubeId || ej.driveId ? 'disponible' : 'personalizado',
      youtubeId: extraerYoutubeId(ej.videoUrl || ej.youtubeId || ''),
      driveId: extraerDriveId(ej.videoUrl || ej.driveId || ''),
      driveUrl: ej.videoUrl && ej.videoUrl.indexOf('drive.google') !== -1 ? ej.videoUrl : '',
      esPropio: true
    };
    datos.ejerciciosPropios.unshift(nuevo);
    guardarDatosUsuario(datos);
    return nuevo;
  }

  function extraerYoutubeId(url) {
    if (!url) return '';
    var match = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
    return match ? match[1] : (/^[a-zA-Z0-9_-]{11}$/.test(url.trim()) ? url.trim() : '');
  }

  function extraerDriveId(url) {
    if (!url) return '';
    var match = url.match(/(?:\/d\/|[?&]id=)([a-zA-Z0-9_-]{15,})/);
    return match ? match[1] : '';
  }

  // ===========================================================================
  // ENLACE PERSONALIZADO PARA CLIENTE (WHATSAPP) - FORMATO COMPACTO v3
  // ===========================================================================
  function compactarSeriesParaEnlace(series) {
    var lista = Array.isArray(series) ? series : [];
    var out = [];
    for (var i = 0; i < lista.length; i++) {
      var sr = lista[i] || {};
      var tipo = sr.tipo || 'normal';
      var ins = sr.insignia || 'SERIE';
      var reps = sr.repeticionesObjetivo !== undefined && sr.repeticionesObjetivo !== '' ? sr.repeticionesObjetivo : 10;
      var esEstandar = (tipo === 'normal' && ins === 'SERIE');
      var ult = out.length > 0 ? out[out.length - 1] : null;
      if (esEstandar && ult && ult.length === 2 && String(ult[1]) === String(reps)) {
        ult[0] += 1;
      } else if (!esEstandar && ult && ult.length === 4 && ult[1] === tipo && ult[2] === ins && String(ult[3]) === String(reps)) {
        ult[0] += 1;
      } else if (esEstandar) {
        out.push([1, reps]);
      } else {
        out.push([1, tipo, ins, reps]);
      }
    }
    return out;
  }

  function expandirSeriesDesdeEnlace(seriesRaw) {
    var res = [];
    var lista = Array.isArray(seriesRaw) ? seriesRaw : [];
    for (var i = 0; i < lista.length; i++) {
      var item = lista[i];
      if (!Array.isArray(item)) continue;
      if (typeof item[0] === 'number') {
        var cant = Math.min(20, Math.max(1, item[0]));
        var tipo = item.length === 2 ? 'normal' : (item[1] || 'normal');
        var ins = item.length === 2 ? 'SERIE' : (item[2] || 'SERIE');
        var reps = item.length === 2 ? item[1] : item[3];
        for (var k = 0; k < cant; k++) {
          res.push({ tipo: tipo, insignia: ins, repeticionesObjetivo: reps });
        }
      } else {
        res.push({
          tipo: item[0] || 'normal',
          insignia: item[1] || 'SERIE',
          repeticionesObjetivo: item[2] !== undefined ? item[2] : 10
        });
      }
    }
    return res.length > 0 ? res : [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }];
  }

  async function generarEnlaceMagico(rutinaId, nombreCliente, notaBienvenida) {
    var r = obtenerRutinaPorId(rutinaId);
    if (!r) throw new Error('Rutina no encontrada');

    var db = global.ENTRENO_DB;
    var waEntrenador = obtenerWhatsappEntrenador();
    // Empaquetar de forma compacta omitiendo campos por defecto y nombres duplicados de la BD
    var paquete = {
      v: 3,
      c: (nombreCliente || '').trim(),
      m: (notaBienvenida || '').trim(),
      t: r.titulo,
      d: r.descripcion || '',
      dias: (r.dias || []).map(function(dia) {
        return {
          t: dia.titulo,
          n: dia.nombre,
          e: (dia.ejercicios || []).map(function(ex) {
            var idRef = ex.dbId || ex.id;
            var matchBD = (db && ex.dbId) ? db.buscar(ex.dbId) : null;
            var obj = { id: idRef };
            if (!matchBD || matchBD.nombre !== ex.nombre) {
              obj.n = ex.nombre;
            }
            if (ex.indicaciones) obj.i = ex.indicaciones;
            if (ex.descansoSegs && ex.descansoSegs !== 90) obj.des = ex.descansoSegs;
            obj.s = compactarSeriesParaEnlace(ex.series);
            return obj;
          })
        };
      })
    };

    if (waEntrenador) paquete.wa = waEntrenador;

    var jsonStr = JSON.stringify(paquete);
    var b64;
    if (typeof CompressionStream !== 'undefined') {
      var stream = new Blob([jsonStr]).stream().pipeThrough(new CompressionStream('gzip'));
      var buffer = await new Response(stream).arrayBuffer();
      var bytes = new Uint8Array(buffer);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = 'gz_' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } else {
      b64 = 'raw_' + btoa(unescape(encodeURIComponent(jsonStr))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    var base = global.location.href.split('#')[0].split('?')[0];
    return base + '#c=' + b64;
  }

  async function procesarEnlaceMagicoEnHash() {
    var hash = global.location.hash || '';
    var prefix = '';
    if (hash.indexOf('#c=') === 0) prefix = '#c=';
    else if (hash.indexOf('#r=') === 0) prefix = '#r=';
    if (!prefix) return null;

    try {
      // Asegurar modo cliente bloqueado al abrir un enlace enviado por el entrenador
      cerrarSesionAdmin();

      var payload = hash.slice(prefix.length);
      var jsonStr = '';

      if (payload.indexOf('gz_') === 0 && typeof DecompressionStream !== 'undefined') {
        var b64 = payload.slice(3).replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        var bin = atob(b64);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        jsonStr = await new Response(stream).text();
      } else {
        var b64Raw = (payload.indexOf('raw_') === 0 ? payload.slice(4) : payload).replace(/-/g, '+').replace(/_/g, '/');
        while (b64Raw.length % 4) b64Raw += '=';
        jsonStr = decodeURIComponent(escape(atob(b64Raw)));
      }

      var paq = JSON.parse(jsonStr);
      if (!paq || !Array.isArray(paq.dias)) return null;

      var nombreCliente = (paq.c || '').trim();
      if (nombreCliente) {
        var perfiles = obtenerPerfiles();
        var objetivo = null;
        for (var pIdx = 0; pIdx < perfiles.length; pIdx++) {
          if (perfiles[pIdx].nombre.toLowerCase() === nombreCliente.toLowerCase()) {
            objetivo = perfiles[pIdx];
            break;
          }
        }
        if (objetivo) {
          cambiarPerfilActivo(objetivo.id);
        } else if (perfiles.length === 1 && perfiles[0].id === 'usr_principal' && perfiles[0].nombre === 'Mi Perfil') {
          actualizarPerfil(perfiles[0].id, {
            nombre: nombreCliente,
            avatar: nombreCliente.charAt(0).toUpperCase(),
            objetivo: paq.m || 'Plan personalizado CGM Performance'
          });
        } else {
          crearPerfil({
            nombre: nombreCliente,
            avatar: nombreCliente.charAt(0).toUpperCase(),
            objetivo: paq.m || 'Plan personalizado CGM Performance'
          });
        }
      }

      var nuevaRutina = {
        titulo: paq.t || 'Mi Rutina Personalizada',
        descripcion: paq.d || (nombreCliente ? ('Plan de ' + nombreCliente) : 'Asignada por Carlos Graña'),
        dias: paq.dias.map(function(dia, idxD) {
          return {
            id: 'D' + (idxD + 1),
            numero: idxD + 1,
            titulo: dia.t || ('DÍA ' + (idxD + 1)),
            nombre: dia.n || ('Día ' + (idxD + 1)),
            ejercicios: (dia.e || []).map(function(ex, idxE) {
              var matchBD = (global.ENTRENO_DB && ex.id) ? global.ENTRENO_DB.buscar(ex.id) : null;
              return {
                id: ex.id || ('d' + (idxD + 1) + '_e' + (idxE + 1)),
                dbId: ex.id || null,
                nombre: ex.n || (matchBD ? matchBD.nombre : 'Ejercicio'),
                indicaciones: ex.i || '',
                descansoSegs: ex.des || 90,
                series: expandirSeriesDesdeEnlace(ex.s)
              };
            })
          };
        })
      };

      var guardada = guardarRutina(nuevaRutina);
      establecerRutinaActiva(guardada.id);

      if (paq.wa) {
        var datosCli = obtenerDatosUsuario();
        datosCli.whatsappEntrenador = String(paq.wa).replace(/[^0-9]/g, '');
        guardarDatosUsuario(datosCli);
      }

      // Limpiar hash para no reimportar al refrescar
      try {
        history.replaceState(null, '', global.location.href.split('#')[0]);
      } catch (e) {
        global.location.hash = '';
      }

      return {
        rutina: guardada,
        cliente: nombreCliente,
        nota: paq.m || ''
      };
    } catch (err) {
      console.error('Error procesando enlace de cliente:', err);
      return null;
    }
  }

  // ===========================================================================
  // EXPORTACIÓN / IMPORTACIÓN (PERFIL INDIVIDUAL O COPIA GLOBAL)
  // ===========================================================================
  function exportarPerfilActual() {
    var perfil = obtenerPerfilActivo();
    var datos = obtenerDatosUsuario(perfil.id);
    return {
      tipo: 'entrenopro_perfil_v1',
      fechaExportacion: new Date().toISOString(),
      perfil: perfil,
      datos: datos
    };
  }

  function importarPerfilComoNuevoOActualizar(paquete, sobrescribirActual) {
    if (!paquete || !paquete.datos) {
      throw new Error('El archivo no contiene datos de perfil válidos.');
    }
    if (sobrescribirActual) {
      var actual = obtenerPerfilActivo();
      if (paquete.perfil && paquete.perfil.nombre) {
        actualizarPerfil(actual.id, {
          nombre: paquete.perfil.nombre,
          avatar: paquete.perfil.avatar,
          objetivo: paquete.perfil.objetivo
        });
      }
      guardarDatosUsuario(paquete.datos, actual.id);
      return actual;
    } else {
      var nombreNuevo = (paquete.perfil && paquete.perfil.nombre) ? paquete.perfil.nombre : 'Perfil Importado';
      var nuevo = crearPerfil({
        nombre: nombreNuevo,
        avatar: paquete.perfil ? paquete.perfil.avatar : nombreNuevo.charAt(0).toUpperCase(),
        color: paquete.perfil ? paquete.perfil.color : '#dfb85b',
        objetivo: paquete.perfil ? paquete.perfil.objetivo : ''
      });
      guardarDatosUsuario(paquete.datos, nuevo.id);
      return nuevo;
    }
  }

  function exportarTodoElSistema() {
    var perfiles = obtenerPerfiles();
    var mapaDatos = {};
    for (var i = 0; i < perfiles.length; i++) {
      mapaDatos[perfiles[i].id] = obtenerDatosUsuario(perfiles[i].id);
    }
    return {
      tipo: 'entrenopro_backup_global_v1',
      fechaExportacion: new Date().toISOString(),
      perfiles: perfiles,
      perfilActivoId: obtenerPerfilActivo().id,
      datosPorPerfil: mapaDatos
    };
  }

  function importarTodoElSistema(paquete) {
    if (!paquete || !Array.isArray(paquete.perfiles) || !paquete.datosPorPerfil) {
      throw new Error('Copia de seguridad global no válida.');
    }
    guardarJSON(CLAVE_INDICE_PERFILES, paquete.perfiles);
    for (var i = 0; i < paquete.perfiles.length; i++) {
      var id = paquete.perfiles[i].id;
      if (paquete.datosPorPerfil[id]) {
        guardarJSON(PREFIJO_DATOS + id, paquete.datosPorPerfil[id]);
      }
    }
    if (paquete.perfilActivoId) {
      localStorage.setItem(CLAVE_PERFIL_ACTIVO, paquete.perfilActivoId);
    }
    asegurarInicializacion();
    return true;
  }

  global.ENTRENO_STORAGE = {
    esAdmin: esAdmin,
    autenticarAdmin: autenticarAdmin,
    cerrarSesionAdmin: cerrarSesionAdmin,
    cambiarPasswordAdmin: cambiarPasswordAdmin,
    obtenerSinonimosPdf: obtenerSinonimosPdf,
    guardarSinonimoPdf: guardarSinonimoPdf,
    obtenerWhatsappEntrenador: obtenerWhatsappEntrenador,
    guardarWhatsappEntrenador: guardarWhatsappEntrenador,
    obtenerEntrenoEnCurso: obtenerEntrenoEnCurso,
    guardarEntrenoEnCurso: guardarEntrenoEnCurso,
    limpiarEntrenoEnCurso: limpiarEntrenoEnCurso,
    obtenerPerfiles: obtenerPerfiles,
    obtenerPerfilActivo: obtenerPerfilActivo,
    cambiarPerfilActivo: cambiarPerfilActivo,
    crearPerfil: crearPerfil,
    actualizarPerfil: actualizarPerfil,
    eliminarPerfil: eliminarPerfil,
    obtenerDatosUsuario: obtenerDatosUsuario,
    guardarDatosUsuario: guardarDatosUsuario,
    guardarRutina: guardarRutina,
    obtenerRutinaPorId: obtenerRutinaPorId,
    eliminarRutina: eliminarRutina,
    duplicarRutina: duplicarRutina,
    establecerRutinaActiva: establecerRutinaActiva,
    obtenerEjerciciosPropios: obtenerEjerciciosPropios,
    agregarEjercicioPropio: agregarEjercicioPropio,
    generarEnlaceMagico: generarEnlaceMagico,
    procesarEnlaceMagicoEnHash: procesarEnlaceMagicoEnHash,
    exportarPerfilActual: exportarPerfilActual,
    importarPerfilComoNuevoOActualizar: importarPerfilComoNuevoOActualizar,
    exportarTodoElSistema: exportarTodoElSistema,
    importarTodoElSistema: importarTodoElSistema,
    generarId: generarId
  };

})(typeof window !== 'undefined' ? window : this);
