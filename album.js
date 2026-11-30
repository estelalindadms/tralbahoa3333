const photos = [
  {
    file: "album.jpg", width: 371, height: 207,
    alt: "Página de álbum antigo com o retrato de uma criança no colo em um jardim",
    title: "Uma criança no jardim",
    description: "A página guarda uma foto de alguém com uma criança no colo e um cachorro por perto. No álbum, a data anotada indica março de 1975.",
    question: "O que você lembra desse lugar?",
  },
  {
    file: "fusca.jpg", width: 372, height: 208,
    alt: "Mão sobre um álbum aberto na fotografia de um Fusca estacionado na rua",
    title: "O Fusca do avô",
    description: "Lucas reconhece o carro pelo relato da família. No vídeo, a foto do Fusca leva a conversa a outro carro, o Corcel, e a lembranças de férias.",
    question: "Qual viagem de família você ainda lembra em detalhes?",
  },
  {
    file: "teclado.jpg", width: 372, height: 208,
    alt: "Página do álbum com a fotografia de um homem diante de um teclado e de um microfone",
    title: "Um homem ao teclado",
    description: "Na hora de folhear esta página, a conversa chega aos parentes que tocavam bateria, teclado e baixo. Marilene lembra que talvez ainda tenha um microfone daqueles.",
    question: "Que música faz você lembrar de alguém?",
  },
  {
    file: "casal.jpg", width: 960, height: 1280,
    alt: "Retrato antigo de um homem de camisa clara com o braço no ombro de uma mulher de vestido escuro",
    title: "Um abraço no álbum",
    description: "Neste retrato enviado pela família, duas pessoas posam junto a um corrimão. A foto deixa uma boa pergunta para quem guarda as lembranças daquele dia.",
    question: "Quem aparece aqui? Quem estava do outro lado da câmera?",
  },
];

const clips = {
  1: {
    title: "Folheando o álbum",
    description: "Retratos avulsos e fotografias em preto e branco passam pelas mãos de quem folheia.",
  },
  2: {
    title: "O jardim, a música e o álbum",
    description: "O álbum passa pelo retrato no jardim e chega à foto do teclado.",
  },
  3: {
    title: "O Fusca do avô",
    description: "Um Fusca na rua aparece numa das páginas do álbum.",
  },
  4: {
    title: "Fotos sobre a mesa",
    description: "Depois de um momento na cozinha, o álbum se abre em fotos de grupo.",
  },
  5: {
    title: "Lembranças à beira-mar",
    description: "Entre as fotos soltas e o álbum, aparecem cenas junto ao mar.",
  },
  6: {
    title: "Retratos de família",
    description: "Um álbum menor guarda retratos individuais e em grupo.",
  },
};

const byId = (id) => document.getElementById(id);

function decorateHeading(heading, title = heading.textContent.trim()) {
  const accessible = document.createElement("span");
  accessible.className = "visually-hidden";
  accessible.textContent = title;

  const collage = document.createElement("span");
  collage.className = "paper-words";
  collage.setAttribute("aria-hidden", "true");
  title.normalize("NFC").split(/\s+/).forEach((word) => {
    const strip = document.createElement("span");
    strip.className = "paper-word";
    Array.from(word, (character) => {
      const cutout = document.createElement("span");
      cutout.className = /\p{L}/u.test(character) ? "paper-letter" : "paper-punctuation";
      cutout.textContent = character;
      return cutout;
    }).forEach((cutout) => strip.append(cutout));
    collage.append(strip);
  });
  heading.replaceChildren(accessible, collage);
}

document.querySelectorAll("[data-cutout]").forEach((heading) => decorateHeading(heading));

const mainPhoto = byId("foto-atual");
const albumPrint = document.querySelector(".album-print");
const lightbox = byId("foto-ampliada");
const previousPhoto = byId("foto-anterior");
const nextPhoto = byId("foto-proxima");
const thumbnailButtons = [...byId("seletor-fotos").querySelectorAll("button")];
let photoIndex = 0;
let photoTurn;

function showPhoto(index) {
  if (index < 0 || index >= photos.length || index === photoIndex) return;
  const turnAngle = index > photoIndex ? -49 : 49;
  photoIndex = index;
  const photo = photos[index];
  mainPhoto.src = "midia/" + photo.file;
  mainPhoto.alt = photo.alt;
  mainPhoto.width = photo.width;
  mainPhoto.height = photo.height;
  byId("foto-pagina").textContent = "Foto " + (index + 1) + " de " + photos.length;
  decorateHeading(byId("foto-titulo"), photo.title);
  byId("foto-descricao").textContent = photo.description;
  byId("foto-pergunta").textContent = photo.question;
  thumbnailButtons.forEach((button, buttonIndex) => {
    button.setAttribute("aria-pressed", String(buttonIndex === index));
  });
  previousPhoto.disabled = index === 0;
  nextPhoto.disabled = index === photos.length - 1;
  if (albumPrint.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    photoTurn?.cancel();
    photoTurn = albumPrint.animate([
      { transform: "rotateY(" + turnAngle + "deg) rotate(-2.5deg)", opacity: .52 },
      { transform: "rotateY(0deg) rotate(-2.5deg)", opacity: 1 },
    ], { duration: 400, easing: "cubic-bezier(.22,.7,.32,1)" });
  }
}

function showEnlargedPhoto(src, alt, title) {
  const enlarged = byId("foto-ampliada-img");
  enlarged.src = src;
  enlarged.alt = alt;
  byId("foto-ampliada-titulo").textContent = title;
  lightbox.showModal();
}

function openPhoto() {
  const photo = photos[photoIndex];
  showEnlargedPhoto("midia/" + photo.file, photo.alt, photo.title);
}

thumbnailButtons.forEach((button) => {
  button.addEventListener("click", () => showPhoto(Number(button.dataset.photo)));
});
document.querySelectorAll("[data-open-photo]").forEach((link) => {
  link.addEventListener("click", () => showPhoto(Number(link.dataset.openPhoto)));
});
document.querySelectorAll("[data-photo-lightbox]").forEach((button) => {
  const photo = button.querySelector("img");
  button.addEventListener("click", () => showEnlargedPhoto(photo.currentSrc || photo.src, photo.alt, button.dataset.photoLightbox));
});
previousPhoto.addEventListener("click", () => showPhoto(photoIndex - 1));
nextPhoto.addEventListener("click", () => showPhoto(photoIndex + 1));
byId("abrir-foto").addEventListener("click", openPhoto);
byId("ampliar-foto").addEventListener("click", openPhoto);
byId("fechar-foto").addEventListener("click", () => lightbox.close());
lightbox.addEventListener("click", (event) => {
  if (event.target !== lightbox) return;
  const bounds = lightbox.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) {
    lightbox.close();
  }
});

const video = byId("video-album");
const videoSource = video.querySelector("source");
const audio = byId("audio-album");
const videoButtons = [...byId("seletor-videos").querySelectorAll("button")];
videoButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const clipId = button.dataset.video;
    const clip = clips[clipId];
    video.pause();
    video.poster = "midia/video-" + clipId + ".jpg";
    videoSource.src = "midia/video-" + clipId + ".mp4";
    video.setAttribute("aria-label", "Assistir a " + clip.title);
    video.load();
    decorateHeading(byId("video-titulo"), clip.title);
    byId("video-descricao").textContent = clip.description;
    videoButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  });
});
const albumPlayers = [...document.querySelectorAll("main video"), audio, byId("voz-previa")];
albumPlayers.forEach((player) => {
  player.addEventListener("play", () => albumPlayers.forEach((other) => {
    if (other !== player) other.pause();
  }));
});

const audioButton = byId("controle-audio");
const audioStatus = byId("audio-estado");
const audioMessages = {
  loading: "Carregando o áudio…",
  playing: "Reproduzindo o áudio do Fusca.",
  paused: "Pausado. Toque no CD para continuar.",
  ended: "O áudio terminou. Toque no CD para ouvir de novo.",
  error: "Não foi possível tocar o áudio. Toque no CD para tentar de novo.",
};
let audioRequest = 0;

function showAudioState(state) {
  const action = state === "playing" || state === "loading" ? "Pausar" : "Reproduzir";
  audioButton.dataset.audioState = state;
  audioButton.setAttribute("aria-label", action + " o áudio do Fusca do avô");
  audioStatus.textContent = audioMessages[state];
}

audioButton.addEventListener("click", () => {
  const request = ++audioRequest;
  if (!audio.paused) {
    audio.pause();
    return;
  }
  if (audio.error) audio.load();
  showAudioState("loading");
  audio.play().catch((error) => {
    if (request === audioRequest && error.name !== "AbortError") showAudioState("error");
  });
});
audio.addEventListener("playing", () => { if (!audio.paused) showAudioState("playing"); });
audio.addEventListener("waiting", () => { if (!audio.paused) showAudioState("loading"); });
audio.addEventListener("pause", () => { if (audio.paused && !audio.ended && !audio.error) showAudioState("paused"); });
audio.addEventListener("ended", () => showAudioState("ended"));
audio.addEventListener("error", () => showAudioState("error"));
audio.controls = false;
audio.hidden = true;
audioButton.hidden = false;
audioStatus.hidden = false;
