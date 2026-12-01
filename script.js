import initParticles from './Particles.js';
import initAnimeField from './AnimeField.js';
import { initAllSpotlights } from './SpotlightCard.js';
import initDecryptedText from './DecryptedText.js';
import initCustomCursor from './Cursor.js';
import initLiveGitHub from './LiveGitHub.js';

// 1. Anime Opening Curtain & Ready State
const curtain = document.getElementById('intro-curtain');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startExperience = () => {
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  if (curtain) {
    curtain.classList.add('is-done');
    window.setTimeout(() => {
      curtain.style.display = 'none';
    }, 800);
  }
};

if (prefersReducedMotion) {
  startExperience();
} else {
  window.setTimeout(startExperience, 380);
}

// 2. Ambient Motion Layers & Live GitHub Telemetry
initCustomCursor();
initAnimeField(document.getElementById('anime-canvas'));
initLiveGitHub();

const particlesContainer = document.getElementById('particles-bg');
if (particlesContainer) {
  initParticles(particlesContainer, {
    particleColors: ['#f5f7f5', '#245940', '#5c9476'],
    particleCount: 120,
    particleSpread: 11,
    speed: 0.08,
    particleBaseSize: 64,
    moveParticlesOnHover: true,
    alphaParticles: true,
    disableRotation: false
  });
}

// 3. Spotlight & Text Scramble Effects
initAllSpotlights('.custom-spotlight-card', {
  spotlightColor: 'rgba(36, 89, 64, 0.22)',
  radius: 300
});

const heroScramble = document.getElementById('hero-scramble');
if (heroScramble && !prefersReducedMotion) {
  initDecryptedText(heroScramble, {
    text: '"CLI tools, automation engines & bespoke Linux workflows."',
    speed: 26,
    maxIterations: 16,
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

// 5. Scroll Progress Rail & Header Elevation
const railFill = document.getElementById('scroll-rail-fill');
const header = document.getElementById('site-header');

const updateScrollIndicators = () => {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const pct = maxScroll > 0 ? Math.min(100, (scrollTop / maxScroll) * 100) : 0;

  if (railFill) {
    railFill.style.width = `${pct.toFixed(2)}%`;
  }
  if (header) {
    header.classList.toggle('is-scrolled', scrollTop > 24);
  }
};

window.addEventListener('scroll', updateScrollIndicators, { passive: true });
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

// 7. Reveal Observer & Active Nav Section Sync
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
  { threshold: 0.12 }
);

revealItems.forEach((item, index) => {
  item.style.transitionDelay = `${(index % 4) * 70}ms`;
  revealObserver.observe(item);
});

const navLinks = document.querySelectorAll('.site-nav .nav-link');
const sectionTargets = Array.from(navLinks)
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

if (sectionTargets.length > 0) {
  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        navLinks.forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('href') === id);
        });
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );

  sectionTargets.forEach((sec) => navObserver.observe(sec));
}

// 8. Project Category Filter with Staggered Anime Re-entry
const filterButtons = document.querySelectorAll('.filter-btn');
const projectCards = document.querySelectorAll('.project-card');

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const selected = btn.dataset.filter;

    filterButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });

    let visibleIdx = 0;
    projectCards.forEach((card) => {
      const matches = selected === 'all' || card.dataset.category === selected;
      card.classList.remove('anime-enter');

      if (matches) {
        card.classList.remove('is-hidden');
        card.classList.add('visible');
        card.style.animationDelay = `${visibleIdx * 65}ms`;
        // Force reflow to replay entrance cleanly
        void card.offsetWidth;
        card.classList.add('anime-enter');
        visibleIdx++;
      } else {
        card.classList.add('is-hidden');
      }
    });
  });
});

// 9. Contact Form & Rate Limiter (15s cooldown per message)
const MESSAGE_COOLDOWN_MS = 15 * 1000;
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
          const retryAfter = Number(response.headers.get('Retry-After')) || 15;
          recordClientSubmission(retryAfter * 1000);
          formStatus.textContent =
            data.error || `Please wait ${retryAfter}s before sending another message.`;
          return;
        }
        throw new Error(data.error || 'Submission failed');
      }
      recordClientSubmission();
      contactForm.reset();
      formStatus.textContent = 'Message sent — thank you! (15s cooldown active)';
    } catch (err) {
      formStatus.textContent = err.message || 'Could not send your message. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
}
