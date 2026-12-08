(() => {
  const body = document.body;
  const header = document.querySelector('.topbar');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  const progressBar = document.getElementById('scroll-progress-bar');
  const year = document.getElementById('year');
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = lightbox.querySelector('img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const prevButton = lightbox.querySelector('.lightbox-prev');
  const nextButton = lightbox.querySelector('.lightbox-next');
  const closeButton = lightbox.querySelector('.lightbox-close');
  const galleryCards = [...document.querySelectorAll('.gallery-card')];
  const filters = [...document.querySelectorAll('.filter-button')];
  let currentIndex = -1;
  let previousFocus = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let visibleCards = galleryCards;

  if (year) year.textContent = new Date().getFullYear();

  function closeMenu() {
    if (!toggle || !nav) return;
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Otwórz menu');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Zamknij menu' : 'Otwórz menu');
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('click', event => {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  let scrollQueued = false;
  function updateScrollUI() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar) progressBar.style.width = `${scrollable > 0 ? (scrollTop / scrollable) * 100 : 0}%`;
    if (header) header.classList.toggle('is-scrolled', scrollTop > 12);
    scrollQueued = false;
  }
  window.addEventListener('scroll', () => {
    if (!scrollQueued) {
      window.requestAnimationFrame(updateScrollUI);
      scrollQueued = true;
    }
  }, { passive: true });
  updateScrollUI();

  // Delikatne ujawnianie sekcji. Bez IntersectionObserver treść pozostaje widoczna.
  const revealTargets = document.querySelectorAll('.intro-grid, .stats-row, .history-grid, .timeline, .modern-card, .security-note, .green-grid, .map-heading, .map-open, .gallery-heading, .project-panel');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    revealTargets.forEach(element => element.classList.add('js-reveal'));
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealTargets.forEach(element => revealObserver.observe(element));
  }

  // Aktywna pozycja menu zgodnie z sekcją widoczną na ekranie.
  const navLinks = [...document.querySelectorAll('.nav a')];
  const navSections = navLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && navSections.length) {
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(link => {
          const active = link.getAttribute('href') === `#${entry.target.id}`;
          link.classList.toggle('is-active', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-32% 0px -58% 0px' });
    navSections.forEach(section => sectionObserver.observe(section));
  }

  function getVisibleCards() {
    return galleryCards.filter(card => !card.classList.contains('is-hidden'));
  }

  function updateLightbox(index) {
    visibleCards = getVisibleCards();
    if (!visibleCards.length) return;
    currentIndex = (index + visibleCards.length) % visibleCards.length;
    const card = visibleCards[currentIndex];
    const image = card.querySelector('img');
    lightboxImage.src = card.dataset.full;
    lightboxImage.alt = image ? image.alt : '';
    lightboxCaption.textContent = card.dataset.caption || (image ? image.alt : 'Osiedle Piastowskie');
    lightboxCounter.textContent = `${currentIndex + 1} / ${visibleCards.length}`;
    prevButton.hidden = visibleCards.length < 2;
    nextButton.hidden = visibleCards.length < 2;
  }

  function openLightbox(index) {
    previousFocus = document.activeElement;
    updateLightbox(index);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    body.classList.add('no-scroll');
    closeButton.focus();
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    body.classList.remove('no-scroll');
    lightboxImage.src = '';
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }

  galleryCards.forEach((card, index) => {
    card.addEventListener('click', () => {
      const currentlyVisible = getVisibleCards();
      openLightbox(currentlyVisible.indexOf(card));
    });
  });

  document.querySelectorAll('[data-map-open]').forEach(button => {
    button.addEventListener('click', () => {
      previousFocus = document.activeElement;
      lightboxImage.src = 'assets/images/mapa-osiedla.webp';
      lightboxImage.alt = 'Stylizowana mapa Osiedla Piastowskiego w Cieszynie';
      lightboxCaption.textContent = 'Autorska, stylizowana mapa Osiedla Piastowskiego';
      lightboxCounter.textContent = 'MAPA OSIEDLA';
      currentIndex = -1;
      prevButton.hidden = true;
      nextButton.hidden = true;
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
      body.classList.add('no-scroll');
      closeButton.focus();
    });
  });

  function moveLightbox(direction) {
    if (currentIndex < 0) return;
    updateLightbox(currentIndex + direction);
  }
  closeButton.addEventListener('click', closeLightbox);
  prevButton.addEventListener('click', () => moveLightbox(-1));
  nextButton.addEventListener('click', () => moveLightbox(1));
  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', event => {
    if (!lightbox.classList.contains('open')) return;
    if (event.key === 'Escape') closeLightbox();
    if (event.key === 'ArrowLeft') moveLightbox(-1);
    if (event.key === 'ArrowRight') moveLightbox(1);
    if (event.key === 'Tab') {
      const focusables = [closeButton, prevButton, nextButton].filter(button => !button.hidden);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  });
  lightbox.addEventListener('touchstart', event => {
    touchStartX = event.changedTouches[0].screenX;
    touchStartY = event.changedTouches[0].screenY;
  }, { passive: true });
  lightbox.addEventListener('touchend', event => {
    const deltaX = event.changedTouches[0].screenX - touchStartX;
    const deltaY = event.changedTouches[0].screenY - touchStartY;
    if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY) && currentIndex >= 0) moveLightbox(deltaX < 0 ? 1 : -1);
  }, { passive: true });

  // Kategorie galerii. Licznik odzwierciedla aktualnie widoczne fotografie.
  const count = document.getElementById('gallery-count');
  filters.forEach(filter => {
    filter.addEventListener('click', () => {
      const selected = filter.dataset.filter;
      filters.forEach(button => {
        const active = button === filter;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      galleryCards.forEach(card => {
        const show = selected === 'all' || card.dataset.category === selected;
        card.classList.toggle('is-hidden', !show);
        card.setAttribute('aria-hidden', String(!show));
        card.tabIndex = show ? 0 : -1;
      });
      const visibleCount = getVisibleCards().length;
      if (count) count.textContent = `${visibleCount} ${visibleCount === 1 ? 'zdjęcie' : visibleCount < 5 ? 'zdjęcia' : 'zdjęć'}`;
    });
  });
})();
