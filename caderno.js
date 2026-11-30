(() => {
  const questions = {
    foto: [
      "Quem aparece nesta foto? O que você lembra daquele dia?",
      "Quem tirou esta foto? O que ficou fora do enquadramento?",
      "Qual foto você gostaria de mostrar a alguém mais novo da família?",
    ],
    amor: [
      "Como vocês se conheceram? O que você lembra do primeiro encontro?",
      "Você ainda guarda alguma carta ou bilhete de alguém querido?",
      "Quem te ensinou um jeito de demonstrar carinho que você ainda usa?",
    ],
    musica: [
      "Que música faz você lembrar de alguém? O que ela traz de volta?",
      "Qual música tocava quando a família se reunia?",
      "Qual foi o primeiro disco que você comprou ou ganhou?",
    ],
    lugar: [
      "Que lugar você gostaria de visitar de novo? Com quem?",
      "Como era a rua onde você cresceu?",
      "De que lugar da infância você lembra pelo cheiro ou pelo som?",
    ],
    sabores: [
      "Qual receita faz você lembrar da sua família? Quem costuma preparar?",
      "Que prato você aprendeu a fazer só de olhar alguém na cozinha?",
      "Que sabor você escolheria para lembrar de uma tarde em família?",
    ],
    trabalho: [
      "Qual foi seu primeiro trabalho? O que você lembra do primeiro dia?",
      "Quem te ensinou algo que você levou para a vida toda?",
      "Que objeto do seu trabalho daria assunto para uma história?",
    ],
    anos2000: [
      "Qual foto daquela época você teria guardado na câmera digital, num porta-retrato ou num CD gravado?",
      "Qual música você gravaria num CD para alguém naquela época?",
      "Que objeto daqueles anos a sua família ainda guarda?",
    ],
  };

  const id = (name) => document.getElementById(name);
  const form = id("caderno-form");
  const titleInput = id("lembranca-titulo");
  const personInput = id("lembranca-pessoa");
  const note = id("anotacao");
  const photoInput = id("lembranca-foto");
  const photoImage = id("lembranca-foto-imagem");
  const photoPreview = id("lembranca-foto-preview");
  const promptView = id("pergunta-atual");
  const status = id("estado-anotacao");
  const topicButtons = [...id("seletor-perguntas").querySelectorAll("button")];
  const list = id("caderno-lista");
  const rowTemplate = id("caderno-card-modelo");
  const key = "historias-de-vovo.caderno";
  const defaultStatus = "As páginas guardadas ficam neste navegador.";
  const imageData = /^data:image\/jpeg;base64,[a-z\d+/=]+$/i;
  let topic = "foto";
  let question = 0;
  let photo = "";
  let photoRequest = 0;
  let photoBusy = false;
  let activeId = null;
  let baseline;
  let pages = [];

  function readPages() {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.pages)) return saved.pages.filter((page) => typeof page?.id === "string");
    if (typeof saved?.text === "string" && saved.text.trim()) {
      return [{ id: "lembranca-original", text: saved.text, topic: saved.prompt }];
    }
    return [];
  }

  function editQuestion(nextTopic, index = 0) {
    topic = Object.hasOwn(questions, nextTopic) ? nextTopic : "foto";
    question = questions[topic][index] ? index : 0;
    promptView.textContent = questions[topic][question];
    topicButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.prompt === topic));
    });
  }

  function showPhoto(nextPhoto) {
    photo = imageData.test(nextPhoto ?? "") ? nextPhoto : "";
    photoPreview.hidden = !photo;
    if (photo) photoImage.src = photo;
    else photoImage.removeAttribute("src");
  }

  function readPage() {
    return {
      title: titleInput.value.trim(),
      person: personInput.value.trim(),
      text: note.value.trim(),
      topic,
      question,
      photo,
    };
  }

  function openPage(page) {
    photoRequest++;
    photoBusy = false;
    photoInput.value = "";
    activeId = page?.id ?? null;
    titleInput.value = page?.title ?? "";
    personInput.value = page?.person ?? "";
    note.value = page?.text ?? "";
    editQuestion(page?.topic, page?.question);
    showPhoto(page?.photo);
    baseline = JSON.stringify(readPage());
  }

  function pageTitle(page) {
    return page.title || "Lembrança sem título";
  }

  function hasContent(page) {
    return Boolean(page.title || page.person || page.text || page.photo);
  }

  function canChangePage() {
    const current = readPage();
    return (!photoBusy && (!hasContent(current) || JSON.stringify(current) === baseline)) ||
      window.confirm("Abrir outra página e deixar as mudanças sem guardar?");
  }

  function renderPages() {
    list.replaceChildren();
    list.hidden = !pages.length;
    id("caderno-vazio").hidden = Boolean(pages.length);
    pages.forEach((page) => {
      const row = rowTemplate.content.firstElementChild.cloneNode(true);
      row.querySelector(".caderno-card-titulo").textContent = pageTitle(page);
      row.querySelector(".caderno-card-meta").textContent = [
        page.person && "Com " + page.person,
        imageData.test(page.photo ?? "") && "Com foto",
      ].filter(Boolean).join(" · ");
      const edit = row.querySelector("[data-caderno-editar]");
      edit.setAttribute("aria-label", "Abrir página " + pageTitle(page));
      edit.addEventListener("click", () => {
        if (!canChangePage()) return;
        openPage(page);
        status.textContent = "Página aberta para edição.";
        titleInput.focus();
      });
      const remove = row.querySelector("[data-caderno-remover]");
      remove.setAttribute("aria-label", "Remover página " + pageTitle(page));
      remove.addEventListener("click", () => {
        if (!window.confirm("Remover esta lembrança do caderno?")) return;
        if (saveToBrowser((stored) => stored.filter((item) => item.id !== page.id))) {
          if (activeId === page.id) openPage();
          status.textContent = "Página removida do caderno.";
          id("nova-lembranca").focus();
        }
      });
      list.append(row);
    });
  }

  function saveToBrowser(update) {
    try {
      const saved = update(readPages());
      localStorage.setItem(key, JSON.stringify({ version: 2, pages: saved }));
      pages = saved;
      renderPages();
      return true;
    } catch {
      status.textContent = "Não foi possível guardar no navegador. Baixe a página para ficar com ela.";
      return false;
    }
  }

  function availablePage() {
    if (photoBusy) {
      status.textContent = "Aguarde a foto aparecer na página.";
      return null;
    }
    const page = readPage();
    if (hasContent(page)) return page;
    status.textContent = "Escreva algo ou escolha uma foto para esta página.";
    note.focus();
    return null;
  }

  function download(content, type, filename) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function createPhoto(file) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    return image.decode().then(() => {
      const scale = Math.min(1, 900 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const brush = canvas.getContext("2d", { alpha: false });
      brush.fillStyle = "#fff9ed";
      brush.fillRect(0, 0, canvas.width, canvas.height);
      brush.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", .82);
    }).finally(() => URL.revokeObjectURL(url));
  }

  function makeAlbumPage(page) {
    const output = document.implementation.createHTMLDocument(pageTitle(page));
    output.documentElement.lang = "pt-BR";
    const meta = output.createElement("meta");
    meta.charset = "utf-8";
    output.head.prepend(meta);
    const viewport = output.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    const style = output.createElement("style");
    style.textContent = "body{margin:0;background:#dac3cf;color:#3b252f;font:1rem/1.6 Georgia,serif;padding:clamp(1rem,5vw,3rem)}main{max-width:44rem;margin:auto;background:#fff6e4;border:1px solid #b98f7f;padding:clamp(1.25rem,5vw,3rem);box-shadow:.35rem .45rem 0 #b88d91}h1{font-size:clamp(1.7rem,6vw,3rem);line-height:1.1}img{display:block;max-width:100%;height:auto;margin:1.5rem auto 0;border:.4rem solid #fffaf0;box-sizing:border-box;box-shadow:0 .2rem .6rem #5f34344d}blockquote{margin:1rem 0;padding-left:1rem;border-left:2px solid #9b6171;font-style:italic}.historia{white-space:pre-wrap;overflow-wrap:anywhere}p,h1{overflow-wrap:anywhere}@media print{body{padding:0;background:white}main{box-shadow:none;border:0}}";
    output.head.append(viewport, style);
    const main = output.createElement("main");
    const add = (tag, content) => {
      const node = output.createElement(tag);
      node.textContent = content;
      main.append(node);
      return node;
    };
    add("p", "Histórias de Vovó · Caderno de lembranças");
    add("h1", pageTitle(page));
    if (page.person) add("p", "Com " + page.person);
    add("blockquote", questions[page.topic][page.question]);
    if (page.text) add("p", page.text).className = "historia";
    if (page.photo) {
      const picture = output.createElement("img");
      picture.alt = "Fotografia da lembrança";
      picture.src = page.photo;
      main.append(picture);
    }
    output.body.append(main);
    return "<!doctype html>\n" + output.documentElement.outerHTML;
  }

  try { pages = readPages(); } catch { /* The caderno can still export a page. */ }
  openPage(pages[0]);
  renderPages();
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    try { pages = readPages(); renderPages(); } catch { /* Keep the current view. */ }
  });

  topicButtons.forEach((button) => button.addEventListener("click", () => {
    editQuestion(button.dataset.prompt);
    status.textContent = defaultStatus;
  }));
  id("outra-pergunta").addEventListener("click", () => {
    editQuestion(topic, (question + 1) % questions[topic].length);
    status.textContent = defaultStatus;
  });
  id("copiar-pergunta").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(promptView.textContent);
      status.textContent = "Pergunta copiada. Você já pode colar na sua conversa.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(promptView);
      selection.removeAllRanges();
      selection.addRange(range);
      if (document.execCommand("copy")) {
        selection.removeAllRanges();
        status.textContent = "Pergunta copiada. Você já pode colar na sua conversa.";
      } else {
        status.textContent = "A pergunta ficou selecionada para você copiar.";
      }
    }
  });
  form.addEventListener("input", (event) => {
    if (event.target !== photoInput) status.textContent = defaultStatus;
  });
  photoInput.addEventListener("change", async () => {
    const [file] = photoInput.files;
    if (!file) return;
    photoInput.value = "";
    const request = ++photoRequest;
    photoBusy = false;
    if (!/^(image\/(jpeg|png|webp|gif))$/i.test(file.type) || file.size > 15 * 1024 * 1024) {
      status.textContent = "Escolha uma foto JPG, PNG, WebP ou GIF de até 15 MB.";
      return;
    }
    photoBusy = true;
    status.textContent = "Preparando a foto…";
    try {
      const resized = await createPhoto(file);
      if (request !== photoRequest) return;
      showPhoto(resized);
      status.textContent = "Foto colocada na página.";
    } catch {
      if (request === photoRequest) status.textContent = "Não foi possível abrir esta foto. Experimente outra.";
    } finally {
      if (request === photoRequest) photoBusy = false;
    }
  });
  id("remover-foto").addEventListener("click", () => {
    photoRequest++;
    photoBusy = false;
    showPhoto("");
    status.textContent = "Foto retirada desta página.";
    photoInput.focus();
  });
  id("nova-lembranca").addEventListener("click", () => {
    if (!canChangePage()) return;
    openPage();
    status.textContent = "Uma página nova para outra lembrança.";
    titleInput.focus();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const page = availablePage();
    if (!page) return;
    page.id = activeId ?? (crypto.randomUUID?.() || Math.random().toString(36).slice(2));
    if (saveToBrowser((stored) => [page, ...stored.filter((item) => item.id !== page.id)])) {
      activeId = page.id;
      baseline = JSON.stringify(readPage());
      status.textContent = "Página guardada neste navegador.";
    }
  });
  id("baixar-pagina").addEventListener("click", () => {
    const page = availablePage();
    if (!page) return;
    download(makeAlbumPage(page), "text/html;charset=utf-8", "minha-pagina-do-album.html");
    status.textContent = "Página pronta para baixar.";
  });
  id("baixar-anotacao").addEventListener("click", () => {
    const page = availablePage();
    if (!page) return;
    const text = [
      "Histórias de Vovó · Caderno de lembranças",
      pageTitle(page),
      page.person && "Com " + page.person,
      "",
      questions[page.topic][page.question],
      "",
      page.text,
      "",
    ].join("\r\n");
    download(text, "text/plain;charset=utf-8", "minha-historia-de-vovo.txt");
    status.textContent = "Anotação pronta para baixar.";
  });
})();
