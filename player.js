/* JM15 · one visible YouTube player, one audio source. */
(() => {
  'use strict';

  function init() {
    const mount = document.getElementById('yt-player');
    const mountParent = mount?.parentNode;
    const toggle = document.getElementById('music-toggle');
    if (!mount || !toggle) return;

    const status = document.getElementById('music-status');
    const title = document.getElementById('current-title');
    const videoTitle = document.getElementById('video-title');
    const youtubeLink = document.getElementById('video-youtube');
    const stop = document.getElementById('music-stop');
    const mute = document.getElementById('music-mute');
    const cover = document.querySelector('.dock-art img');
    const label = toggle.querySelector('.toggle-label');
    const icon = toggle.querySelector('.toggle-icon');
    const titles = {
      '1XIgPodO4RI': 'Ojitos de Gata',
      'PqKup-6J4HA': 'Chica Dinamita',
      '6fTwOk9WeNo': 'Tim Burton',
      'SiYnJuPb6nQ': 'ALETHEIA · álbum completo'
    };
    const covers = {
      '1XIgPodO4RI': 'assets/ojitos.webp',
      'PqKup-6J4HA': 'assets/chica.webp',
      '6fTwOk9WeNo': 'assets/tim-burton.webp',
      'SiYnJuPb6nQ': 'assets/aletheia.webp'
    };

    let selected = { id: '1XIgPodO4RI', title: 'Ojitos de Gata' };
    let player;
    let ready = false;
    let desiredPlaying = !document.hidden;
    let isPlaying = false;
    let stopped = false;
    let awaitingStopCue = false;
    let failed = false;
    let loadTimer;
    let playTimer;
    let apiRequested = false;

    function say(text) {
      if (status) status.textContent = text;
    }

    function updateTitles() {
      if (title) title.textContent = selected.title;
      if (videoTitle) videoTitle.textContent = selected.title;
      if (cover) {
        const source = covers[selected.id] || 'assets/logo.jpg';
        if (cover.getAttribute('src') !== source) cover.setAttribute('src', source);
      }
      if (youtubeLink) {
        youtubeLink.href = `https://www.youtube.com/watch?v=${selected.id}`;
        youtubeLink.setAttribute('aria-label', `Abrir ${selected.title} en YouTube`);
      }
      if (ready && player) {
        player.getIframe().title = `${selected.title} · JM15 · YouTube`;
      }
      document.querySelectorAll('button[data-video]').forEach(button => {
        button.classList.toggle('is-current', button.dataset.video === selected.id);
        button.setAttribute('aria-pressed', String(button.dataset.video === selected.id && isPlaying));
      });
    }

    function paint(playing, text, disabled = false) {
      isPlaying = playing;
      toggle.disabled = disabled;
      toggle.setAttribute('aria-pressed', String(playing));
      toggle.setAttribute('aria-label', `${playing ? 'Pausar' : 'Reproducir'} ${selected.title}`);
      if (label) label.textContent = text;
      if (icon) {
        icon.textContent = playing ? 'Ⅱ' : '▶';
        icon.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.toggle('is-playing', playing);
      updateTitles();
    }

    function updateMute() {
      if (!mute) return;
      const muted = ready && player && player.isMuted();
      mute.disabled = !ready;
      mute.setAttribute('aria-pressed', String(Boolean(muted)));
      mute.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar');
      mute.title = muted ? 'Activar sonido' : 'Silenciar';
      const muteLabel = mute.querySelector('.mute-label');
      if (muteLabel) muteLabel.textContent = muted ? 'Activar sonido' : 'Silenciar';
      else mute.textContent = muted ? 'Activar sonido' : 'Silenciar';
      mute.classList.toggle('is-muted', Boolean(muted));
    }

    function clearPlayTimer() {
      window.clearTimeout(playTimer);
    }

    function fail(text) {
      clearPlayTimer();
      failed = true;
      desiredPlaying = false;
      awaitingStopCue = false;
      paint(false, 'Reintentar');
      say(text);
    }

    function armPlayTimer() {
      clearPlayTimer();
      playTimer = window.setTimeout(() => {
        if (desiredPlaying && !isPlaying) {
          paint(false, 'Escuchar');
          say('Pulsa Escuchar o abre YouTube');
        }
      }, 10000);
    }

    function playSelected(reload = false) {
      desiredPlaying = true;
      stopped = false;
      awaitingStopCue = false;
      failed = false;
      if (!ready || !player) {
        paint(false, 'Cargando…', true);
        say('Conectando…');
        loadAPI();
        return;
      }
      say('Cargando vídeo…');
      try {
        player.unMute();
        const current = player.getVideoData();
        if (reload || !current || current.video_id !== selected.id) {
          player.loadVideoById(selected.id);
        } else {
          player.playVideo();
        }
        updateMute();
        armPlayTimer();
      } catch (_) {
        fail('Error · reintenta o abre YouTube');
      }
    }

    function onReady(event) {
      window.clearTimeout(loadTimer);
      player = event.target;
      ready = true;
      failed = false;
      const iframe = player.getIframe();
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      iframe.setAttribute('allowfullscreen', '');
      player.setVolume(65);
      if (stop) stop.disabled = false;
      paint(false, 'Escuchar');
      updateMute();
      if (desiredPlaying && !document.hidden) {
        playSelected();
      } else {
        desiredPlaying = false;
        player.pauseVideo();
        say('Listo · dale al play');
      }
    }

    function onStateChange(event) {
      const state = event.data;
      // Stopping cues a fresh, paused video at zero. Ignore an old PLAYING or
      // BUFFERING event until that cue is acknowledged; otherwise a slow load
      // can start the audio again after the visitor has explicitly stopped it.
      // Once CUED arrives, native YouTube controls may start playback normally.
      if (awaitingStopCue) {
        if (state === 5) awaitingStopCue = false;
        else if (state === 1 || state === 3) player.pauseVideo();
        paint(false, 'Escuchar');
        say('Detenido · desde el inicio');
        return;
      }
      if (state === 1) {
        if (document.hidden) {
          player.pauseVideo();
          return;
        }
        desiredPlaying = true;
        stopped = false;
        failed = false;
        clearPlayTimer();
        paint(true, 'Pausar');
        say('Sonando ahora');
        updateMute();
      } else if (state === 2) {
        clearPlayTimer();
        desiredPlaying = false;
        paint(false, 'Escuchar');
        say(stopped ? 'Detenido · desde el inicio' : 'En pausa');
      } else if (state === 0) {
        clearPlayTimer();
        desiredPlaying = false;
        paint(false, 'Repetir');
        say('Terminado · dale al play');
      } else if (state === 3) {
        paint(false, 'Cargando…');
        say('Cargando vídeo…');
      } else if (state === 5 && !desiredPlaying) {
        paint(false, 'Escuchar');
        say(stopped ? 'Detenido · desde el inicio' : 'Listo · dale al play');
      }
    }

    function createPlayer() {
      if (player || !window.YT || !window.YT.Player) return;
      try {
        player = new window.YT.Player('yt-player', {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: selected.id,
          playerVars: {
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            fs: 1,
            origin: window.location.origin,
            hl: 'es'
          },
          events: {
            onReady,
            onStateChange,
            onAutoplayBlocked() {
              clearPlayTimer();
              desiredPlaying = false;
              paint(false, 'Escuchar');
              say(stopped ? 'Detenido · desde el inicio' : 'Dale al play');
            },
            onError() {
              fail('Vídeo no disponible · abre YouTube');
            }
          }
        });
      } catch (_) {
        player = undefined;
        fail('Error · reintenta o abre YouTube');
      }
    }

    function loadAPI() {
      window.clearTimeout(loadTimer);
      loadTimer = window.setTimeout(() => {
        if (!ready) {
          apiRequested = false;
          fail('Sin conexión · abre YouTube');
        }
      }, 18000);
      if (window.YT && window.YT.Player) {
        if (player && !ready) {
          try { player.destroy(); } catch (_) { /* A failed frame may already be gone. */ }
          player = undefined;
          if (!document.getElementById('yt-player')) {
            const replacement = document.createElement('div');
            replacement.id = 'yt-player';
            mountParent?.appendChild(replacement);
          }
        }
        createPlayer();
        return;
      }
      if (apiRequested) return;
      apiRequested = true;
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === 'function') {
          try { previous(); } catch (_) { /* Do not let another embed block this one. */ }
        }
        createPlayer();
      };
      let script = document.getElementById('jm15-youtube-api');
      if (script) script.remove();
      script = document.createElement('script');
      script.id = 'jm15-youtube-api';
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.addEventListener('error', () => {
        window.clearTimeout(loadTimer);
        apiRequested = false;
        fail('Sin conexión · abre YouTube');
      }, { once: true });
      document.head.appendChild(script);
    }

    toggle.addEventListener('click', () => {
      if (ready && player && (isPlaying || (desiredPlaying && player.getPlayerState() === 3))) {
        desiredPlaying = false;
        stopped = false;
        clearPlayTimer();
        player.pauseVideo();
        paint(false, 'Escuchar');
        say('En pausa');
      } else {
        playSelected(failed);
      }
    });

    document.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('button[data-video]');
      if (!button || !/^[a-zA-Z0-9_-]{11}$/.test(button.dataset.video || '')) return;
      selected = {
        id: button.dataset.video,
        title: button.dataset.title || titles[button.dataset.video] || 'JM15'
      };
      updateTitles();
      playSelected();
      document.getElementById('escucha')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'start'
      });
    });

    if (stop) {
      stop.disabled = true;
      stop.addEventListener('click', () => {
        desiredPlaying = false;
        stopped = true;
        awaitingStopCue = true;
        clearPlayTimer();
        if (ready && player) {
          player.pauseVideo();
          player.cueVideoById({ videoId: selected.id, startSeconds: 0 });
        }
        paint(false, 'Escuchar');
        say('Detenido · desde el inicio');
      });
    }

    if (mute) {
      mute.disabled = true;
      mute.addEventListener('click', () => {
        if (!ready || !player) return;
        if (player.isMuted()) player.unMute();
        else player.mute();
        updateMute();
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        desiredPlaying = false;
        clearPlayTimer();
        if (ready && player) player.pauseVideo();
        paint(false, 'Escuchar', !ready);
        say('En pausa');
      }
    });

    paint(false, 'Cargando…', true);
    say('Conectando…');
    loadAPI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
