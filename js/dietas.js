// =============================================================================
// CGM PERFORMANCE · UTILIDADES COMPARTIDAS DE NUTRICIÓN Y DIETAS (v1.0)
// Módulo puro compatible tanto con App Cliente como con Panel Entrenador.
// =============================================================================

(function(global) {
  'use strict';

  var PREFIJO_DIARIO = 'cgm_dieta_dia_v1_';
  var PREFIJO_CACHE = 'cgm_dieta_cache_v1_';
  var PREFIJO_COMPRA = 'cgm_dieta_compra_v1_';

  function claveFechaHoy() {
    var d = new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function limpiarUrlSegura(url) {
    var raw = String(url || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) return '';
    return raw.slice(0, 600);
  }

  function extraerDriveId(url) {
    var s = String(url || '');
    var m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (m1 && m1[1]) return m1[1];
    var m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m2 && m2[1] && s.indexOf('drive.google.com') !== -1) return m2[1];
    return '';
  }

  function resolverPdfVisor(url) {
    var limpia = limpiarUrlSegura(url);
    if (!limpia) return { tienePdf: false, embedUrl: '', openUrl: '', downloadUrl: '', tipo: 'none' };
    var driveId = extraerDriveId(limpia);
    if (driveId) {
      return {
        tienePdf: true,
        embedUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(driveId) + '/preview',
        openUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(driveId) + '/view',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(driveId),
        tipo: 'drive'
      };
    }
    return {
      tienePdf: true,
      embedUrl: limpia,
      openUrl: limpia,
      downloadUrl: limpia,
      tipo: 'direct'
    };
  }

  function crearDietaVacia(clientId) {
    var now = new Date().toISOString();
    return {
      clientId: String(clientId || '').trim(),
      titulo: 'Plan Nutricional CGM',
      createdAt: now,
      updatedAt: now,
      version: 1,
      leidoPorUsuario: false,
      pdfUrl: '',
      pdfNombre: '',
      metaAguaLitros: 3,
      restricciones: [],
      suplementacion: [],
      comidas: [
        {
          orden: 1,
          nombre: 'Comida 1 - Desayuno',
          opciones: [
            { titulo: 'Opción 1', items: [] }
          ]
        }
      ],
      notas: [],
      resumenCambios: ''
    };
  }

  function limpiarArrayTextos(arr, maxItems, maxLen) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < maxItems; i++) {
      var txt = String(arr[i] || '').trim();
      if (txt) out.push(txt.slice(0, maxLen));
    }
    return out;
  }

  function normalizarDieta(raw, clientIdFallback) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var now = new Date().toISOString();
    var metaAgua = parseFloat(src.metaAguaLitros);
    if (isNaN(metaAgua) || metaAgua < 0.5 || metaAgua > 12) metaAgua = 3;
    metaAgua = Math.round(metaAgua * 10) / 10;

    var supOut = [];
    if (Array.isArray(src.suplementacion)) {
      for (var s = 0; s < src.suplementacion.length && supOut.length < 20; s++) {
        var blk = src.suplementacion[s];
        if (!blk || typeof blk !== 'object') continue;
        var mom = String(blk.momento || 'Suplementación').trim().slice(0, 80);
        var sItems = limpiarArrayTextos(blk.items, 30, 180);
        if (mom && sItems.length > 0) supOut.push({ momento: mom, items: sItems });
      }
    }

    var comOut = [];
    if (Array.isArray(src.comidas)) {
      for (var c = 0; c < src.comidas.length && comOut.length < 14; c++) {
        var cm = src.comidas[c];
        if (!cm || typeof cm !== 'object') continue;
        var cNom = String(cm.nombre || ('Comida ' + (comOut.length + 1))).trim().slice(0, 100);
        var opsOut = [];
        if (Array.isArray(cm.opciones)) {
          for (var o = 0; o < cm.opciones.length && opsOut.length < 8; o++) {
            var op = cm.opciones[o];
            if (!op || typeof op !== 'object') continue;
            var opTit = String(op.titulo || ('Opción ' + (opsOut.length + 1))).trim().slice(0, 60);
            var opItems = limpiarArrayTextos(op.items, 30, 220);
            opsOut.push({ titulo: opTit, items: opItems });
          }
        }
        if (opsOut.length === 0) opsOut.push({ titulo: 'Opción 1', items: [] });
        comOut.push({ orden: comOut.length + 1, nombre: cNom, opciones: opsOut });
      }
    }

    var restRaw = src.restricciones;
    var restArr = Array.isArray(restRaw)
      ? limpiarArrayTextos(restRaw, 30, 80)
      : (typeof restRaw === 'string' && restRaw.trim()
        ? limpiarArrayTextos(restRaw.split(/[,;\n]+/), 30, 80)
        : []);

    var ver = parseInt(src.version, 10);
    if (isNaN(ver) || ver < 1) ver = 1;

    return {
      clientId: String(src.clientId || clientIdFallback || '').trim(),
      titulo: String(src.titulo || 'Plan Nutricional CGM').trim().slice(0, 120),
      createdAt: String(src.createdAt || now),
      updatedAt: String(src.updatedAt || now),
      version: Math.min(10000, ver),
      leidoPorUsuario: src.leidoPorUsuario === true,
      pdfUrl: limpiarUrlSegura(src.pdfUrl),
      pdfNombre: String(src.pdfNombre || '').trim().slice(0, 160),
      metaAguaLitros: metaAgua,
      restricciones: restArr,
      suplementacion: supOut,
      comidas: comOut,
      notas: limpiarArrayTextos(src.notas, 30, 320),
      resumenCambios: String(src.resumenCambios || '').trim().slice(0, 500)
    };
  }

  function leerCacheDieta(clientId) {
    if (!clientId) return null;
    try {
      var raw = global.localStorage.getItem(PREFIJO_CACHE + clientId);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function guardarCacheDieta(clientId, dieta) {
    if (!clientId) return;
    try {
      if (!dieta) global.localStorage.removeItem(PREFIJO_CACHE + clientId);
      else global.localStorage.setItem(PREFIJO_CACHE + clientId, JSON.stringify(dieta));
    } catch (e) {}
  }

  function leerEstadoDiario(clientId) {
    var hoy = claveFechaHoy();
    var vacio = { fecha: hoy, suplementos: {}, comidas: {}, opciones: {}, aguaMl: 0 };
    if (!clientId) return vacio;
    try {
      var raw = global.localStorage.getItem(PREFIJO_DIARIO + clientId);
      if (!raw) return vacio;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return vacio;
      var opcionesGuardadas = (parsed.opciones && typeof parsed.opciones === 'object') ? parsed.opciones : {};
      if (parsed.fecha !== hoy) {
        return { fecha: hoy, suplementos: {}, comidas: {}, opciones: opcionesGuardadas, aguaMl: 0 };
      }
      return {
        fecha: hoy,
        suplementos: parsed.suplementos || {},
        comidas: parsed.comidas || {},
        opciones: opcionesGuardadas,
        aguaMl: Math.max(0, parseInt(parsed.aguaMl, 10) || 0)
      };
    } catch (e) {
      return vacio;
    }
  }

  function guardarEstadoDiario(clientId, estado) {
    if (!clientId || !estado) return;
    try {
      global.localStorage.setItem(PREFIJO_DIARIO + clientId, JSON.stringify(Object.assign({}, estado, { fecha: claveFechaHoy() })));
    } catch (e) {}
  }

  function leerTachadosCompra(clientId) {
    try {
      var raw = global.localStorage.getItem(PREFIJO_COMPRA + (clientId || 'local'));
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) {
      return {};
    }
  }

  function guardarTachadosCompra(clientId, mapa) {
    try {
      global.localStorage.setItem(PREFIJO_COMPRA + (clientId || 'local'), JSON.stringify(mapa || {}));
    } catch (e) {}
  }

  function normIngrediente(str) {
    return String(str || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parsearCantidadIngrediente(linea) {
    var limpia = String(linea || '').replace(/^[•\-\*]\s*/, '').trim();
    var m = limpia.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gramos|ml|l|litros|litro|uds?|unidades?|rebanadas?|huevos?|claras?|latas?|scoops?|cucharadas?|cdas?)?\s*(?:de\s+)?(.+)$/i);
    if (!m) {
      return { cantidad: null, unidad: '', nombre: limpia, clave: normIngrediente(limpia) };
    }
    var cant = parseFloat(m[1].replace(',', '.'));
    var rawU = String(m[2] || '').toLowerCase();
    var uni = '';
    if (rawU === 'gr' || rawU === 'gramos' || rawU === 'g') uni = 'g';
    else if (rawU === 'kg') { cant = cant * 1000; uni = 'g'; }
    else if (rawU === 'l' || rawU === 'litro' || rawU === 'litros') { cant = cant * 1000; uni = 'ml'; }
    else if (rawU === 'ml') uni = 'ml';
    else uni = rawU.replace(/s$/, '');
    var nom = m[3].trim();
    return {
      cantidad: isNaN(cant) ? null : cant,
      unidad: uni,
      nombre: nom,
      clave: normIngrediente(nom) + '|' + uni
    };
  }

  function formatearCantidad(cantidad, unidad) {
    if (cantidad === null || isNaN(cantidad)) return '';
    if (unidad === 'g' && cantidad >= 1000) return (Math.round(cantidad / 100) / 10) + ' kg';
    if (unidad === 'ml' && cantidad >= 1000) return (Math.round(cantidad / 100) / 10) + ' L';
    var num = Math.round(cantidad * 10) / 10;
    return num + (unidad ? (' ' + unidad) : '');
  }

  function construirListaCompra(dieta, opcionesPorComida, dias) {
    var dNum = Math.max(1, Math.min(14, parseInt(dias, 10) || 1));
    var comidas = (dieta && Array.isArray(dieta.comidas)) ? dieta.comidas : [];
    var mapa = {};

    for (var c = 0; c < comidas.length; c++) {
      var cm = comidas[c];
      var opIdx = (opcionesPorComida && opcionesPorComida[c] !== undefined) ? parseInt(opcionesPorComida[c], 10) : 0;
      if (isNaN(opIdx) || opIdx < 0) continue; // -1 significa comida excluida
      var op = (cm.opciones || [])[opIdx];
      if (!op || !Array.isArray(op.items)) continue;
      for (var i = 0; i < op.items.length; i++) {
        var parsed = parsearCantidadIngrediente(op.items[i]);
        if (!parsed.nombre) continue;
        if (!mapa[parsed.clave]) {
          mapa[parsed.clave] = {
            clave: parsed.clave,
            nombre: parsed.nombre,
            unidad: parsed.unidad,
            cantidadTotal: parsed.cantidad !== null ? (parsed.cantidad * dNum) : null,
            veces: dNum
          };
        } else {
          if (mapa[parsed.clave].cantidadTotal !== null && parsed.cantidad !== null) {
            mapa[parsed.clave].cantidadTotal += parsed.cantidad * dNum;
          }
          mapa[parsed.clave].veces += dNum;
        }
      }
    }

    return Object.keys(mapa).map(function(k) {
      var item = mapa[k];
      var texto = item.cantidadTotal !== null
        ? (formatearCantidad(item.cantidadTotal, item.unidad) + ' · ' + item.nombre)
        : (item.nombre + (item.veces > 1 ? (' (×' + item.veces + ')') : ''));
      return { clave: item.clave, nombre: item.nombre, texto: texto };
    }).sort(function(a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
  }

  function construirResumenWhatsAppDieta(nombreCliente, dieta, urlApp) {
    var nom = String(nombreCliente || '').trim() || 'atleta';
    var url = urlApp || 'https://cgmperformance.web.app/';
    var lineas = [
      '¡Hola ' + nom + '! Ya tienes tu *nueva dieta actualizada* en *CGM Performance* (Carlos Graña):',
      '',
      '🥗 *Plan:* ' + ((dieta && dieta.titulo) || 'Plan Nutricional CGM')
    ];
    if (dieta && dieta.resumenCambios) {
      lineas.push('✨ *Cambios:* ' + dieta.resumenCambios);
    }
    lineas.push('');
    lineas.push('📲 Entra en la pestaña *Dieta* de la app para ver tus comidas, opciones, suplementos, agua y lista de la compra:');
    lineas.push(url);
    return lineas.join('\n');
  }

  global.CGM_DIETAS = {
    claveFechaHoy: claveFechaHoy,
    limpiarUrlSegura: limpiarUrlSegura,
    resolverPdfVisor: resolverPdfVisor,
    crearDietaVacia: crearDietaVacia,
    normalizarDieta: normalizarDieta,
    leerCacheDieta: leerCacheDieta,
    guardarCacheDieta: guardarCacheDieta,
    leerEstadoDiario: leerEstadoDiario,
    guardarEstadoDiario: guardarEstadoDiario,
    leerTachadosCompra: leerTachadosCompra,
    guardarTachadosCompra: guardarTachadosCompra,
    construirListaCompra: construirListaCompra,
    construirResumenWhatsAppDieta: construirResumenWhatsAppDieta
  };

})(typeof window !== 'undefined' ? window : this);
