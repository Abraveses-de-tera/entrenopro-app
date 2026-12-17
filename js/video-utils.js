// =============================================================================
// CGM PERFORMANCE · UTILIDADES DE VÍDEO (DETECCIÓN DE TIPO Y CARGA BAJO DEMANDA)
// Compartido entre Admin (importación Excel) y Cliente (reproductor rápido).
// No contiene ninguna lógica de administración ni acceso a datos de otros usuarios.
// =============================================================================

(function(global) {
  'use strict';

  function limpiarUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) return '';
    return u.slice(0, 600);
  }

  function detectarVideoDesdeUrl(urlOriginal) {
    var url = limpiarUrl(urlOriginal);
    if (!url) {
      return {
        tieneVideo: false,
        video_url: '',
        video_type: 'none',
        driveUrl: '',
        driveId: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    // 1. YouTube (watch, youtu.be, shorts, embed)
    if (/youtube\.com|youtu\.be|youtube-nocookie\.com/i.test(url)) {
      var my1 = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
      var my2 = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
      var my3 = url.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
      var my4 = url.match(/\/embed\/([a-zA-Z0-9_-]{6,})/);
      var ytId = my1 ? my1[1] : (my2 ? my2[1] : (my3 ? my3[1] : (my4 ? my4[1] : '')));
      if (ytId) {
        return {
          tieneVideo: true,
          video_url: url,
          video_type: 'youtube',
          driveUrl: '',
          driveId: '',
          youtubeId: ytId,
          vimeoId: ''
        };
      }
    }

    // 2. Vimeo
    if (/vimeo\.com/i.test(url)) {
      var mv = url.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?([0-9]{5,})/i);
      if (mv) {
        return {
          tieneVideo: true,
          video_url: url,
          video_type: 'vimeo',
          driveUrl: '',
          driveId: '',
          youtubeId: '',
          vimeoId: mv[1]
        };
      }
    }

    // 3. Google Drive
    if (/drive\.google\.com|drive\.usercontent\.google\.com/i.test(url)) {
      var md1 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      var md2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      var driveId = md1 ? md1[1] : (md2 ? md2[1] : '');
      return {
        tieneVideo: true,
        video_url: url,
        video_type: 'drive',
        driveUrl: url.slice(0, 400),
        driveId: driveId,
        youtubeId: '',
        vimeoId: ''
      };
    }

    // 4. Archivo directo MP4 / WebM / MOV o almacenamiento rápido CDN (R2, Bunny, Firebase Storage)
    var rutaSinQuery = url.split('?')[0].toLowerCase();
    var esArchivoVideo = /\.(mp4|webm|mov|m4v)$/.test(rutaSinQuery);
    var esCdnVideo = /firebasestorage\.googleapis\.com.*\.mp4|\.r2\.dev\/|\.b-cdn\.net\/|\.cloudfront\.net\/.*\.(mp4|webm|mov)/i.test(url);
    if (esArchivoVideo || esCdnVideo) {
      return {
        tieneVideo: true,
        video_url: url,
        video_type: 'mp4',
        driveUrl: '',
        driveId: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    // 5. Enlace web externo genérico
    return {
      tieneVideo: true,
      video_url: url,
      video_type: 'external',
      driveUrl: url.slice(0, 400),
      driveId: '',
      youtubeId: '',
      vimeoId: ''
    };
  }

  /**
   * Resuelve qué fuente de vídeo debe usar un ejercicio del catálogo (Excel o BD base)
   */
  function resolverVideoDeEjercicio(ex) {
    if (!ex) {
      return {
        tieneVideo: false,
        video_type: 'none',
        video_url: '',
        driveId: '',
        driveUrl: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    if (ex.video_type === 'none' && !ex.video_url && !ex.driveId && !ex.youtubeId && !ex.vimeoId) {
      return {
        tieneVideo: false,
        video_type: 'none',
        video_url: '',
        driveId: '',
        driveUrl: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    // Prioridad 1: Campo unificado video_url (proveniente del Excel o alta manual)
    if (ex.video_url) {
      var parsed = detectarVideoDesdeUrl(ex.video_url);
      if (parsed.tieneVideo) {
        if (!parsed.youtubeId && ex.youtubeId) parsed.youtubeId = ex.youtubeId;
        if (!parsed.driveId && ex.driveId && ex.estado !== 'rehacer') parsed.driveId = ex.driveId;
        if (!parsed.vimeoId && ex.vimeoId) parsed.vimeoId = ex.vimeoId;
        return parsed;
      }
    }

    // Prioridad 2: Campos heredados de ejercicios-db.js
    var dId = (ex.estado !== 'rehacer' && ex.driveId) ? ex.driveId : '';
    var yId = ex.youtubeId || '';
    var vId = ex.vimeoId || '';
    if (dId) {
      return {
        tieneVideo: true,
        video_type: 'drive',
        video_url: ex.driveUrl || ('https://drive.google.com/file/d/' + dId + '/view'),
        driveId: dId,
        driveUrl: ex.driveUrl || '',
        youtubeId: yId,
        vimeoId: vId
      };
    }
    if (yId) {
      return {
        tieneVideo: true,
        video_type: 'youtube',
        video_url: 'https://www.youtube.com/watch?v=' + yId,
        driveId: '',
        driveUrl: ex.driveUrl || '',
        youtubeId: yId,
        vimeoId: ''
      };
    }
    if (vId) {
      return {
        tieneVideo: true,
        video_type: 'vimeo',
        video_url: 'https://vimeo.com/' + vId,
        driveId: '',
        driveUrl: '',
        youtubeId: '',
        vimeoId: vId
      };
    }

    return {
      tieneVideo: false,
      video_type: 'none',
      video_url: '',
      driveId: '',
      driveUrl: '',
      youtubeId: '',
      vimeoId: ''
    };
  }

  global.CGM_VIDEO_UTILS = {
    limpiarUrl: limpiarUrl,
    detectarVideoDesdeUrl: detectarVideoDesdeUrl,
    resolverVideoDeEjercicio: resolverVideoDeEjercicio
  };
})(window);
