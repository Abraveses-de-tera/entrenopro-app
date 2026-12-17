// =============================================================================
// CGM PERFORMANCE · IMPORTADOR IDEMPOTENTE DE CATÁLOGO DESDE EXCEL / CSV (ADMIN)
// Lee un archivo .xlsx, .xls o .csv en el navegador, normaliza columnas, detecta
// tipo de vídeo y prepara lotes idempotentes sin duplicar ejercicios ni romper rutinas.
// =============================================================================

(function(global) {
  'use strict';

  var PLANTILLA_EJEMPLO_FILAS = [
    {
      nombre_ejercicio: 'Press banca',
      url_video: 'https://cdn.cgmperformance.com/videos/press-banca-demo.mp4',
      grupo_muscular: 'Pecho',
      notas_tecnicas: 'Escápulas retraídas, pies firmes al suelo y bajada controlada al pecho.'
    },
    {
      nombre_ejercicio: 'Jalón agarre abierto',
      url_video: 'https://drive.google.com/file/d/1n-rp7Q6368GP41-AEAmgm-A5EpqXXsE0/view',
      grupo_muscular: 'Espalda',
      notas_tecnicas: 'Lleva la barra hacia la parte alta del pecho sacando esternón.'
    },
    {
      nombre_ejercicio: 'Sentadilla búlgara con mancuernas',
      url_video: 'https://vimeo.com/76979871',
      grupo_muscular: 'Pierna',
      notas_tecnicas: 'Rodilla adelantada alineada con la puntera e inclinación ligera de torso.'
    }
  ];

  function normalizarClave(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function generarIdDeterminista(nombreNorm) {
    var slug = String(nombreNorm || '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!slug) slug = 'ejercicio';
    return ('ex_' + slug).slice(0, 75);
  }

  function buscarHeader(headersMap, candidatos) {
    for (var i = 0; i < candidatos.length; i++) {
      if (headersMap[candidatos[i]] !== undefined) {
        return headersMap[candidatos[i]];
      }
    }
    return null;
  }

  /**
   * Convierte filas crudas (array de objetos de SheetJS) en operaciones normalizadas e idempotentes
   */
  function prepararSincronizacionFilas(filasCrudas, ejerciciosNubeExistentes, baseLocal) {
    var DB = global.ENTRENO_DB;
    var VideoUtils = global.CGM_VIDEO_UTILS;

    var mapaExistentesNubePorId = {};
    var mapaExistentesNubePorNorm = {};
    (ejerciciosNubeExistentes || []).forEach(function(ex) {
      if (!ex || !ex.id) return;
      mapaExistentesNubePorId[ex.id] = ex;
      var k = normalizarClave(ex.nombreNorm || ex.nombre);
      if (k) mapaExistentesNubePorNorm[k] = ex;
    });

    var mapaBasePorNorm = {};
    (baseLocal || (DB ? DB.listaBase : []) || []).forEach(function(ex) {
      if (!ex || !ex.id) return;
      var k = normalizarClave(ex.nombre);
      if (k) mapaBasePorNorm[k] = ex;
    });

    var vistosEnExcel = {};
    var operaciones = [];
    var advertencias = [];

    for (var r = 0; r < (filasCrudas || []).length; r++) {
      var fila = filasCrudas[r] || {};
      var headersMap = {};
      Object.keys(fila).forEach(function(col) {
        headersMap[normalizarClave(col)] = col;
      });

      var colNombre = buscarHeader(headersMap, ['nombre_ejercicio', 'nombre ejercicio', 'nombre', 'ejercicio', 'exercise', 'name']);
      var colVideo = buscarHeader(headersMap, ['url_video', 'url video', 'video_url', 'video url', 'video', 'enlace', 'enlace_video', 'url', 'link']);
      var colGrupo = buscarHeader(headersMap, ['grupo_muscular', 'grupo muscular', 'grupo', 'musculo', 'muscle']);
      var colNotas = buscarHeader(headersMap, ['notas_tecnicas', 'notas tecnicas', 'notas', 'indicaciones', 'observaciones', 'notes']);

      var nombre = colNombre ? String(fila[colNombre] || '').trim() : '';
      if (!nombre) continue;

      var norm = normalizarClave(nombre);
      if (!norm) continue;

      if (vistosEnExcel[norm]) {
        advertencias.push('Fila duplicada en el Excel ignorada: "' + nombre + '"');
        continue;
      }
      vistosEnExcel[norm] = true;

      var urlRaw = colVideo ? String(fila[colVideo] || '').trim() : '';
      if (/^(sin\s*v[ií]deo(?:\s+propio)?|no\s*disponible|ninguno|-)$/i.test(urlRaw)) {
        urlRaw = '';
      }
      var grupo = (colGrupo && String(fila[colGrupo] || '').trim()) || 'General';
      var notas = colNotas ? String(fila[colNotas] || '').trim() : '';

      var vidInfo = VideoUtils ? VideoUtils.detectarVideoDesdeUrl(urlRaw) : {
        tieneVideo: !!urlRaw,
        video_url: urlRaw,
        video_type: urlRaw ? 'external' : 'none',
        driveUrl: '',
        driveId: '',
        vimeoId: ''
      };

      if (urlRaw && !vidInfo.video_url) {
        advertencias.push('URL no válida en "' + nombre + '" (debe empezar por http:// o https://): ' + urlRaw);
      }

      // ID determinista para idempotencia:
      // 1) Si ya existe en Firestore exercises por nombre normalizado -> reutilizar su ID
      // 2) Si existe en ejercicios-db.js -> reutilizar su ID oficial (actualiza rutinas ya asignadas sin romperlas)
      // 3) Nuevo -> ex_<slug_normalizado>
      var existenteNube = mapaExistentesNubePorNorm[norm] || null;
      var matchBase = mapaBasePorNorm[norm] || (DB && DB.buscar(nombre)) || null;
      if (matchBase && normalizarClave(matchBase.nombre) !== norm) {
        // Solo usar matchBase automáticamente si el nombre normalizado coincide exacto (o es sinónimo exacto en DB)
        var normSin = (DB && DB.sinonimos && DB.sinonimos[norm]) ? normalizarClave(DB.sinonimos[norm]) : '';
        if (!normSin || normalizarClave(matchBase.nombre) !== normSin) {
          matchBase = null;
        }
      }

      var idFinal = existenteNube
        ? existenteNube.id
        : (matchBase ? matchBase.id : generarIdDeterminista(norm));

      if (!existenteNube && mapaExistentesNubePorId[idFinal]) {
        existenteNube = mapaExistentesNubePorId[idFinal];
      }

      if (grupo === 'General' && matchBase && matchBase.grupo) {
        grupo = matchBase.grupo;
      } else if (grupo === 'General' && existenteNube && existenteNube.grupo) {
        grupo = existenteNube.grupo;
      }

      var accion = existenteNube ? 'actualizar' : 'crear';

      operaciones.push({
        accion: accion,
        id: idFinal,
        nombre: nombre.slice(0, 120),
        nombreNorm: norm.slice(0, 120),
        grupo: grupo.slice(0, 80),
        video_url: vidInfo.video_url || '',
        video_type: vidInfo.video_type || 'none',
        driveUrl: vidInfo.driveUrl || '',
        driveId: vidInfo.driveId || '',
        vimeoId: vidInfo.vimeoId || '',
        notas: notas.slice(0, 400),
        activo: true,
        createdAt: existenteNube ? existenteNube.createdAt : null,
        tieneVideo: !!vidInfo.tieneVideo
      });
    }

    return {
      operaciones: operaciones,
      advertencias: advertencias,
      total: operaciones.length,
      nuevos: operaciones.filter(function(op) { return op.accion === 'crear'; }).length,
      actualizados: operaciones.filter(function(op) { return op.accion === 'actualizar'; }).length,
      conVideo: operaciones.filter(function(op) { return op.tieneVideo; }).length,
      sinVideo: operaciones.filter(function(op) { return !op.tieneVideo; }).length
    };
  }

  /**
   * Lee un File (.xlsx, .xls o .csv) usando SheetJS local y extrae enlaces/hipervínculos reales de celdas
   */
  async function leerArchivoExcel(archivo) {
    if (!archivo) throw new Error('Selecciona un archivo Excel (.xlsx, .xls) o CSV.');
    if (!global.XLSX) throw new Error('La librería de lectura Excel (XLSX) no se ha cargado.');

    var buffer = await archivo.arrayBuffer();
    var wb = global.XLSX.read(buffer, { type: 'array', cellLinks: true });
    if (!wb.SheetNames || wb.SheetNames.length === 0) {
      throw new Error('El archivo Excel no contiene ninguna hoja.');
    }
    var nombreHoja = wb.SheetNames[0];
    var primeraHoja = wb.Sheets[nombreHoja];
    var filas = global.XLSX.utils.sheet_to_json(primeraHoja, { defval: '' });
    if (!Array.isArray(filas) || filas.length === 0) {
      throw new Error('La primera hoja del Excel está vacía.');
    }

    // Extraer hipervínculos reales de celdas (p. ej. "Ver vídeo" con link en Google Sheets)
    try {
      if (primeraHoja['!ref'] && global.XLSX.utils.decode_range) {
        var rango = global.XLSX.utils.decode_range(primeraHoja['!ref']);
        var cabeceras = [];
        for (var C = rango.s.c; C <= rango.e.c; C++) {
          var celCab = primeraHoja[global.XLSX.utils.encode_cell({ r: rango.s.r, c: C })];
          cabeceras[C] = celCab ? String(celCab.v || '').trim() : '';
        }
        for (var R = rango.s.r + 1; R <= rango.e.r; R++) {
          var filaObj = filas[R - (rango.s.r + 1)];
          if (!filaObj) continue;
          for (var cIdx = rango.s.c; cIdx <= rango.e.c; cIdx++) {
            var colNom = cabeceras[cIdx];
            if (!colNom) continue;
            var celda = primeraHoja[global.XLSX.utils.encode_cell({ r: R, c: cIdx })];
            if (!celda) continue;
            var linkReal = '';
            if (celda.l && celda.l.Target && /^https?:\/\//i.test(String(celda.l.Target))) {
              linkReal = String(celda.l.Target).trim();
            } else if (celda.f && /HYPERLINK\s*\(\s*"([^"]+)"/i.test(String(celda.f))) {
              linkReal = String(celda.f).match(/HYPERLINK\s*\(\s*"([^"]+)"/i)[1].trim();
            }
            if (linkReal) {
              filaObj[colNom] = linkReal;
            }
          }
        }
      }
    } catch (e) {}

    return {
      hoja: nombreHoja,
      filas: filas
    };
  }

  /**
   * Genera y descarga una plantilla .xlsx lista para rellenar con las columnas exactas
   */
  function descargarPlantillaExcel() {
    if (!global.XLSX) throw new Error('La librería XLSX no se ha cargado.');
    var ws = global.XLSX.utils.json_to_sheet(PLANTILLA_EJEMPLO_FILAS, {
      header: ['nombre_ejercicio', 'url_video', 'grupo_muscular', 'notas_tecnicas']
    });
    ws['!cols'] = [{ wch: 36 }, { wch: 52 }, { wch: 18 }, { wch: 48 }];
    var wb = global.XLSX.utils.book_new();
    global.XLSX.utils.book_append_sheet(wb, ws, 'Ejercicios');
    global.XLSX.writeFile(wb, 'plantilla-videos-cgm-performance.xlsx');
  }

  global.CGM_EXCEL_IMPORTER = {
    PLANTILLA_EJEMPLO_FILAS: PLANTILLA_EJEMPLO_FILAS,
    normalizarClave: normalizarClave,
    generarIdDeterminista: generarIdDeterminista,
    leerArchivoExcel: leerArchivoExcel,
    prepararSincronizacionFilas: prepararSincronizacionFilas,
    descargarPlantillaExcel: descargarPlantillaExcel
  };
})(window);
