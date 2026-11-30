(() => {
  const recordButton = document.querySelector('#voz-gravar');
  const stopButton = document.querySelector('#voz-parar');
  const playButton = document.querySelector('#voz-ouvir');
  const playLabel = playButton?.querySelector('[data-voz-ouvir-rotulo]');
  const deck = document.querySelector('#gravador-fitas');
  const counter = document.querySelector('#voz-tempo');
  const preview = document.querySelector('#voz-previa');
  const download = document.querySelector('#voz-baixar');
  const status = document.querySelector('#voz-estado');
  if (!recordButton || !stopButton || !playLabel || !deck || !counter || !preview || !download || !status) return;

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    recordButton.disabled = true;
    deck.dataset.estado = 'indisponivel';
    status.textContent = 'O microfone não está disponível neste navegador. Você pode escrever a história no caderno.';
    return;
  }

  const formats = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const extensions = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };
  const mimeType = formats.find((format) => MediaRecorder.isTypeSupported?.(format));
  const microphoneErrors = {
    NotAllowedError: 'O navegador não liberou o microfone. Confira a permissão e tente de novo.',
    NotFoundError: 'Nenhum microfone foi encontrado. Conecte um e tente de novo.',
    NotReadableError: 'Não foi possível usar o microfone. Confira se ele está disponível e tente de novo.',
  };
  const failedMessage = 'Não foi possível concluir a gravação. Tente de novo.';
  let session;
  let recordingUrl;
  let recordedDuration = 0;
  let tapePlaying = false;

  function writeCounter(seconds) {
    const time = Math.floor(seconds);
    counter.textContent = [Math.floor(time / 60), time % 60].map((part) => String(part).padStart(2, '0')).join(':');
  }

  function updateDeck() {
    const playbackEngaged = !preview.paused && !preview.ended;
    deck.dataset.estado = session?.phase ?? (tapePlaying ? 'reproduzindo' : recordingUrl ? 'gravada' : 'pronto');
    recordButton.disabled = Boolean(session);
    stopButton.disabled = session ? session.phase !== 'gravando' : !(playbackEngaged || (recordingUrl && preview.currentTime > 0));
    playButton.disabled = Boolean(session) || !recordingUrl;
    playLabel.textContent = playbackEngaged ? 'Pausar' : 'Ouvir';
    playButton.setAttribute('aria-label', playbackEngaged ? 'Pausar gravação' : 'Ouvir gravação');
  }

  function captureSeconds(capture) {
    return (performance.now() - capture.startedAt) / 1000;
  }

  function finishCapture(capture, message, saved = false) {
    if (session !== capture) return;
    session = undefined;
    clearInterval(capture.timer);
    capture.stream?.getTracks().forEach((track) => track.stop());
    download.hidden = !recordingUrl;
    writeCounter(recordingUrl ? (preview.currentTime || recordedDuration) : 0);
    updateDeck();
    status.textContent = message;
    if (capture.started) {
      document.dispatchEvent(new CustomEvent('caderno:voz-gravando', { detail: { active: false } }));
    }
    if (capture.returnFocus) (saved ? playButton : recordButton).focus({ preventScroll: true });
  }

  function saveCapture(capture) {
    if (session !== capture) return;
    const type = capture.recorder.mimeType || capture.chunks[0]?.type || mimeType || 'audio/webm';
    const clip = new Blob(capture.chunks, { type });
    if (!clip.size) {
      finishCapture(capture, 'A gravação ficou sem áudio. Tente de novo.');
      return;
    }

    const previousUrl = recordingUrl;
    recordingUrl = URL.createObjectURL(clip);
    recordedDuration = capture.duration ?? captureSeconds(capture);
    preview.src = recordingUrl;
    download.href = recordingUrl;
    download.download = 'historia-de-familia.' + (extensions[type.split(';')[0]] || 'webm');
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    finishCapture(capture, 'Gravação pronta. Você pode ouvir ou baixar.', true);
  }

  recordButton.addEventListener('click', async () => {
    if (session) return;
    const capture = { chunks: [], phase: 'solicitando' };
    preview.pause();
    tapePlaying = false;
    session = capture;
    updateDeck();
    status.textContent = 'Autorize o microfone quando o navegador pedir.';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== capture) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      capture.stream = stream;
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      capture.recorder = recorder;
      recorder.addEventListener('dataavailable', ({ data }) => { if (data.size) capture.chunks.push(data); });
      recorder.addEventListener('error', () => finishCapture(capture, failedMessage), { once: true });
      recorder.addEventListener('stop', () => saveCapture(capture), { once: true });
      recorder.start();
      capture.started = true;
      capture.startedAt = performance.now();
      capture.phase = 'gravando';

      download.hidden = true;
      writeCounter(0);
      capture.timer = setInterval(() => writeCounter(captureSeconds(capture)), 250);
      updateDeck();
      status.textContent = 'Gravando. Selecione Parar quando a história terminar.';
      document.dispatchEvent(new CustomEvent('caderno:voz-gravando', { detail: { active: true } }));
      document.querySelectorAll('main video, #audio-album').forEach((media) => media.pause());
      if (document.activeElement === document.body) stopButton.focus({ preventScroll: true });
    } catch (error) {
      finishCapture(capture, microphoneErrors[error.name] || failedMessage);
    }
  });

  stopButton.addEventListener('click', () => {
    if (session?.recorder?.state === 'recording') {
      session.returnFocus = document.activeElement === stopButton;
      session.duration = captureSeconds(session);
      session.phase = 'salvando';
      clearInterval(session.timer);
      updateDeck();
      status.textContent = 'Preparando sua gravação…';
      session.recorder.stop();
    } else if (!session && recordingUrl && (!preview.paused || preview.currentTime > 0)) {
      const returnFocus = document.activeElement === stopButton;
      preview.pause();
      tapePlaying = false;
      preview.currentTime = 0;
      writeCounter(0);
      updateDeck();
      status.textContent = 'A fita voltou ao início.';
      if (returnFocus) playButton.focus({ preventScroll: true });
    }
  });

  playButton.addEventListener('click', () => {
    if (session || !recordingUrl) return;
    if (preview.paused) {
      preview.play().catch((error) => {
        if (error.name !== 'AbortError') status.textContent = 'Não foi possível ouvir aqui. Você pode baixar a gravação.';
      });
    } else {
      preview.pause();
    }
  });
  preview.addEventListener('play', updateDeck);
  preview.addEventListener('playing', () => {
    tapePlaying = true;
    writeCounter(preview.currentTime);
    updateDeck();
    status.textContent = 'Ouvindo a gravação.';
  });
  preview.addEventListener('timeupdate', () => {
    if (!session) writeCounter(preview.currentTime);
  });
  preview.addEventListener('waiting', () => {
    tapePlaying = false;
    updateDeck();
  });
  preview.addEventListener('pause', () => {
    if (!preview.paused) return;
    tapePlaying = false;
    updateDeck();
    if (!session && !preview.ended && recordingUrl && preview.currentTime > 0) {
      status.textContent = 'Reprodução pausada. Aperte Ouvir para continuar.';
    }
  });
  preview.addEventListener('ended', () => {
    tapePlaying = false;
    updateDeck();
    status.textContent = 'Fim da gravação. Você pode ouvir de novo ou baixar.';
  });

  window.addEventListener('pagehide', (event) => {
    if (session) finishCapture(session, 'Pronto para gravar uma história.');
    if (!event.persisted && recordingUrl) URL.revokeObjectURL(recordingUrl);
  });
})();
