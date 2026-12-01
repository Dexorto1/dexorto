const GITHUB_USER = 'Dexorto1';
const CACHE_KEY = 'dexorto_github_realtime_v1';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const ENDPOINTS = {
  user: `https://api.github.com/users/${GITHUB_USER}`,
  repos: `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=30`,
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

function renderProfile(user, totalContributions, totalStars, modeLabel) {
  const avatarEl = document.getElementById('gh-avatar');
  if (avatarEl && user?.avatar_url) {
    const liveAvatarUrl = `${user.avatar_url}${user.avatar_url.includes('?') ? '&' : '?'}s=160`;
    if (avatarEl.src !== liveAvatarUrl) {
      avatarEl.src = liveAvatarUrl;
    }
  }

  const badgeEl = document.getElementById('gh-sync-badge');
  if (badgeEl) {
    badgeEl.textContent = modeLabel;
  }

  const reposEl = document.getElementById('gh-repos');
  if (reposEl && typeof user?.public_repos === 'number') {
    reposEl.textContent = `${user.public_repos} Public Repositories`;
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

function renderRepoCards(repos = []) {
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  document.querySelectorAll('.project-card[data-repo]').forEach((card) => {
    const repoKey = (card.dataset.repo || '').toLowerCase();
    const repo = byName.get(repoKey);
    if (!repo) return;

    const langEl = card.querySelector('.project-lang');
    if (langEl) {
      const parts = [];
      if (repo.language) parts.push(repo.language);
      if (repo.stargazers_count > 0) parts.push(`★ ${repo.stargazers_count}`);
      const pushed = formatMonthYear(repo.pushed_at || repo.updated_at);
      if (pushed) parts.push(`Updated ${pushed}`);
      if (parts.length > 0) {
        langEl.textContent = parts.join(' · ');
      }
    }
  });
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
      langsEl.innerHTML = langs
        .map(
          (item) => `
          <div class="lang-chip">
            <span class="lang-name">${item.lang}</span>
            <span class="lang-pct">${item.pct}%</span>
          </div>`
        )
        .join('');
    }
  }
}

export async function initLiveGitHub() {
  const cached = readCache();

  if (cached) {
    const cachedStars = (cached.repos || []).reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const cachedTotal = cached.contributions?.total?.lastYear;
    renderProfile(cached.user, cachedTotal, cachedStars, 'SYNCING...');
    renderRepoCards(cached.repos);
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
      return;
    }

    const totalStars = repos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const totalContrib = contributions?.total?.lastYear;
    const liveSuccess = userRes.status === 'fulfilled' || contribRes.status === 'fulfilled';

    renderProfile(user, totalContrib, totalStars, liveSuccess ? 'LIVE // SYNCED' : 'SNAPSHOT');
    renderRepoCards(repos);
    if (contributions) {
      renderHeatmap(contributions, repos);
    }

    writeCache({ user, repos, contributions });
  } catch {
    const badgeEl = document.getElementById('gh-sync-badge');
    if (badgeEl && !cached) badgeEl.textContent = 'SNAPSHOT';
  }
}

export default initLiveGitHub;
