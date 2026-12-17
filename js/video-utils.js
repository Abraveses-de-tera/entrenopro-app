// =============================================================================
// CGM PERFORMANCE · UTILIDADES DE VÍDEO (DETECCIÓN DE TIPO Y CARGA BAJO DEMANDA)
// Compartido entre Admin (importación/validación) y Cliente (reproductor rápido).
// No contiene ninguna lógica de administración ni acceso a datos de otros usuarios.
// =============================================================================

(function(global) {
  'use strict';

  function limpiarUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    // Si alguien pegó www.youtube.com sin protocolo, anteponer https://
    if (/^(www\.)?(youtube\.com|youtu\.be|vimeo\.com|drive\.google\.com)/i.test(u)) {
      u = 'https://' + u;
    }
    if (!/^https?:\/\//i.test(u)) return '';
    return u.slice(0, 600);
  }

  function construirYoutubeEmbed(ytId) {
    return 'https://www.youtube.com/embed/' + ytId;
  }

  function detectarVideoDesdeUrl(urlOriginal) {
    var url = limpiarUrl(urlOriginal);
    if (!url) {
      return {
        tieneVideo: false,
        video_url: '',
        embed_url: '',
        video_id: '',
        video_type: 'none',
        driveUrl: '',
        driveId: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    // 1. YouTube (watch, youtu.be, shorts, embed) -> normalizar a embed limpio
    if (/youtube\.com|youtu\.be|youtube-nocookie\.com/i.test(url)) {
      var my1 = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
      var my2 = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
      var my3 = url.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
      var my4 = url.match(/\/embed\/([a-zA-Z0-9_-]{6,})/);
      var ytId = my1 ? my1[1] : (my2 ? my2[1] : (my3 ? my3[1] : (my4 ? my4[1] : '')));
      if (ytId) {
        var embedYt = construirYoutubeEmbed(ytId);
        return {
          tieneVideo: true,
          video_url: embedYt,
          embed_url: embedYt,
          video_id: ytId,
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
        var embedVim = 'https://player.vimeo.com/video/' + mv[1];
        return {
          tieneVideo: true,
          video_url: url,
          embed_url: embedVim,
          video_id: mv[1],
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
        embed_url: driveId ? ('https://drive.google.com/file/d/' + driveId + '/preview') : url,
        video_id: driveId,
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
        embed_url: url,
        video_id: '',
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
      embed_url: url,
      video_id: '',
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
        embed_url: '',
        video_id: '',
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
        embed_url: '',
        video_id: '',
        driveId: '',
        driveUrl: '',
        youtubeId: '',
        vimeoId: ''
      };
    }

    // Prioridad 1: Campo unificado video_url (proveniente del Excel o alta/edición Admin)
    if (ex.video_url) {
      var parsed = detectarVideoDesdeUrl(ex.video_url);
      if (parsed.tieneVideo) {
        if (!parsed.youtubeId && ex.youtubeId) parsed.youtubeId = ex.youtubeId;
        if (!parsed.driveId && ex.driveId && ex.estado !== 'rehacer') parsed.driveId = ex.driveId;
        if (!parsed.vimeoId && ex.vimeoId) parsed.vimeoId = ex.vimeoId;
        return parsed;
      }
    }

    // Prioridad 2: Campos heredados de ejercicios-db.js (Drive disponible > YouTube OK verificado > Vimeo)
    var dId = (ex.estado !== 'rehacer' && ex.driveId) ? ex.driveId : '';
    var yId = ex.youtubeId || '';
    var vId = ex.vimeoId || '';
    if (dId) {
      return {
        tieneVideo: true,
        video_type: 'drive',
        video_url: ex.driveUrl || ('https://drive.google.com/file/d/' + dId + '/view'),
        embed_url: 'https://drive.google.com/file/d/' + dId + '/preview',
        video_id: dId,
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
        video_url: construirYoutubeEmbed(yId),
        embed_url: construirYoutubeEmbed(yId),
        video_id: yId,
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
        embed_url: 'https://player.vimeo.com/video/' + vId,
        video_id: vId,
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
      embed_url: '',
      video_id: '',
      driveId: '',
      driveUrl: '',
      youtubeId: '',
      vimeoId: ''
    };
  }

  /**
   * Comprueba en navegador el título real de un enlace de YouTube vía oEmbed
   */
  async function verificarTituloYoutubeOEmbed(urlOriginal) {
    var info = detectarVideoDesdeUrl(urlOriginal);
    if (info.video_type !== 'youtube' || !info.youtubeId) {
      return { esYoutube: false, ok: false, titulo: '', youtubeId: '' };
    }
    try {
      var oembedUrl = 'https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + info.youtubeId) + '&format=json';
      var r = await fetch(oembedUrl);
      if (!r.ok) {
        return { esYoutube: true, ok: false, status: r.status, titulo: '', youtubeId: info.youtubeId };
      }
      var data = await r.json();
      return { esYoutube: true, ok: true, status: 200, titulo: data.title || '', autor: data.author_name || '', youtubeId: info.youtubeId };
    } catch (e) {
      return { esYoutube: true, ok: false, error: e.message, titulo: '', youtubeId: info.youtubeId };
    }
  }

  global.CGM_VIDEO_UTILS = {
    limpiarUrl: limpiarUrl,
    construirYoutubeEmbed: construirYoutubeEmbed,
    detectarVideoDesdeUrl: detectarVideoDesdeUrl,
    resolverVideoDeEjercicio: resolverVideoDeEjercicio,
    verificarTituloYoutubeOEmbed: verificarTituloYoutubeOEmbed
  };
})(window);
