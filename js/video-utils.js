// =============================================================================
// CGM PERFORMANCE · UTILIDADES DE VÍDEO (SOLO CATÁLOGO EXCEL · CARGA BAJO DEMANDA)
// Compartido entre Admin (importación/validación) y Cliente (reproductor rápido).
// Fuente única de verdad: enlaces del Excel sincronizados en Firestore.
// =============================================================================

(function(global) {
  'use strict';

  function limpiarUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    if (/^(www\.)?(vimeo\.com|drive\.google\.com)/i.test(u)) {
      u = 'https://' + u;
    }
    if (!/^https?:\/\//i.test(u)) return '';
    return u.slice(0, 600);
  }

  function respuestaSinVideo() {
    return {
      tieneVideo: false,
      video_url: '',
      embed_url: '',
      video_id: '',
      video_type: 'none',
      driveUrl: '',
      driveId: '',
      vimeoId: ''
    };
  }

  function detectarVideoDesdeUrl(urlOriginal) {
    var url = limpiarUrl(urlOriginal);
    if (!url) return respuestaSinVideo();

    // 1. Archivo directo MP4 / WebM / MOV o almacenamiento rápido CDN (R2, Bunny, Firebase Storage)
    var rutaSinQuery = url.split('?')[0].toLowerCase();
    var esArchivoVideo = /\.(mp4|webm|mov|m4v)$/.test(rutaSinQuery);
    var esCdnVideo = /firebasestorage\.googleapis\.com.*\.mp4|\.r2\.dev\/|\.b-cdn\.net\/|\.cloudfront\.net\/.*\.(mp4|webm|mov|m4v)/i.test(url);
    if (esArchivoVideo || esCdnVideo) {
      return {
        tieneVideo: true,
        video_url: url,
        embed_url: url,
        video_id: '',
        video_type: 'mp4',
        driveUrl: '',
        driveId: '',
        vimeoId: ''
      };
    }

    // 2. Google Drive
    if (/drive\.google\.com|drive\.usercontent\.google\.com/i.test(url)) {
      var md1 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      var md2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      var driveId = md1 ? md1[1] : (md2 ? md2[1] : '');
      return {
        tieneVideo: true,
        video_url: url,
        embed_url: driveId ? ('https://drive.google.com/file/d/' + driveId + '/preview') : url,
        video_id: driveId,
        video_type: 'drive',
        driveUrl: url.slice(0, 400),
        driveId: driveId,
        vimeoId: ''
      };
    }

    // 3. Vimeo
    if (/vimeo\.com/i.test(url)) {
      var mv = url.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?([0-9]{5,})/i);
      if (mv) {
        var embedVim = 'https://player.vimeo.com/video/' + mv[1];
        return {
          tieneVideo: true,
          video_url: url,
          embed_url: embedVim,
          video_id: mv[1],
          video_type: 'vimeo',
          driveUrl: '',
          driveId: '',
          vimeoId: mv[1]
        };
      }
    }

    // 4. Enlace web directo externo (solo https/http válido del Excel)
    return {
      tieneVideo: true,
      video_url: url,
      embed_url: url,
      video_id: '',
      video_type: 'external',
      driveUrl: '',
      driveId: '',
      vimeoId: ''
    };
  }

  /**
   * Resuelve el vídeo exclusivamente desde los datos sincronizados del Excel / catálogo Firestore.
   * Si el ejercicio no tiene video_url válido, devuelve tieneVideo: false (no muestra botón).
   */
  function resolverVideoDeEjercicio(ex) {
    if (!ex || ex.video_type === 'none') {
      return respuestaSinVideo();
    }

    if (ex.video_url) {
      var parsed = detectarVideoDesdeUrl(ex.video_url);
      if (parsed.tieneVideo) {
        if (!parsed.driveId && ex.driveId) parsed.driveId = ex.driveId;
        if (!parsed.vimeoId && ex.vimeoId) parsed.vimeoId = ex.vimeoId;
        return parsed;
      }
    }

    return respuestaSinVideo();
  }

  global.CGM_VIDEO_UTILS = {
    limpiarUrl: limpiarUrl,
    detectarVideoDesdeUrl: detectarVideoDesdeUrl,
    resolverVideoDeEjercicio: resolverVideoDeEjercicio
  };
})(window);
