(() => {
  const options = Array.from(document.querySelectorAll('input[name="trilha"]'));
  const player = document.querySelector('#trilha-player');
  const music = document.querySelector('#trilha-audio');
  const recording = document.querySelector('#audio-album');
  const playButton = document.querySelector('#trilha-tocar');
  const clearButton = document.querySelector('#trilha-sem-musica');
  const currentTitle = document.querySelector('#trilha-agora');
  const coverStatus = document.querySelector('#trilha-preparada');
  const playerStatus = document.querySelector('#trilha-player-status');
  const preview = document.querySelector('#trilha-revelada');
  const previewImage = document.querySelector('#trilha-imagem');
  const previewCaption = document.querySelector('#trilha-legenda');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const previewDuration = 10;
  const foregroundMedia = [...document.querySelectorAll('main video'), recording, document.querySelector('#voz-previa')];
  const titles = new Map(options.map((option) => {
    const shelfItem = option.closest('.trilha-opcao');
    const title = shelfItem.querySelector('.trilha-faixa').textContent.trim();
    const artist = shelfItem.querySelector('.trilha-artista').textContent.trim();
    const { cor: color, capa: artwork, edicao: edition, descricaoCapa: alt } = shelfItem.dataset;
    return [option, { title, artist, color, artwork, edition, alt }];
  }));

  const states = {
    playing: ['Pausar', 'Tocando'],
    loading: ['Pausar', 'Colocando o CD para tocar…'],
    paused: ['Tocar', 'Pausado'],
    interrupted: ['Retomar', 'Pausado durante a gravação'],
    ended: ['Tocar de novo', 'Fim da faixa'],
    error: ['Tentar de novo', 'O CD não tocou. Tente de novo.'],
  };

  let currentTrack;
  let loadedTrack;
  let previewTrack;
  let revealedTrack;
  let onCover = false;
  let recordingVoice = false;
  let wantsMusic = false;
  let resumeOnCancel = false;
  let returnTime = 0;
  let playRequest = 0;
  music.volume = .32;

  function showState(state) {
    const [action, status] = states[state];
    player.dataset.trilhaState = state;
    playButton.textContent = action;
    playerStatus.textContent = status;
  }

  function selectedTrack() {
    return options.find((option) => option.checked);
  }

  function showSelection(event) {
    const option = selectedTrack();
    const track = titles.get(option);
    clearButton.hidden = !track;
    coverStatus.textContent = track
      ? track.title + ' vai tocar ao abrir o álbum.'
      : 'Você também pode abrir em silêncio.';
    if (track === revealedTrack) return;
    revealedTrack = track;
    preview.classList.remove('is-revealing');
    preview.hidden = !track;
    if (!track) return;
    preview.dataset.cor = track.color;
    previewImage.src = track.artwork;
    previewImage.alt = track.alt;
    previewCaption.textContent = track.edition;
    if (!reduceMotion.matches) {
      const spine = option.labels[0].getBoundingClientRect();
      const cover = previewImage.parentElement.getBoundingClientRect();
      preview.style.setProperty('--estojo-origem-x', spine.left + (spine.width - cover.width) / 2 - cover.left + 'px');
      preview.style.setProperty('--estojo-origem-y', spine.top + (spine.height - cover.height) / 2 - cover.top + 'px');
    }
    preview.classList.add('is-revealing');
    if (event && window.matchMedia('(max-width: 759px)').matches) {
      preview.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    }
  }

  function foregroundPlaying() {
    return recordingVoice || foregroundMedia.some((media) => !media.paused && !media.ended);
  }

  function pauseMusic() {
    playRequest++;
    music.pause();
  }

  function loadTrack(option) {
    if (loadedTrack === option) return;
    pauseMusic();
    loadedTrack = option;
    if (option) {
      music.src = option.value;
    } else {
      music.removeAttribute('src');
      music.load();
    }
  }

  function audition(event) {
    showSelection(event);
    const option = selectedTrack();
    if (!onCover || !option) return;
    previewTrack = option;
    const restart = loadedTrack === option;
    loadTrack(option);
    if (music.error) music.load();
    if (restart && music.readyState > HTMLMediaElement.HAVE_NOTHING) music.currentTime = 0;
    coverStatus.textContent = 'Preparando o começo da faixa…';
    const request = ++playRequest;
    music.play().catch((error) => {
      if (request === playRequest && previewTrack === option && error.name !== 'AbortError') {
        coverStatus.textContent = 'Não foi possível ouvir a prévia. Abra o álbum para tentar de novo.';
      }
    });
  }

  function playMusic() {
    if (!currentTrack) return;
    if (foregroundPlaying()) {
      showState('interrupted');
      return;
    }
    if (!music.paused && music.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      showState('playing');
      return;
    }
    const request = ++playRequest;
    if (music.error) music.load();
    showState('loading');
    music.play().catch((error) => {
      if (request !== playRequest || error.name === 'AbortError') return;
      wantsMusic = false;
      showState('error');
    });
  }

  options.forEach((option) => option.addEventListener('change', audition));
  showSelection();

  document.addEventListener('album:capa', () => {
    onCover = true;
    resumeOnCancel = wantsMusic;
    returnTime = currentTrack ? music.currentTime : 0;
    wantsMusic = false;
    pauseMusic();
    foregroundMedia.forEach((media) => media.pause());
    if (currentTrack && !music.ended) showState('paused');
  });
  document.addEventListener('album:abrindo', ({ detail }) => {
    const auditionedTrack = previewTrack;
    previewTrack = undefined;
    if (detail === 'voltar') {
      options.forEach((option) => { option.checked = option === currentTrack; });
      showSelection();
      if (auditionedTrack) {
        pauseMusic();
        loadTrack(currentTrack);
        if (currentTrack) music.currentTime = returnTime;
      }
      wantsMusic = resumeOnCancel;
      if (wantsMusic) playMusic();
      return;
    }
    if (detail === 'silencio') {
      options.forEach((option) => { option.checked = false; });
      showSelection();
    }
    const chosen = selectedTrack();
    if (chosen !== currentTrack) {
      currentTrack = chosen;
      if (chosen) {
        const track = titles.get(chosen);
        currentTitle.textContent = track.title + ' · ' + track.artist;
        player.dataset.cor = track.color;
      }
    }
    loadTrack(chosen);
    wantsMusic = Boolean(chosen);
    if (wantsMusic) playMusic();
  });
  document.addEventListener('album:aberto', () => {
    onCover = false;
    player.hidden = !currentTrack;
    document.body.classList.toggle('trilha-com-player', Boolean(currentTrack));
  });

  playButton.addEventListener('click', () => {
    if (!music.paused || player.dataset.trilhaState === 'loading') {
      wantsMusic = false;
      pauseMusic();
      showState('paused');
    } else {
      wantsMusic = true;
      if (player.dataset.trilhaState === 'interrupted') {
        foregroundMedia.forEach((media) => media.pause());
      }
      playMusic();
    }
  });

  function resumeAfterForeground() {
    if (!onCover && wantsMusic && player.dataset.trilhaState === 'interrupted' && !foregroundPlaying()) {
      playMusic();
    }
  }

  document.addEventListener('caderno:voz-gravando', ({ detail }) => {
    recordingVoice = detail.active;
    if (recordingVoice && currentTrack && wantsMusic) {
      pauseMusic();
      showState('interrupted');
    }
    if (!recordingVoice) resumeAfterForeground();
  });

  foregroundMedia.forEach((media) => {
    media.addEventListener('play', () => {
      if (!currentTrack || !wantsMusic) return;
      pauseMusic();
      showState('interrupted');
    });
    ['pause', 'ended', 'error'].forEach((event) => media.addEventListener(event, resumeAfterForeground));
  });
  music.addEventListener('playing', () => {
    if (music.paused) return;
    if (previewTrack) {
      coverStatus.textContent = 'Ouvindo o começo de ' + titles.get(previewTrack).title + '.';
    } else if (wantsMusic) {
      showState('playing');
    }
  });
  music.addEventListener('timeupdate', () => {
    if (!previewTrack || music.paused || music.currentTime < previewDuration) return;
    pauseMusic();
    coverStatus.textContent = 'Abra o álbum para continuar a ouvir.';
  });
  music.addEventListener('waiting', () => {
    if (!music.paused && wantsMusic) showState('loading');
  });
  music.addEventListener('pause', () => {
    if (previewTrack || !music.paused || music.ended || music.error) return;
    if (player.dataset.trilhaState !== 'interrupted' && player.dataset.trilhaState !== 'ended') {
      showState('paused');
    }
  });
  music.addEventListener('ended', () => {
    wantsMusic = false;
    showState('ended');
  });
  music.addEventListener('error', () => {
    if (previewTrack) {
      coverStatus.textContent = 'Não foi possível ouvir a prévia. Abra o álbum para tentar de novo.';
      return;
    }
    if (!currentTrack) return;
    wantsMusic = false;
    showState('error');
  });
})();
