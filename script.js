import initParticles from './Particles.js';
import initAnimeField from './AnimeField.js';
import { initAllSpotlights, initSpotlightCard } from './SpotlightCard.js';
import initDecryptedText from './DecryptedText.js';
import initCustomCursor from './Cursor.js';
import initLiveGitHub from './LiveGitHub.js';

// 1. Sakura Tree Opening Animation -> slow 1.5s transition into the page
const curtain = document.getElementById('intro-curtain');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const INTRO_HOLD_MS = 850;
const INTRO_TRANSITION_MS = 1500;
let introStarted = false;

const startExperience = () => {
  if (introStarted) return;
  introStarted = true;
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  if (curtain) {
    if (prefersReducedMotion) {
      curtain.style.display = 'none';
      return;
    }
    curtain.classList.add('is-done');
    window.setTimeout(() => {
      curtain.style.display = 'none';
    }, INTRO_TRANSITION_MS + 80);
  }
};

if (prefersReducedMotion) {
  startExperience();
} else {
  const holdTimer = window.setTimeout(startExperience, INTRO_HOLD_MS);
  if (curtain) {
    curtain.addEventListener(
      'click',
      () => {
        window.clearTimeout(holdTimer);
        startExperience();
      },
      { once: true }
    );
  }
}

// 2. Ambient Sakura Motion Layers & Live GitHub Telemetry
initCustomCursor();
const animeField = initAnimeField(document.getElementById('anime-canvas'));
initLiveGitHub();

const petalToggle = document.getElementById('petal-toggle');
if (petalToggle) {
  if (!animeField) {
    petalToggle.textContent = 'Petals: Off';
    petalToggle.disabled = true;
    petalToggle.setAttribute('aria-pressed', 'true');
  } else {
    let petalsPaused = false;
    petalToggle.addEventListener('click', () => {
      petalsPaused = !petalsPaused;
      animeField.setPaused(petalsPaused);
      petalToggle.textContent = petalsPaused ? 'Petals: Off' : 'Petals: On';
      petalToggle.setAttribute('aria-pressed', String(petalsPaused));
    });
  }
}

const particlesContainer = document.getElementById('particles-bg');
if (particlesContainer) {
  initParticles(particlesContainer, {
    particleColors: ['#ffffff', '#e6c6ca', '#b84a68'],
    particleCount: 84,
    particleSpread: 11,
    speed: 0.06,
    particleBaseSize: 54,
    moveParticlesOnHover: true,
    alphaParticles: true,
    disableRotation: false
  });
}

// 3. Spotlight & Subtle Text Reveal
initAllSpotlights('.custom-spotlight-card', {
  spotlightColor: 'rgba(219, 174, 179, 0.24)',
  radius: 280
});

const heroScramble = document.getElementById('hero-scramble');
if (heroScramble && !prefersReducedMotion) {
  initDecryptedText(heroScramble, {
    text: '"CLI tools, automation engines & bespoke Linux workflows."',
    speed: 24,
    maxIterations: 14,
    animateOn: 'view',
    revealDirection: 'start',
    characters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_-[]'
  });
}

// 4. Footer Year
const yearEl = document.getElementById('current-year');
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// 5. Scroll Progress Rail, Header Context Switch & Active Section Tab Sync
const railFill = document.getElementById('scroll-rail-fill');
const header = document.getElementById('site-header');
const navLinks = Array.from(document.querySelectorAll('.site-nav .nav-link'));
const sectionEntries = navLinks
  .map((link) => {
    const href = link.getAttribute('href');
    const el = href ? document.querySelector(href) : null;
    return el ? { href, el, link } : null;
  })
  .filter(Boolean);

const updateActiveNavTab = (scrollTop) => {
  if (sectionEntries.length === 0) return;
  const marker = scrollTop + 140;
  let current = null;

  for (const entry of sectionEntries) {
    const top = entry.el.getBoundingClientRect().top + scrollTop;
    if (top <= marker) {
      current = entry.href;
    }
  }

  navLinks.forEach((link) => {
    link.classList.toggle('is-active', current !== null && link.getAttribute('href') === current);
  });
};

const updateScrollIndicators = () => {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const pct = maxScroll > 0 ? Math.min(100, (scrollTop / maxScroll) * 100) : 0;

  if (railFill) {
    railFill.style.width = `${pct.toFixed(2)}%`;
  }
  if (header) {
    header.classList.toggle('is-scrolled', scrollTop > 180);
  }
  updateActiveNavTab(scrollTop);
};

window.addEventListener('scroll', updateScrollIndicators, { passive: true });
window.addEventListener('resize', updateScrollIndicators, { passive: true });
updateScrollIndicators();

// 6. Mobile Navigation Menu
const menuToggle = document.getElementById('menu-toggle');
const mobileNav = document.getElementById('mobile-nav');

if (menuToggle && mobileNav) {
  menuToggle.addEventListener('click', () => {
    const isOpen = mobileNav.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// 7. Reveal Observer
const revealItems = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);

revealItems.forEach((item, index) => {
  item.style.transitionDelay = `${(index % 4) * 55}ms`;
  revealObserver.observe(item);
});

// 8. Project Category Filter + Live Header Search (reactive to dynamic GitHub repos)
const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
const matchCountEl = document.getElementById('projects-match-count');
const emptyStateEl = document.getElementById('projects-empty');
const emptyQueryEl = document.getElementById('projects-empty-query');
const searchForm = document.getElementById('header-search-form');
const searchInput = document.getElementById('project-search');
const clearSearchBtn = document.getElementById('clear-search-btn');

const getProjectCards = () => Array.from(document.querySelectorAll('.project-card'));

let activeCategory = 'all';
let searchQuery = '';

const updateFilterCounts = () => {
  const cards = getProjectCards();
  filterButtons.forEach((btn) => {
    const cat = btn.dataset.filter || 'all';
    const countEl = btn.querySelector('.filter-count');
    if (!countEl) return;
    const count =
      cat === 'all' ? cards.length : cards.filter((c) => c.dataset.category === cat).length;
    countEl.textContent = String(count).padStart(2, '0');
  });
};

const applyProjectFilters = (replayAnimation = false) => {
  const cards = getProjectCards();
  const query = searchQuery.trim().toLowerCase();
  const visibleCards = [];

  cards.forEach((card) => {
    const categoryMatch = activeCategory === 'all' || card.dataset.category === activeCategory;
    const text = (card.textContent || '').toLowerCase();
    const queryMatch = !query || text.includes(query);
    const matches = categoryMatch && queryMatch;

    card.classList.remove('anime-enter', 'is-grid-span');
    if (matches) {
      card.classList.remove('is-hidden');
      card.classList.add('visible');
      if (replayAnimation) {
        card.style.animationDelay = `${visibleCards.length * 40}ms`;
        void card.offsetWidth;
        card.classList.add('anime-enter');
      }
      visibleCards.push(card);
    } else {
      card.classList.add('is-hidden');
    }
  });

  // Close the 2-column hairline grid cleanly when visible card count is odd
  if (visibleCards.length > 0 && visibleCards.length % 2 === 1) {
    visibleCards[visibleCards.length - 1].classList.add('is-grid-span');
  }

  if (matchCountEl) {
    matchCountEl.textContent = `Showing ${visibleCards.length} of ${cards.length}`;
  }

  if (emptyStateEl) {
    const isEmpty = visibleCards.length === 0;
    emptyStateEl.hidden = !isEmpty;
    if (emptyQueryEl) {
      emptyQueryEl.textContent = query ? `"${searchQuery.trim()}"` : 'this filter';
    }
  }
};

updateFilterCounts();
applyProjectFilters(false);

const selectCategory = (category, replay = true) => {
  activeCategory = category;
  filterButtons.forEach((btn) => {
    const active = btn.dataset.filter === category;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  applyProjectFilters(replay);
};

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectCategory(btn.dataset.filter || 'all', true);
  });
});

document.querySelectorAll('[data-quick-filter]').forEach((link) => {
  link.addEventListener('click', () => {
    const targetCat = link.dataset.quickFilter;
    if (targetCat) {
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      selectCategory(targetCat, true);
    }
  });
});

if (searchInput) {
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    applyProjectFilters(false);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchInput.value) {
      searchInput.value = '';
      searchQuery = '';
      applyProjectFilters(false);
    }
  });
}

if (searchForm) {
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (searchInput) {
      searchQuery = searchInput.value;
      applyProjectFilters(true);
    }
    const projectsSec = document.getElementById('projects');
    if (projectsSec) {
      projectsSec.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  });
}

if (clearSearchBtn) {
  clearSearchBtn.addEventListener('click', () => {
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    selectCategory('all', true);
  });
}

// 9. About Share / Copy Link Button
const shareBtn = document.getElementById('share-btn');
const shareBtnLabel = document.getElementById('share-btn-label');

if (shareBtn && shareBtnLabel) {
  let resetTimer = null;
  shareBtn.addEventListener('click', async () => {
    const shareUrl = window.location.href;
    let copied = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const temp = document.createElement('textarea');
        temp.value = shareUrl;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        copied = document.execCommand('copy');
        document.body.removeChild(temp);
      } catch {
        copied = false;
      }
    }

    shareBtnLabel.textContent = copied ? 'Copied!' : 'Copy URL';
    if (resetTimer) window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      shareBtnLabel.textContent = 'Share';
    }, 1800);
  });
}

// 10. Floating Bottom Featured-Project Dock (mirrors reference.avif & reference2.avif)
const dock = document.getElementById('bottom-dock');
const dockRestore = document.getElementById('dock-restore');
const dockClose = document.getElementById('dock-close');
const dockTitle = document.getElementById('dock-title');
const dockSubtitle = document.getElementById('dock-subtitle');
const dockJumpBtn = document.getElementById('dock-jump-btn');
const dockPrev = document.getElementById('dock-prev');
const dockPlay = document.getElementById('dock-play');
const dockNext = document.getElementById('dock-next');
const dockIndex = document.getElementById('dock-index');
const dockRemaining = document.getElementById('dock-remaining');
const dockScrubber = document.getElementById('dock-scrubber');
const dockTrackFill = document.getElementById('dock-track-fill');
const dockScrubberDot = document.getElementById('dock-scrubber-dot');
const dockRepoLink = document.getElementById('dock-repo-link');

const buildShowcaseItems = () =>
  getProjectCards().map((card, i) => {
    const titleEl = card.querySelector('h3');
    const metaEl = card.querySelector('.index');
    const langEl = card.querySelector('.project-lang');
    const linkEl = card.querySelector('.project-link');
    const tagText = langEl ? langEl.textContent.replace(/^Primary:\s*/i, '').trim() : '';
    const typeText = metaEl
      ? metaEl.textContent.replace(/^\d+\s*\/\s*/, '').replace(/\s*Fork\s*$/i, '').trim()
      : '';
    return {
      card,
      index: i,
      title: titleEl ? titleEl.textContent.trim() : `Project ${i + 1}`,
      subtitle: [tagText, typeText].filter(Boolean).join(' · ') || 'Open-Source Build',
      href: linkEl ? linkEl.href : 'https://github.com/Dexorto1'
    };
  });

let showcaseItems = buildShowcaseItems();

if (dock && showcaseItems.length > 0) {
  let currentDockIdx = 0;
  let cycleTimer = null;
  let isPlaying = false;

  const formatTwo = (n) => String(n).padStart(2, '0');

  const renderDock = (highlightCard = false) => {
    if (showcaseItems.length === 0) return;
    currentDockIdx = Math.min(currentDockIdx, showcaseItems.length - 1);
    const item = showcaseItems[currentDockIdx];
    const total = showcaseItems.length;
    const pct = total > 0 ? ((currentDockIdx + 1) / total) * 100 : 100;

    if (dockTitle) dockTitle.textContent = item.title;
    if (dockSubtitle) dockSubtitle.textContent = item.subtitle;
    if (dockIndex) dockIndex.textContent = `${formatTwo(currentDockIdx + 1)}/${formatTwo(total)}`;
    if (dockRemaining) dockRemaining.textContent = `-${formatTwo(Math.max(0, total - 1 - currentDockIdx))}`;
    if (dockTrackFill) dockTrackFill.style.width = `${pct.toFixed(2)}%`;
    if (dockScrubberDot) dockScrubberDot.style.left = `${pct.toFixed(2)}%`;
    if (dockScrubber) {
      dockScrubber.setAttribute('aria-valuemax', String(total));
      dockScrubber.setAttribute('aria-valuenow', String(currentDockIdx + 1));
      dockScrubber.setAttribute('aria-valuetext', `${item.title} (${currentDockIdx + 1} of ${total})`);
    }
    if (dockRepoLink) dockRepoLink.href = item.href;

    showcaseItems.forEach((entry, idx) => {
      entry.card.classList.toggle('is-dock-current', highlightCard && idx === currentDockIdx);
    });
  };

  const stopCycle = () => {
    isPlaying = false;
    if (cycleTimer !== null) {
      window.clearInterval(cycleTimer);
      cycleTimer = null;
    }
    if (dockPlay) {
      dockPlay.classList.remove('is-playing');
      dockPlay.setAttribute('aria-pressed', 'false');
    }
  };

  const startCycle = () => {
    stopCycle();
    isPlaying = true;
    if (dockPlay) {
      dockPlay.classList.add('is-playing');
      dockPlay.setAttribute('aria-pressed', 'true');
    }
    cycleTimer = window.setInterval(() => {
      currentDockIdx = (currentDockIdx + 1) % showcaseItems.length;
      renderDock(true);
    }, 3600);
  };

  const jumpToCurrentCard = () => {
    const item = showcaseItems[currentDockIdx];
    if (!item) return;
    if (item.card.classList.contains('is-hidden')) {
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      selectCategory('all', false);
    }
    renderDock(true);
    item.card.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center'
    });
  };

  renderDock(false);

  if (dockPrev) {
    dockPrev.addEventListener('click', () => {
      currentDockIdx = (currentDockIdx - 1 + showcaseItems.length) % showcaseItems.length;
      renderDock(true);
    });
  }

  if (dockNext) {
    dockNext.addEventListener('click', () => {
      currentDockIdx = (currentDockIdx + 1) % showcaseItems.length;
      renderDock(true);
    });
  }

  if (dockPlay) {
    dockPlay.addEventListener('click', () => {
      if (isPlaying) {
        stopCycle();
      } else {
        startCycle();
      }
    });
  }

  if (dockTitle) dockTitle.addEventListener('click', jumpToCurrentCard);
  if (dockJumpBtn) dockJumpBtn.addEventListener('click', jumpToCurrentCard);

  if (dockScrubber) {
    const scrubToEvent = (e) => {
      const rect = dockScrubber.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const nextIdx = Math.min(showcaseItems.length - 1, Math.floor(ratio * showcaseItems.length));
      currentDockIdx = nextIdx;
      renderDock(true);
    };

    dockScrubber.addEventListener('click', scrubToEvent);
    dockScrubber.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        currentDockIdx = (currentDockIdx + 1) % showcaseItems.length;
        renderDock(true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        currentDockIdx = (currentDockIdx - 1 + showcaseItems.length) % showcaseItems.length;
        renderDock(true);
      }
    });
  }

  // Event delegation so dynamically synced GitHub repo cards also load into the dock
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-load-dock]');
    if (!btn) return;
    const idx = Number(btn.dataset.loadDock);
    if (Number.isInteger(idx) && idx >= 0 && idx < showcaseItems.length) {
      currentDockIdx = idx;
      if (dock.hidden) {
        dock.hidden = false;
        if (dockRestore) dockRestore.hidden = true;
      }
      renderDock(true);
    }
  });

  window.addEventListener('dexorto:repos-updated', (e) => {
    const addedCards = e.detail?.addedCards || [];
    addedCards.forEach((card) => {
      initSpotlightCard(card, {
        spotlightColor: 'rgba(219, 174, 179, 0.24)',
        radius: 280
      });
    });
    updateFilterCounts();
    applyProjectFilters(false);
    showcaseItems = buildShowcaseItems();
    renderDock(false);
  });

  if (dockClose && dockRestore) {
    dockClose.addEventListener('click', () => {
      stopCycle();
      dock.hidden = true;
      dockRestore.hidden = false;
    });

    dockRestore.addEventListener('click', () => {
      dock.hidden = false;
      dockRestore.hidden = true;
    });
  }
}

// 11. Contact Form & Rate Limiter (10s cooldown per message)
const MESSAGE_COOLDOWN_MS = 10 * 1000;
const RATE_LIMIT_KEY = 'contact_form_last_sent_at';

function checkClientRateLimit() {
  const now = Date.now();
  let lastSentAt = 0;
  try {
    lastSentAt = Number(localStorage.getItem(RATE_LIMIT_KEY) || '0');
  } catch {
    lastSentAt = 0;
  }

  if (Number.isFinite(lastSentAt) && lastSentAt > 0) {
    const elapsed = now - lastSentAt;
    if (elapsed < MESSAGE_COOLDOWN_MS) {
      const retryAfter = Math.max(1, Math.ceil((MESSAGE_COOLDOWN_MS - elapsed) / 1000));
      return { limited: true, retryAfter };
    }
  }
  return { limited: false };
}

function recordClientSubmission(cooldownMs = MESSAGE_COOLDOWN_MS) {
  try {
    const adjustedTimestamp = Date.now() - (MESSAGE_COOLDOWN_MS - cooldownMs);
    localStorage.setItem(RATE_LIMIT_KEY, String(adjustedTimestamp));
  } catch {}
}

const CONTACT_ENDPOINT = 'https://dexorto-contact.dexorto-website.workers.dev/contact';
const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');

if (contactForm && formStatus) {
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const rateCheck = checkClientRateLimit();
    if (rateCheck.limited) {
      formStatus.textContent = `Please wait ${rateCheck.retryAfter}s before sending another message.`;
      return;
    }

    const button = contactForm.querySelector('button[type="submit"]');
    button.disabled = true;
    formStatus.textContent = 'Sending transmission…';
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get('Retry-After')) || 10;
          recordClientSubmission(retryAfter * 1000);
          formStatus.textContent =
            data.error || `Please wait ${retryAfter}s before sending another message.`;
          return;
        }
        throw new Error(data.error || 'Submission failed');
      }
      recordClientSubmission();
      contactForm.reset();
      formStatus.textContent = 'Message sent — thank you! (10s cooldown active)';
    } catch (err) {
      formStatus.textContent = err.message || 'Could not send your message. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
}
