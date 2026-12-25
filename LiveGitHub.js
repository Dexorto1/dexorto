const GITHUB_USER = 'Dexorto1';
const CACHE_KEY = 'dexorto_github_realtime_v2';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const ENDPOINTS = {
  user: `https://api.github.com/users/${GITHUB_USER}`,
  repos: `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=100`,
  contributions: `https://github-contributions-api.jogruber.de/v4/${GITHUB_USER}?y=last`
};

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), ...payload }));
  } catch {}
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export function summarizeContributions(contributions = []) {
  let total = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let currentStreak = 0;
  let running = 0;
  let peak = { date: '', count: 0 };

  for (const day of contributions) {
    const count = Number(day?.count) || 0;
    total += count;
    if (count > 0) {
      activeDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
      if (count > peak.count) {
        peak = { date: day.date, count };
      }
    } else {
      running = 0;
    }
  }

  // Current streak from the latest non-future date backwards
  for (let i = contributions.length - 1; i >= 0; i--) {
    const count = Number(contributions[i]?.count) || 0;
    if (count > 0) {
      currentStreak += 1;
    } else if (currentStreak > 0 || i < contributions.length - 2) {
      break;
    }
  }

  return { total, activeDays, longestStreak, currentStreak, peak };
}

export function computeLanguageBreakdown(repos = []) {
  const counts = new Map();
  let total = 0;
  for (const r of repos) {
    if (!r || r.fork || !r.language) continue;
    counts.set(r.language, (counts.get(r.language) || 0) + 1);
    total += 1;
  }
  if (total === 0) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([lang, count]) => ({
      lang,
      count,
      pct: Math.round((count / total) * 100)
    }));
}

function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function updateBannerStatus(modeLabel) {
  const bannerEl = document.getElementById('gh-banner-status');
  if (!bannerEl) return;

  bannerEl.textContent = '';
  const prefix =
    modeLabel === 'LIVE // SYNCED'
      ? 'Live GitHub telemetry synced directly from '
      : modeLabel === 'SYNCING...'
        ? 'Syncing cached telemetry with '
        : 'Showing cached snapshot — GitHub API unavailable for ';

  bannerEl.appendChild(document.createTextNode(prefix));
  const link = document.createElement('a');
  link.href = `https://github.com/${GITHUB_USER}`;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.textContent = `@${GITHUB_USER}`;
  bannerEl.appendChild(link);
}

function renderProfile(user, totalContributions, totalStars, modeLabel, ownRepoCount) {
  const avatarEl = document.getElementById('gh-avatar');
  if (avatarEl && user?.avatar_url) {
    const liveAvatarUrl = `${user.avatar_url}${user.avatar_url.includes('?') ? '&' : '?'}s=320`;
    if (avatarEl.src !== liveAvatarUrl) {
      avatarEl.src = liveAvatarUrl;
    }
  }

  const badgeEl = document.getElementById('gh-sync-badge');
  if (badgeEl) {
    badgeEl.textContent = modeLabel;
  }

  updateBannerStatus(modeLabel);

  const repoTotal = typeof ownRepoCount === 'number' && ownRepoCount > 0 ? ownRepoCount : user?.public_repos;

  const heroMetricEl = document.getElementById('gh-hero-stars');
  if (heroMetricEl) {
    const labelEl = heroMetricEl.nextElementSibling;
    if (typeof totalStars === 'number' && totalStars > 0) {
      heroMetricEl.textContent = String(totalStars).padStart(2, '0');
      if (labelEl) labelEl.textContent = 'STARS';
    } else if (typeof repoTotal === 'number') {
      heroMetricEl.textContent = String(repoTotal).padStart(2, '0');
      if (labelEl) labelEl.textContent = 'REPOS';
    }
  }

  const reposEl = document.getElementById('gh-repos');
  if (reposEl && typeof repoTotal === 'number') {
    reposEl.textContent = `${repoTotal} Public Repositories`;
  }

  const networkEl = document.getElementById('gh-network');
  if (networkEl && typeof user?.followers === 'number' && typeof user?.following === 'number') {
    networkEl.textContent = `${user.followers} Followers · ${user.following} Following`;
  }

  const contribEl = document.getElementById('gh-contrib-total');
  if (contribEl && typeof totalContributions === 'number') {
    contribEl.textContent = `${totalContributions} Contributions (1Y)`;
  }

  const starsEl = document.getElementById('gh-stars');
  if (starsEl && typeof totalStars === 'number') {
    starsEl.textContent = `${totalStars} GitHub Stars`;
  }
}

function inferRepoCategory(repo) {
  const hay = [
    repo.name || '',
    repo.description || '',
    repo.language || '',
    ...(Array.isArray(repo.topics) ? repo.topics : [])
  ]
    .join(' ')
    .toLowerCase();

  if (/(discord|selfbot|cloner|android|smali|music|portfolio|profile|readme)/.test(hay)) {
    return 'tooling';
  }
  if (/(kde|plasma|qml|hyprland|sway|linux|widget|plasmoid|lyric|manager|desktop|shell|bash|dotfile)/.test(hay)) {
    return 'linux';
  }
  if (/(ai|llm|agent|voice|scraper|automation|gemini|groq|mcp)/.test(hay)) {
    return 'ai';
  }
  return 'tooling';
}

function formatRepoMeta(repo) {
  const parts = [];
  if (repo.language) parts.push(repo.language);
  if (repo.stargazers_count > 0) parts.push(`★ ${repo.stargazers_count}`);
  const pushed = formatMonthYear(repo.pushed_at || repo.updated_at);
  if (pushed) parts.push(`Updated ${pushed}`);
  return parts.length > 0 ? parts.join(' · ') : 'Public Repo';
}

function createRepoCard(repo, cardIndex) {
  const category = inferRepoCategory(repo);
  const article = document.createElement('article');
  article.className = 'project-card custom-spotlight-card visible';
  article.dataset.category = category;
  article.dataset.repo = repo.name;
  article.dataset.index = String(cardIndex);

  const cardTop = document.createElement('div');
  cardTop.className = 'card-top';

  const meta = document.createElement('div');
  meta.className = 'project-meta';

  const indexSpan = document.createElement('span');
  indexSpan.className = 'index';
  const typeLabel =
    category === 'ai'
      ? 'AI & Automation'
      : category === 'linux'
        ? 'Linux & Desktop'
        : 'Repository';
  indexSpan.textContent = `${String(cardIndex + 1).padStart(2, '0')} / ${typeLabel}`;

  const dockBtn = document.createElement('button');
  dockBtn.className = 'dock-load-btn';
  dockBtn.type = 'button';
  dockBtn.dataset.loadDock = String(cardIndex);
  dockBtn.title = 'Feature in bottom dock';
  dockBtn.textContent = '▸ Dock';

  meta.append(indexSpan, dockBtn);

  const heading = document.createElement('h3');
  heading.textContent = repo.name;

  const body = document.createElement('p');
  body.className = 'project-body';
  const desc = (repo.description || '').trim();
  const mark = document.createElement('mark');
  mark.className = 'lyric-hl';
  mark.textContent = desc || `Public repository ${repo.name}`;
  body.appendChild(mark);
  body.appendChild(document.createTextNode(' — synced directly from GitHub @Dexorto1.'));

  cardTop.append(meta, heading, body);

  const cardBottom = document.createElement('div');
  cardBottom.className = 'card-bottom';

  const tags = document.createElement('div');
  tags.className = 'tags';
  const tagList = [];
  if (repo.language) tagList.push(repo.language);
  if (Array.isArray(repo.topics)) {
    repo.topics.slice(0, 3).forEach((t) => {
      if (t && !tagList.includes(t)) tagList.push(t);
    });
  }
  if (tagList.length === 0) tagList.push('GitHub');
  tagList.forEach((label) => {
    const span = document.createElement('span');
    span.textContent = label;
    tags.appendChild(span);
  });

  const actions = document.createElement('div');
  actions.className = 'project-actions';

  const langEl = document.createElement('span');
  langEl.className = 'project-lang';
  langEl.textContent = formatRepoMeta(repo);

  const link = document.createElement('a');
  link.className = 'project-link';
  link.href = repo.html_url || `https://github.com/${GITHUB_USER}/${repo.name}`;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.textContent = 'Repository ';
  const arrow = document.createElement('span');
  arrow.className = 'arrow';
  arrow.textContent = '↗';
  link.appendChild(arrow);

  actions.append(langEl, link);
  cardBottom.append(tags, actions);

  article.append(cardTop, cardBottom);
  return article;
}

function renderRepoCards(repos = []) {
  const grid = document.getElementById('projects-grid');
  const ownRepos = repos.filter((r) => r && r.name && !r.fork);
  const byName = new Map(ownRepos.map((r) => [r.name.toLowerCase(), r]));
  const forkNames = new Set(repos.filter((r) => r && r.fork && r.name).map((r) => r.name.toLowerCase()));

  // 1. Remove any forked repo card if present, and update metadata on own repo cards
  const existingCards = Array.from(document.querySelectorAll('.project-card[data-repo]'));
  const cardsByName = new Map();
  existingCards.forEach((card) => {
    const repoKey = (card.dataset.repo || '').toLowerCase();
    if (forkNames.has(repoKey)) {
      card.remove();
      return;
    }
    cardsByName.set(repoKey, card);

    const repo = byName.get(repoKey);
    if (!repo) return;

    const langEl = card.querySelector('.project-lang');
    if (langEl) {
      langEl.textContent = formatRepoMeta(repo);
    }
    const linkEl = card.querySelector('.project-link');
    if (linkEl && repo.html_url) {
      linkEl.href = repo.html_url;
    }
  });

  // 2. Append any non-fork repositories returned by GitHub that aren't already rendered
  const addedCards = [];
  if (grid && ownRepos.length > 0) {
    let nextIdx = document.querySelectorAll('.project-card').length;
    ownRepos.forEach((repo) => {
      const key = repo.name.toLowerCase();
      if (cardsByName.has(key)) return;
      const newCard = createRepoCard(repo, nextIdx);
      grid.appendChild(newCard);
      cardsByName.set(key, newCard);
      addedCards.push(newCard);
      nextIdx += 1;
    });
  }

  // Re-index dock buttons consistently across all cards
  const allCards = Array.from(document.querySelectorAll('.project-card'));
  allCards.forEach((card, idx) => {
    card.dataset.index = String(idx);
    const dockBtn = card.querySelector('.dock-load-btn');
    if (dockBtn) dockBtn.dataset.loadDock = String(idx);
  });

  window.dispatchEvent(new CustomEvent('dexorto:repos-updated', { detail: { addedCards } }));
}

function renderHeatmap(contribData, repos) {
  const gridEl = document.getElementById('gh-heatmap-grid');
  const readoutEl = document.getElementById('gh-heatmap-readout');
  const totalEl = document.getElementById('gh-stat-total');
  const activeEl = document.getElementById('gh-stat-active');
  const streakEl = document.getElementById('gh-stat-streak');
  const peakEl = document.getElementById('gh-stat-peak');
  const langsEl = document.getElementById('gh-langs-bar');

  const days = Array.isArray(contribData?.contributions) ? contribData.contributions : [];
  const summary = summarizeContributions(days);
  const totalCount =
    typeof contribData?.total?.lastYear === 'number' ? contribData.total.lastYear : summary.total;

  if (totalEl) totalEl.textContent = String(totalCount);
  if (activeEl) activeEl.textContent = String(summary.activeDays);
  if (streakEl) streakEl.textContent = `${summary.longestStreak}d`;
  if (peakEl) {
    peakEl.textContent = summary.peak.count > 0 ? `${summary.peak.count} / day` : '0';
  }

  if (gridEl && days.length > 0) {
    // Pad leading days to align weeks starting on Sunday
    const firstDate = new Date(`${days[0].date}T00:00:00Z`);
    const padCount = Number.isNaN(firstDate.getTime()) ? 0 : firstDate.getUTCDay();
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < padCount; i++) {
      const spacer = document.createElement('span');
      spacer.className = 'heatmap-cell is-pad';
      spacer.setAttribute('aria-hidden', 'true');
      fragment.appendChild(spacer);
    }

    days.forEach((day, idx) => {
      const level = Math.max(0, Math.min(4, Number(day.level) || 0));
      const count = Number(day.count) || 0;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `heatmap-cell level-${level}`;
      cell.style.setProperty('--cell-delay', `${Math.min(420, Math.floor(idx / 7) * 7)}ms`);
      const label = `${day.date}: ${count} contribution${count === 1 ? '' : 's'}`;
      cell.setAttribute('aria-label', label);
      cell.dataset.readout = `${day.date}  //  ${count} contribution${count === 1 ? '' : 's'}`;
      fragment.appendChild(cell);
    });

    gridEl.innerHTML = '';
    gridEl.appendChild(fragment);

    if (readoutEl) {
      const defaultReadout =
        summary.peak.count > 0
          ? `Peak activity: ${summary.peak.date}  //  ${summary.peak.count} contributions`
          : 'Hover any cell to inspect daily activity';
      readoutEl.textContent = defaultReadout;

      const showCell = (target) => {
        if (target?.dataset?.readout) {
          readoutEl.textContent = target.dataset.readout;
        }
      };

      gridEl.addEventListener('mouseover', (e) => showCell(e.target.closest('.heatmap-cell')));
      gridEl.addEventListener('focusin', (e) => showCell(e.target.closest('.heatmap-cell')));
      gridEl.addEventListener('mouseleave', () => {
        readoutEl.textContent = defaultReadout;
      });
    }
  }

  if (langsEl) {
    const langs = computeLanguageBreakdown(repos);
    if (langs.length > 0) {
      const frag = document.createDocumentFragment();
      langs.forEach((item) => {
        const chip = document.createElement('div');
        chip.className = 'lang-chip';
        const name = document.createElement('span');
        name.className = 'lang-name';
        name.textContent = item.lang;
        const pct = document.createElement('span');
        pct.className = 'lang-pct';
        pct.textContent = `${item.pct}%`;
        chip.append(name, pct);
        frag.appendChild(chip);
      });
      langsEl.innerHTML = '';
      langsEl.appendChild(frag);
    }
  }
}

export async function initLiveGitHub() {
  const cached = readCache();

  if (cached) {
    const cachedOwnRepos = (cached.repos || []).filter((r) => r && !r.fork);
    const cachedStars = cachedOwnRepos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const cachedTotal = cached.contributions?.total?.lastYear;
    renderProfile(cached.user, cachedTotal, cachedStars, 'SYNCING...', cachedOwnRepos.length);
    renderRepoCards(cached.repos || []);
    if (cached.contributions) {
      renderHeatmap(cached.contributions, cached.repos);
    }
  }

  try {
    const [userRes, reposRes, contribRes] = await Promise.allSettled([
      fetchJson(ENDPOINTS.user),
      fetchJson(ENDPOINTS.repos),
      fetchJson(ENDPOINTS.contributions)
    ]);

    const user = userRes.status === 'fulfilled' ? userRes.value : cached?.user;
    const repos = reposRes.status === 'fulfilled' ? reposRes.value : cached?.repos || [];
    const contributions =
      contribRes.status === 'fulfilled' ? contribRes.value : cached?.contributions || null;

    if (!user && !contributions && repos.length === 0) {
      const badgeEl = document.getElementById('gh-sync-badge');
      if (badgeEl) badgeEl.textContent = 'SNAPSHOT';
      updateBannerStatus('SNAPSHOT');
      return;
    }

    const ownRepos = repos.filter((r) => r && !r.fork);
    const totalStars = ownRepos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const totalContrib = contributions?.total?.lastYear;
    const liveSuccess = userRes.status === 'fulfilled' || contribRes.status === 'fulfilled';

    renderProfile(
      user,
      totalContrib,
      totalStars,
      liveSuccess ? 'LIVE // SYNCED' : 'SNAPSHOT',
      ownRepos.length
    );
    renderRepoCards(repos);
    if (contributions) {
      renderHeatmap(contributions, repos);
    }

    writeCache({ user, repos, contributions });
  } catch {
    const badgeEl = document.getElementById('gh-sync-badge');
    if (badgeEl && !cached) badgeEl.textContent = 'SNAPSHOT';
    if (!cached) updateBannerStatus('SNAPSHOT');
  }
}

export default initLiveGitHub;
