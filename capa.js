(() => {
  const entrance = document.querySelector('#capa-do-album');
  const openButton = entrance?.querySelector('.capa-abrir');
  const front = entrance?.querySelector('.capa-miolo');
  const leaf = entrance?.querySelector('.capa-folha');
  const leafTitle = leaf?.querySelector('h2');
  const main = document.querySelector('main');
  if (!entrance || !openButton || !front || !main) return;

  const root = document.documentElement;
  const reopenButtons = document.querySelectorAll('[data-reopen-album]');
  const silentButton = entrance.querySelector('#trilha-sem-musica');
  const mobileOpenButton = entrance.querySelector('.trilha-abrir');
  const browseDiscs = entrance.querySelector('#trilha-ver');
  const lockedElements = new Set();
  let returnPosition;

  function firstDisc() {
    return entrance.querySelector('input[type="radio"]:checked') || entrance.querySelector('input[type="radio"]');
  }

  function focusDiscs() {
    const shelf = entrance.querySelector('#trilha-estante');
    shelf?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    firstDisc()?.focus({ preventScroll: true });
  }

  function showCover(event) {
    if (!entrance.hidden) return;
    const replacingDisc = event?.currentTarget?.id === 'trilha-trocar';
    returnPosition = replacingDisc ? window.scrollY : undefined;

    for (const element of document.body.children) {
      if (element !== entrance && !element.inert) {
        element.inert = true;
        lockedElements.add(element);
      }
    }

    entrance.setAttribute('role', 'dialog');
    entrance.setAttribute('aria-modal', 'true');
    root.classList.add('capa-visivel');
    entrance.hidden = false;
    entrance.scrollTop = 0;
    document.dispatchEvent(new CustomEvent('album:capa'));
    if (event?.currentTarget?.hasAttribute('data-focus-trilha')) {
      focusDiscs();
    } else {
      openButton.focus({ preventScroll: true });
    }
  }

  function finishOpening(moveToStart) {
    entrance.hidden = true;
    if (leaf) leaf.hidden = true;
    entrance.classList.remove('capa-saindo');
    root.classList.remove('capa-visivel');
    openButton.removeAttribute('aria-disabled');

    for (const element of lockedElements) element.inert = false;
    lockedElements.clear();

    if (!moveToStart) return;

    document.dispatchEvent(new CustomEvent('album:aberto'));
    window.scrollTo({ top: returnPosition ?? 0, left: 0, behavior: 'instant' });
    if (returnPosition !== undefined) {
      const playButton = document.querySelector('#trilha-player:not([hidden]) #trilha-tocar');
      if (playButton) {
        playButton.focus({ preventScroll: true });
        return;
      }
    }
    const target = (returnPosition === undefined && main.querySelector('h1')) || main;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
    target.focus({ preventScroll: true });
  }

  function openCover(mode) {
    if (entrance.hidden || entrance.classList.contains('capa-saindo')) return;
    document.dispatchEvent(new CustomEvent('album:abrindo', { detail: mode }));
    entrance.scrollTo({ top: 0, behavior: 'instant' });
    entrance.classList.add('capa-saindo');
    openButton.setAttribute('aria-disabled', 'true');
    if (leaf) leaf.hidden = false;
    leafTitle?.focus({ preventScroll: true });
    const opening = entrance.getAnimations?.().find((animation) => animation.animationName === 'capa-revelar');
    if (opening) {
      opening.finished.then(() => finishOpening(true), () => finishOpening(true));
    } else {
      finishOpening(true);
    }
  }

  front.addEventListener('click', () => openCover('disco'));
  browseDiscs?.addEventListener('click', (event) => {
    event.stopPropagation();
    focusDiscs();
  });
  mobileOpenButton?.addEventListener('click', () => openCover('disco'));
  silentButton?.addEventListener('click', () => openCover('silencio'));
  entrance.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      openCover('voltar');
    } else if (event.key === 'Tab') {
      const focusable = [openButton, browseDiscs, firstDisc(), mobileOpenButton, silentButton].filter((element) => element?.getClientRects().length);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  for (const button of reopenButtons) {
    button.hidden = false;
    button.addEventListener('click', showCover);
  }

  if (!window.location.hash || window.location.hash === '#capa-do-album') showCover();
})();
