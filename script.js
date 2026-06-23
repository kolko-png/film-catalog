const BASE = 'https://api.imdbapi.dev';
let pageToken = null;
let currentType = '';
let currentSort = 'SORT_BY_POPULARITY';
let isSearch = false;
let searchQuery = '';
let isLoading = false;

const grid = document.getElementById('movieGrid');
const stateBox = document.getElementById('stateBox');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const sectionTitle = document.getElementById('sectionTitle');
const sectionCount = document.getElementById('sectionCount');
const heroSection = document.getElementById('heroSection');
const searchInput = document.getElementById('searchInput');
const searchWrap = document.getElementById('searchWrap');
const clearBtn = document.getElementById('clearBtn');
const modalOverlay = document.getElementById('modalOverlay');
const modalInner = document.getElementById('modalInner');

function skeletonCards(n = 12) {
  return Array.from({length: n}, () => `
    <div class="skeleton">
      <div class="skeleton-poster"></div>
      <div class="skeleton-line"></div>
      <div class="skeleton-line short"></div>
    </div>`).join('');
}

function badgeForType(type) {
  if (!type) return '';
  const map = { MOVIE: ['Film', 'badge-movie'], TV_SERIES: ['Serial', 'badge-series'], TV_MINI_SERIES: ['Mini', 'badge-series'], TV_MOVIE: ['TV Film', 'badge-movie'] };
  const [label, cls] = map[type] || [type.replace('_', ' '), 'badge-other'];
  return `<span class="type-badge ${cls}">${label}</span>`;
}

function runtime(secs) {
  if (!secs) return '';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h ? `${h}j ${m}m` : `${m}m`;
}

function formatVotes(n) {
  if (!n) return '';
  if (n >= 1000000) return (n/1000000).toFixed(1) + 'jt';
  if (n >= 1000) return (n/1000).toFixed(0) + 'rb';
  return n;
}

function renderCard(m) {
  const title = m.primaryTitle || m.originalTitle || '—';
  const year = m.startYear || '';
  const rating = m.rating?.aggregateRating?.toFixed(1) || '';
  const genres = (m.genres || []).slice(0, 2);
  const poster = m.primaryImage?.url;

  const posterEl = poster
    ? `<img class="movie-poster" src="${poster}" alt="${title}" loading="lazy" onerror="this.parentElement.innerHTML=noImg()">`
    : `<div class="poster-placeholder">${filmIcon()}<span>No image</span></div>`;

  return `
    <div class="movie-card" data-id="${m.id}" title="${title}">
      ${badgeForType(m.type)}
      ${posterEl}
      <div class="card-body">
        <div class="card-title">${title}</div>
        <div class="card-meta">
          <span class="card-year">${year}</span>
          ${rating ? `<span class="card-rating">${starIcon()}${rating}</span>` : ''}
        </div>
        <div class="card-genres">${genres.map(g => `<span class="genre-tag">${g}</span>`).join('')}</div>
      </div>
    </div>`;
}

function filmIcon() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 7h5M17 17h5"/></svg>`;
}
function starIcon() {
  return `<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
}
function noImg() {
  return `<div class="poster-placeholder">${filmIcon()}<span>No image</span></div>`;
}

async function fetchTitles(reset = false) {
  if (isLoading) return;
  isLoading = true;
  loadMoreBtn.disabled = true;

  if (reset) {
    grid.innerHTML = skeletonCards(12);
    stateBox.innerHTML = '';
    loadMoreBtn.style.display = 'none';
    pageToken = null;
  } else {
    grid.insertAdjacentHTML('beforeend', skeletonCards(6));
  }

  try {
    let url, data;
    if (isSearch && searchQuery.trim()) {
      url = `${BASE}/search/titles?query=${encodeURIComponent(searchQuery)}&limit=24`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal mengambil data');
      data = await res.json();
      const titles = data.titles || [];
      renderResults(titles, reset, null);
      sectionTitle.textContent = `Hasil: "${searchQuery}"`;
      sectionCount.textContent = `${titles.length} ditemukan`;
    } else {
      let qp = `sortBy=${currentSort}&sortOrder=DESC&minVoteCount=1000`;
      if (currentType) qp += `&types=${currentType}`;
      if (pageToken) qp += `&pageToken=${encodeURIComponent(pageToken)}`;
      url = `${BASE}/titles?${qp}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal mengambil data dari server');
      data = await res.json();
      const titles = data.titles || [];
      pageToken = data.nextPageToken || null;
      renderResults(titles, reset, pageToken);
      const label = currentType ? { MOVIE: 'Film', TV_SERIES: 'Serial TV', TV_MINI_SERIES: 'Mini-Series' }[currentType] || currentType : 'Semua Judul';
      const sortLabel = { SORT_BY_POPULARITY: 'Populer', SORT_BY_USER_RATING: 'Rating Tertinggi', SORT_BY_RELEASE_DATE: 'Terbaru', SORT_BY_YEAR: 'Per Tahun' }[currentSort];
      sectionTitle.textContent = `${label} — ${sortLabel}`;
      sectionCount.textContent = data.totalCount ? `${data.totalCount.toLocaleString('id-ID')} judul` : '';
    }
  } catch(e) {
    removeSkeleton();
    stateBox.innerHTML = `
      <div class="state-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
        <p>Gagal memuat data</p>
        <small>${e.message}</small>
      </div>`;
  } finally {
    isLoading = false;
    loadMoreBtn.disabled = false;
  }
}

function removeSkeleton() {
  document.querySelectorAll('.skeleton').forEach(s => s.remove());
}

function renderResults(titles, reset, nextToken) {
  removeSkeleton();
  if (reset && titles.length === 0) {
    stateBox.innerHTML = `
      <div class="state-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
        <p>Tidak ada hasil ditemukan</p>
        <small>Coba kata kunci lain</small>
      </div>`;
    loadMoreBtn.style.display = 'none';
    return;
  }
  stateBox.innerHTML = '';
  grid.insertAdjacentHTML('beforeend', titles.map(renderCard).join(''));
  loadMoreBtn.style.display = nextToken && !isSearch ? 'block' : 'none';
}

async function openModal(id) {
  modalOverlay.classList.add('visible');
  document.body.style.overflow = 'hidden';
  modalInner.innerHTML = `<div style="padding:3rem;text-align:center;color:var(--text-muted);">Memuat…</div>`;

  try {
    const res = await fetch(`${BASE}/titles/${id}`);
    if (!res.ok) throw new Error('Gagal memuat detail');
    const m = await res.json();

    const poster = m.primaryImage?.url;
    const title = m.primaryTitle || m.originalTitle || '—';
    const rating = m.rating?.aggregateRating?.toFixed(1);
    const votes = formatVotes(m.rating?.voteCount);
    const rt = runtime(m.runtimeSeconds);
    const directors = (m.directors || []).map(d => d.displayName).join(', ') || '—';
    const writers = (m.writers || []).map(w => w.displayName).join(', ') || '—';
    const stars = (m.stars || []).slice(0, 4).map(s => s.displayName).join(', ') || '—';
    const langs = (m.spokenLanguages || []).map(l => l.name).join(', ') || '—';
    const countries = (m.originCountries || []).map(c => c.name).join(', ') || '—';
    const typeLabel = { MOVIE: 'Film', TV_SERIES: 'Serial TV', TV_MINI_SERIES: 'Mini-Series', TV_MOVIE: 'TV Film', SHORT: 'Short' }[m.type] || m.type || '';
    const yearRange = m.endYear && m.endYear !== m.startYear ? `${m.startYear}–${m.endYear}` : (m.startYear || '');
    const metacritic = m.metacritic?.score;

    const posterHtml = poster
      ? `<img class="modal-poster" src="${poster}" alt="${title}" onerror="this.outerHTML='<div class=modal-poster-placeholder>${filmIcon()}</div>'">`
      : `<div class="modal-poster-placeholder">${filmIcon()}</div>`;

    const backdropHtml = poster
      ? `<img class="modal-backdrop" src="${poster.replace(/_V1_.*/, '_V1_QL75_UX1280_.jpg')}" alt="" onerror="this.style.display='none'">`
      : `<div class="modal-backdrop-placeholder">🎬</div>`;

    modalInner.innerHTML = `
      ${backdropHtml}
      <div class="modal-content">
        ${posterHtml}
        <div class="modal-info">
          ${typeLabel ? `<div class="modal-type">${typeLabel}</div>` : ''}
          <h2 class="modal-title">${title}</h2>
          <div class="modal-meta-row">
            ${rating ? `<span class="modal-rating-big">${starIcon()}${rating}</span>` : ''}
            ${votes ? `<span class="modal-votes">(${votes} suara)</span>` : ''}
            ${metacritic ? `<span style="font-size:13px;background:#5cb85c;color:#fff;border-radius:4px;padding:2px 7px;font-weight:600">${metacritic}</span>` : ''}
          </div>
          <p class="modal-year-runtime">${yearRange}${rt ? ' · ' + rt : ''}</p>
          <div class="modal-genres-row">
            ${(m.genres || []).map(g => `<span class="modal-genre-chip">${g}</span>`).join('')}
          </div>
          ${m.plot ? `<p class="modal-section-label">Sinopsis</p><p class="modal-plot">${m.plot}</p>` : ''}
          <a class="imdb-link" href="https://www.imdb.com/title/${id}/" target="_blank" rel="noopener">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            Lihat di IMDb
          </a>
        </div>
      </div>
      <div class="modal-details">
        <div class="detail-grid">
          ${directors !== '—' ? `<div class="detail-item"><p class="label">Sutradara</p><p class="value">${directors}</p></div>` : ''}
          ${writers !== '—' ? `<div class="detail-item"><p class="label">Penulis</p><p class="value">${writers}</p></div>` : ''}
          ${stars !== '—' ? `<div class="detail-item"><p class="label">Bintang</p><p class="value">${stars}</p></div>` : ''}
          <div class="detail-item"><p class="label">Negara</p><p class="value">${countries}</p></div>
          <div class="detail-item"><p class="label">Bahasa</p><p class="value">${langs}</p></div>
          ${rt ? `<div class="detail-item"><p class="label">Durasi</p><p class="value">${rt}</p></div>` : ''}
        </div>
      </div>`;
  } catch(e) {
    modalInner.innerHTML = `<div style="padding:3rem;text-align:center;color:var(--red);">${e.message}</div>`;
  }
}

function closeModal() {
  modalOverlay.classList.remove('visible');
  document.body.style.overflow = '';
}

// Event: card click
grid.addEventListener('click', e => {
  const card = e.target.closest('.movie-card');
  if (card) openModal(card.dataset.id);
});

document.getElementById('modalClose').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// Event: filter chips
document.getElementById('filterBar').addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  chip.classList.add('active');
  currentType = chip.dataset.type;
  isSearch = false;
  heroSection.style.display = 'none';
  fetchTitles(true);
});

// Event: sort
document.getElementById('sortSelect').addEventListener('change', e => {
  currentSort = e.target.value;
  if (!isSearch) fetchTitles(true);
});

// Event: load more
loadMoreBtn.addEventListener('click', () => fetchTitles(false));

// Event: search
let searchTimer;
searchInput.addEventListener('input', () => {
  const val = searchInput.value.trim();
  searchWrap.classList.toggle('has-value', val.length > 0);
  clearTimeout(searchTimer);
  if (val.length === 0) {
    isSearch = false;
    searchQuery = '';
    heroSection.style.display = '';
    fetchTitles(true);
    return;
  }
  searchTimer = setTimeout(() => {
    isSearch = true;
    searchQuery = val;
    heroSection.style.display = 'none';
    fetchTitles(true);
  }, 400);
});

clearBtn.addEventListener('click', () => {
  searchInput.value = '';
  searchWrap.classList.remove('has-value');
  isSearch = false;
  searchQuery = '';
  heroSection.style.display = '';
  fetchTitles(true);
});

// Init
fetchTitles(true);