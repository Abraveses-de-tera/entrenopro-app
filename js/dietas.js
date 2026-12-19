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

  function escaparHtmlTexto(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function generarHtmlImprimibleDieta(dieta, nombreCliente) {
    if (!dieta) return '';
    var tit = escaparHtmlTexto(dieta.titulo || 'Plan Nutricional CGM');
    var nom = escaparHtmlTexto(nombreCliente || '');
    var ver = parseInt(dieta.version, 10) || 1;
    var agua = dieta.metaAguaLitros || 3;
    var fecha = dieta.updatedAt ? String(dieta.updatedAt).slice(0, 10) : claveFechaHoy();
    var rest = Array.isArray(dieta.restricciones) ? dieta.restricciones : [];
    var sups = Array.isArray(dieta.suplementacion) ? dieta.suplementacion : [];
    var comidas = Array.isArray(dieta.comidas) ? dieta.comidas : [];
    var notas = Array.isArray(dieta.notas) ? dieta.notas : [];

    var supHtml = '';
    if (sups.length > 0) {
      supHtml = '<section class="sec"><h2>Suplementación diaria</h2><div class="cols c' + Math.min(3, sups.length) + '">' +
        sups.map(function(s) {
          var items = Array.isArray(s.items) ? s.items : [];
          return '<div class="box"><h3>' + escaparHtmlTexto(s.momento || 'Suplementación') + '</h3><ul>' +
            items.map(function(it) { return '<li>' + escaparHtmlTexto(it) + '</li>'; }).join('') +
            '</ul></div>';
        }).join('') +
      '</div></section>';
    }

    var comidasHtml = '';
    if (comidas.length > 0) {
      comidasHtml = comidas.map(function(cm, idx) {
        var ops = Array.isArray(cm.opciones) ? cm.opciones : [];
        return '<section class="sec meal"><h2>' + escaparHtmlTexto(cm.nombre || ('Comida ' + (idx + 1))) + '</h2>' +
          '<div class="cols c' + Math.max(1, Math.min(3, ops.length)) + '">' +
          ops.map(function(op, oIdx) {
            var items = Array.isArray(op.items) ? op.items : [];
            return '<div class="box"><h3>' + escaparHtmlTexto(op.titulo || ('Opción ' + (oIdx + 1))) + '</h3><ul>' +
              items.map(function(it) { return '<li>' + escaparHtmlTexto(it) + '</li>'; }).join('') +
              '</ul></div>';
          }).join('') +
          '</div></section>';
      }).join('');
    }

    var notasHtml = '';
    if (notas.length > 0) {
      notasHtml = '<section class="sec notes"><h2>Notas y recomendaciones</h2><ul>' +
        notas.map(function(n) { return '<li>' + escaparHtmlTexto(n) + '</li>'; }).join('') +
        '</ul></section>';
    }

    var restHtml = rest.length > 0
      ? ('<div class="tags"><strong>Restricciones:</strong> ' + rest.map(function(r) {
          return '<span class="tag">' + escaparHtmlTexto(r) + '</span>';
        }).join(' ') + '</div>')
      : '';

    return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + tit + ' · CGM Performance</title>' +
      '<style>' +
      '*{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#111827;margin:0;padding:24px;background:#fff;line-height:1.4;font-size:12.5px}' +
      '.hdr{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:3px solid #b48322;padding-bottom:10px;margin-bottom:14px}' +
      '.brand{font-size:11px;font-weight:800;letter-spacing:1.2px;color:#92400e;text-transform:uppercase}' +
      'h1{font-size:20px;margin:2px 0 0;color:#0f172a}.meta{font-size:11.5px;color:#475569;text-align:right;white-space:nowrap}' +
      '.tags{margin-bottom:12px;font-size:11.5px}.tag{display:inline-block;padding:2px 8px;border-radius:999px;background:#fef3c7;border:1px solid #d97706;color:#78350f;font-weight:700;margin-left:4px}' +
      '.sec{margin-bottom:14px;page-break-inside:avoid}.sec h2{font-size:13.5px;margin:0 0 6px;padding:5px 9px;background:#0f172a;color:#f6dc92;border-radius:6px}' +
      '.cols{display:grid;gap:8px}.c1{grid-template-columns:1fr}.c2{grid-template-columns:1fr 1fr}.c3{grid-template-columns:1fr 1fr 1fr}' +
      '.box{border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc}' +
      '.box h3{font-size:11.5px;margin:0 0 5px;color:#92400e;text-transform:uppercase;letter-spacing:.4px}' +
      'ul{margin:0;padding-left:16px}li{margin:2px 0}' +
      '.notes ul{padding-left:18px;background:#fefce8;border:1px solid #eab308;border-radius:8px;padding:9px 14px 9px 26px}' +
      '.ftr{margin-top:16px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:10.5px;color:#64748b;display:flex;justify-content:space-between}' +
      '.noprint{display:flex;gap:8px;margin-bottom:14px}' +
      '.pbtn{padding:8px 14px;border-radius:8px;border:0;background:#b48322;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer}' +
      '@media print{body{padding:10mm}.noprint{display:none!important}.sec{break-inside:avoid}}' +
      '@media (max-width:600px){.c2,.c3{grid-template-columns:1fr}.hdr{flex-direction:column;align-items:flex-start}.meta{text-align:left}}' +
      '</style></head><body>' +
      '<div class="noprint"><button class="pbtn" onclick="window.print()">Imprimir / Guardar como PDF</button></div>' +
      '<header class="hdr"><div><div class="brand">CGM Performance · Carlos Graña</div><h1>' + tit + '</h1></div>' +
      '<div class="meta">' + (nom ? ('<strong>' + nom + '</strong><br>') : '') + 'Versión ' + ver + ' · ' + fecha + '<br>Meta agua: ' + agua + ' L/día</div></header>' +
      restHtml + supHtml + comidasHtml + notasHtml +
      '<footer class="ftr"><span>CGM Performance · Plan Nutricional Personalizado</span><span>cgmperformance.web.app</span></footer>' +
      '</body></html>';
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
    construirResumenWhatsAppDieta: construirResumenWhatsAppDieta,
    generarHtmlImprimibleDieta: generarHtmlImprimibleDieta
  };

})(typeof window !== 'undefined' ? window : this);
