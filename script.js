(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const menuToggle = $('.menu-toggle');
  const mainNav = $('#main-nav');
  const backToTop = $('#back-to-top');
  const progressBar = $('#scroll-progress-bar');
  const viewer = $('#image-viewer');
  const viewerStage = $('#viewer-stage');
  const viewerImage = $('#viewer-image');
  const viewerCaption = $('#viewer-caption');
  const viewerCounter = $('#viewer-counter');
  const galleryGrid = $('#gallery-grid');

  const viewerState = {
    open: false,
    items: [],
    index: -1,
    scale: 1,
    x: 0,
    y: 0,
    lastFocus: null,
    pointers: new Map(),
    gesture: null,
    pinch: null
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // Rok w stopce.
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Menu mobilne. Jedna para funkcji steruje otwieraniem i zamykaniem.
  const setMenu = (open) => {
    if (!menuToggle || !mainNav) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
    mainNav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
  };

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    $$('.nav a', mainNav).forEach((link) => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', (event) => {
      if (menuToggle.getAttribute('aria-expanded') === 'true' &&
          !mainNav.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
    });
  }

  // Aktywna pozycja menu, bez ręcznego liczenia pozycji elementów przy każdym scrollu.
  const navLinks = $$('.nav a[href^="#"]');
  const observedSections = navLinks
    .map((link) => $(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && observedSections.length) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          const active = link.getAttribute('href') === `#${entry.target.id}`;
          link.classList.toggle('is-active', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-25% 0px -62% 0px', threshold: 0 });
    observedSections.forEach((section) => sectionObserver.observe(section));
  }

  // Łagodne ujawnianie sekcji. Przy braku IntersectionObserver zawartość pozostaje widoczna.
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('js-ready');
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -35px 0px' });
    $$('.reveal').forEach((element) => revealObserver.observe(element));
  }

  // Lekki pasek postępu oraz przycisk powrotu. Aktualizacja maksymalnie raz na klatkę.
  let scrollQueued = false;
  const updateScrollUi = () => {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const progress = clamp((window.scrollY / maxScroll) * 100, 0, 100);
    if (progressBar) progressBar.style.width = `${progress}%`;
    if (backToTop) backToTop.classList.toggle('is-visible', window.scrollY > 500);
    scrollQueued = false;
  };
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateScrollUi);
  }, { passive: true });
  window.addEventListener('resize', updateScrollUi, { passive: true });
  updateScrollUi();
  if (backToTop) backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Filtrowanie galerii. Ukrywamy karty przez atrybut hidden, bez ich przebudowy.
  if (galleryGrid) {
    const filterButtons = $$('.filter-button');
    const allCards = $$('.gallery-card', galleryGrid);
    filterButtons.forEach((button) => {
      const filter = button.dataset.filter || 'all';
      const categories = (card) => (card.dataset.category || '').split(/\s+/).filter(Boolean);
      const count = allCards.filter((card) => filter === 'all' || categories(card).includes(filter)).length;
      const countNode = $('[data-filter-count]', button);
      if (countNode) countNode.textContent = String(count);
    });
    filterButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter || 'all';
        filterButtons.forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        let count = 0;
        $$('.gallery-card', galleryGrid).forEach((card) => {
          const categories = (card.dataset.category || '').split(/\s+/).filter(Boolean);
          const visible = filter === 'all' || categories.includes(filter);
          card.hidden = !visible;
          if (visible) count += 1;
        });
        const countLabel = $('#gallery-count');
        if (countLabel) countLabel.textContent = `${count} ${count === 1 ? 'materiał' : 'materiałów'}`;
      });
    });
  }

  // Podgląd zdjęć i mapy. Jedno okno i jeden zestaw listenerów dla wszystkich obrazów.
  const setTransform = () => {
    if (!viewerImage || !viewerStage) return;
    const stageW = viewerStage.clientWidth;
    const stageH = viewerStage.clientHeight;
    const imageW = viewerImage.offsetWidth || stageW;
    const imageH = viewerImage.offsetHeight || stageH;
    const maxX = Math.max(0, (imageW * viewerState.scale - stageW) / 2);
    const maxY = Math.max(0, (imageH * viewerState.scale - stageH) / 2);
    viewerState.x = clamp(viewerState.x, -maxX - 40, maxX + 40);
    viewerState.y = clamp(viewerState.y, -maxY - 40, maxY + 40);
    viewerImage.style.transform = `translate3d(${viewerState.x}px, ${viewerState.y}px, 0) scale(${viewerState.scale})`;
    viewerStage.classList.toggle('is-dragging', viewerState.pointers.size > 0 && viewerState.scale > 1);
  };

  const resetZoom = () => {
    viewerState.scale = 1;
    viewerState.x = 0;
    viewerState.y = 0;
    setTransform();
  };

  const zoomBy = (amount) => {
    viewerState.scale = clamp(viewerState.scale + amount, 1, 4.5);
    if (viewerState.scale === 1) {
      viewerState.x = 0;
      viewerState.y = 0;
    }
    setTransform();
  };

  const updateViewerContent = (imageUrl, caption, index, total) => {
    if (!viewerImage || !viewerCaption || !viewerCounter) return;
    resetZoom();
    viewerImage.onload = () => setTransform();
    viewerImage.onerror = () => {
      viewerCaption.textContent = 'Nie udało się wczytać zdjęcia';
      viewerImage.alt = 'Nie udało się wczytać zdjęcia';
    };
    viewerImage.alt = caption || 'Zdjęcie Osiedla Piastowskiego';
    viewerImage.src = imageUrl;
    viewerCaption.textContent = caption || 'Osiedle Piastowskie';
    viewerCounter.textContent = index >= 0 && total > 1 ? `${index + 1} / ${total}` : 'Podgląd';
    const hasNavigation = index >= 0 && total > 1;
    $$('[data-viewer-prev], [data-viewer-next]', viewer).forEach((button) => {
      button.hidden = !hasNavigation;
    });
  };

  const openViewer = (trigger) => {
    if (!viewer || !viewerImage || !trigger) return;
    const imageUrl = trigger.dataset.image;
    if (!imageUrl) return;

    viewerState.lastFocus = trigger;
    viewerState.items = trigger.classList.contains('gallery-card') && galleryGrid
      ? $$('.gallery-card:not([hidden])', galleryGrid)
      : [];
    viewerState.index = viewerState.items.indexOf(trigger);
    viewerState.open = true;
    viewerState.pointers.clear();
    viewerState.gesture = null;
    viewerState.pinch = null;

    updateViewerContent(imageUrl, trigger.dataset.caption || '', viewerState.index, viewerState.items.length);
    viewer.classList.add('is-open');
    viewer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('viewer-open');
    const closeButton = $('[data-viewer-close]', viewer);
    if (closeButton) closeButton.focus({ preventScroll: true });
  };

  const closeViewer = () => {
    if (!viewer || !viewerState.open) return;
    viewerState.open = false;
    viewer.classList.remove('is-open');
    viewer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('viewer-open');
    viewerState.pointers.clear();
    viewerState.gesture = null;
    viewerState.pinch = null;
    viewerImage.removeAttribute('src');
    if (viewerState.lastFocus && typeof viewerState.lastFocus.focus === 'function') {
      viewerState.lastFocus.focus({ preventScroll: true });
    }
  };

  const showViewerIndex = (nextIndex) => {
    if (!viewerState.items.length) return;
    const total = viewerState.items.length;
    viewerState.index = (nextIndex + total) % total;
    const item = viewerState.items[viewerState.index];
    updateViewerContent(item.dataset.image, item.dataset.caption || '', viewerState.index, total);
  };

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-viewer-open], .gallery-card');
    if (trigger) {
      event.preventDefault();
      openViewer(trigger);
      return;
    }
    if (event.target.closest('[data-viewer-close]')) closeViewer();
    if (event.target.closest('[data-zoom-in]')) zoomBy(.35);
    if (event.target.closest('[data-zoom-out]')) zoomBy(-.35);
    if (event.target.closest('[data-zoom-reset]')) resetZoom();
    if (event.target.closest('[data-viewer-prev]')) showViewerIndex(viewerState.index - 1);
    if (event.target.closest('[data-viewer-next]')) showViewerIndex(viewerState.index + 1);
  });

  // Powiększanie kółkiem myszy na desktopie.
  if (viewerStage) {
    viewerStage.addEventListener('wheel', (event) => {
      if (!viewerState.open) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? .2 : -.2);
    }, { passive: false });

    // Pointer Events obsługują mysz, dotyk i gest dwóch palców w jednym miejscu.
    viewerStage.addEventListener('pointerdown', (event) => {
      if (!viewerState.open) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      viewerStage.setPointerCapture?.(event.pointerId);
      viewerState.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      viewerState.gesture = {
        startX: event.clientX,
        startY: event.clientY,
        originX: viewerState.x,
        originY: viewerState.y,
        startScale: viewerState.scale
      };
      if (viewerState.pointers.size === 2) {
        const points = Array.from(viewerState.pointers.values());
        viewerState.pinch = {
          distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
          scale: viewerState.scale
        };
      }
    });

    viewerStage.addEventListener('pointermove', (event) => {
      if (!viewerState.open || !viewerState.pointers.has(event.pointerId)) return;
      viewerState.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (viewerState.pointers.size >= 2 && viewerState.pinch) {
        const points = Array.from(viewerState.pointers.values());
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        viewerState.scale = clamp(viewerState.pinch.scale * (distance / Math.max(1, viewerState.pinch.distance)), 1, 4.5);
        if (viewerState.scale === 1) { viewerState.x = 0; viewerState.y = 0; }
        setTransform();
      } else if (viewerState.scale > 1 && viewerState.gesture) {
        viewerState.x = viewerState.gesture.originX + event.clientX - viewerState.gesture.startX;
        viewerState.y = viewerState.gesture.originY + event.clientY - viewerState.gesture.startY;
        setTransform();
      }
    });

    const finishPointer = (event) => {
      if (!viewerState.pointers.has(event.pointerId)) return;
      const start = viewerState.gesture;
      const deltaX = start ? event.clientX - start.startX : 0;
      const deltaY = start ? event.clientY - start.startY : 0;
      viewerState.pointers.delete(event.pointerId);
      viewerState.pinch = null;
      viewerStage.classList.remove('is-dragging');
      if (viewerState.pointers.size === 1) {
        const remaining = Array.from(viewerState.pointers.values())[0];
        viewerState.gesture = { startX: remaining.x, startY: remaining.y, originX: viewerState.x, originY: viewerState.y, startScale: viewerState.scale };
      } else {
        viewerState.gesture = null;
      }
      if (viewerState.scale === 1 && Math.abs(deltaX) > 65 && Math.abs(deltaY) < 70 && viewerState.index >= 0) {
        showViewerIndex(viewerState.index + (deltaX < 0 ? 1 : -1));
      }
    };
    viewerStage.addEventListener('pointerup', finishPointer);
    viewerStage.addEventListener('pointercancel', finishPointer);
    viewerStage.addEventListener('lostpointercapture', finishPointer);
  }

  // Klawiatura dla podglądu zdjęć i menu.
  document.addEventListener('keydown', (event) => {
    if (viewerState.open) {
      if (event.key === 'Escape') { event.preventDefault(); closeViewer(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); showViewerIndex(viewerState.index + 1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); showViewerIndex(viewerState.index - 1); }
      else if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomBy(.25); }
      else if (event.key === '-') { event.preventDefault(); zoomBy(-.25); }
      return;
    }
    if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') setMenu(false);
  });

  // Przywróć poprawny układ transformacji po zmianie orientacji telefonu.
  window.addEventListener('resize', () => {
    if (viewerState.open) setTransform();
  }, { passive: true });
})();
