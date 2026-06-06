// ==========================================
// GameLog - app.js
// ==========================================

let API_KEY  = 'eaeab51834834e669c08fe4c7261f9e1';
let BASE_URL = 'https://api.rawg.io/api';

let backlog         = nactiBacklog();
let aktualniHra     = null;
let aktualniTab     = 'all';
let aktualniView    = 'grid';
let aktualniFiltr   = 'all';
let aktualniSort    = '';
let searchTimer     = null;
let aktualniStranka = 3;

// ==========================================
// localStorage
// ==========================================

function nactiBacklog() {
  try {
    let data = JSON.parse(localStorage.getItem('gamelog_backlog')) || {};
    // Migrace: staré poznámky byly string, teď jsou pole objektů
    Object.values(data).forEach(function(zaznam) {
      if (typeof zaznam.notes === 'string') {
        let staryText = zaznam.notes.trim();
        zaznam.notes = staryText
          ? [{ text: staryText, datum: 'dříve' }]
          : [];
      } else if (!zaznam.notes) {
        zaznam.notes = [];
      }
    });
    return data;
  } catch { return {}; }
}

function ulozBacklog() {
  localStorage.setItem('gamelog_backlog', JSON.stringify(backlog));
}

// ==========================================
// RAWG API
// ==========================================

async function volajRAWG(endpoint, params) {
  let url = new URL(BASE_URL + '/' + endpoint);
  url.searchParams.set('key', API_KEY);
  if (params) {
    for (let klic in params) {
      url.searchParams.set(klic, params[klic]);
    }
  }
  let odpoved = await fetch(url.toString());
  if (!odpoved.ok) throw new Error('RAWG chyba: ' + odpoved.status);
  return odpoved.json();
}

async function hledejHry(dotaz) {
  let params = { search: dotaz, page_size: 8 };
  if (aktualniFiltr !== 'all') params.genres = aktualniFiltr;
  return volajRAWG('games', params);
}

async function nactiDetail(id) {
  return volajRAWG('games/' + id);
}

async function nactiTopHry() {
  let ordering = aktualniSort === 'name' ? 'name' : '-metacritic';
  let params1 = { page_size: 20, ordering: ordering, metacritic: '60,100', page: 1 };
  let params2 = { page_size: 20, ordering: ordering, metacritic: '60,100', page: 2 };
  let params3 = { page_size: 20, ordering: ordering, metacritic: '60,100', page: 3 };
  if (aktualniFiltr !== 'all') {
    params1.genres = aktualniFiltr;
    params2.genres = aktualniFiltr;
    params3.genres = aktualniFiltr;
  }
  let vysledky = await Promise.all([
    volajRAWG('games', params1),
    volajRAWG('games', params2),
    volajRAWG('games', params3)
  ]);
  let vsechny = [];
  vysledky.forEach(function(s) { if (s.results) vsechny = vsechny.concat(s.results); });
  return { results: vsechny };
}

// ==========================================
// Navigace
// ==========================================

function navigateTo(stranka) {
  document.getElementById('page-overview').classList.add('page-hidden');
  document.getElementById('page-mylist').classList.add('page-hidden');
  document.getElementById('page-stats').classList.add('page-hidden');
  document.getElementById('page-' + stranka).classList.remove('page-hidden');

  document.querySelectorAll('.nav-link').forEach(function(link) {
    link.classList.remove('active');
    if (link.dataset.page === stranka) link.classList.add('active');
  });

  if (stranka === 'mylist') zobrazMujSeznam();
  if (stranka === 'stats')  zobrazStatistiky();
}

// ==========================================
// Pomocné funkce
// ==========================================

function mcTrida(skore) {
  if (!skore) return '';
  if (skore >= 80) return 'mc-great';
  if (skore >= 60) return 'mc-ok';
  return 'mc-bad';
}

function stavText(stav) {
  if (stav === 'playing')  return 'Hraju';
  if (stav === 'done')     return 'Dohráno';
  if (stav === 'wishlist') return 'Wishlist';
  return '';
}

function stavTrida(stav) {
  if (stav === 'playing')  return 'badge-playing';
  if (stav === 'done')     return 'badge-done';
  if (stav === 'wishlist') return 'badge-wishlist';
  return 'badge-add';
}

// ==========================================
// Karty
// ==========================================

function vytvorKartu(hra) {
  let zaznam = backlog[hra.id];
  let stav   = zaznam ? zaznam.status : null;
  let rating = zaznam ? zaznam.rating : null;
  let rok    = hra.released ? hra.released.slice(0, 4) : '—';
  let zanry  = (hra.genres || []).slice(0, 2).map(function(g) { return g.name; }).join(', ');

  let obrazek = hra.background_image
    ? '<img src="' + hra.background_image + '" alt="' + hra.name + '" loading="lazy">'
    : '<div class="game-cover-placeholder">🎮</div>';

  let badgeText  = stav ? stavText(stav) : '+ Přidat';
  let badgeTrida = stavTrida(stav);
  let ratingHtml = rating ? '<span class="card-rating">⭐ ' + rating + '</span>' : '';
  let mcHtml     = hra.metacritic ? '<span class="mc ' + mcTrida(hra.metacritic) + '">' + hra.metacritic + '</span>' : '';

  let karta = document.createElement('div');
  karta.className = 'game-card';
  karta.innerHTML =
    obrazek +
    '<div class="card-body">' +
      '<div class="card-title">' + hra.name + '</div>' +
      '<div class="card-year">' + rok + (zanry ? ' · ' + zanry : '') + '</div>' +
    '</div>' +
    '<div class="card-footer">' +
      '<span class="badge ' + badgeTrida + '">' + badgeText + '</span>' +
      ratingHtml + mcHtml +
    '</div>';

  karta.addEventListener('click', function() { otevriModal(hra); });
  return karta;
}

function vytvorRadek(hra) {
  let zaznam = backlog[hra.id];
  let stav   = zaznam ? zaznam.status : null;
  let rating = zaznam ? zaznam.rating : null;
  let rok    = hra.released ? hra.released.slice(0, 4) : '—';
  let zanry  = (hra.genres || []).slice(0, 2).map(function(g) { return g.name; }).join(', ');

  let thumbHtml = hra.background_image
    ? '<img src="' + hra.background_image + '" alt="' + hra.name + '" loading="lazy">'
    : '<div class="row-thumb-placeholder">🎮</div>';

  let radek = document.createElement('div');
  radek.className = 'game-row';
  radek.innerHTML =
    thumbHtml +
    '<div class="row-info">' +
      '<div class="row-title">' + hra.name + '</div>' +
      '<div class="row-meta">' + rok + (zanry ? ' · ' + zanry : '') + '</div>' +
    '</div>' +
    '<div class="row-right">' +
      (hra.metacritic ? '<span class="mc ' + mcTrida(hra.metacritic) + '">' + hra.metacritic + '</span>' : '') +
      (rating ? '<span class="card-rating">⭐ ' + rating + '</span>' : '') +
      (stav ? '<span class="badge ' + stavTrida(stav) + '">' + stavText(stav) + '</span>' : '') +
    '</div>';

  radek.addEventListener('click', function() { otevriModal(hra); });
  return radek;
}

// ==========================================
// Zobrazení her
// ==========================================

function zobrazHry(hry) {
  let grid = document.getElementById('games-grid');
  grid.innerHTML = '';

  let filtrovane = hry;
  if (aktualniTab !== 'all') {
    filtrovane = hry.filter(function(h) {
      return backlog[h.id] && backlog[h.id].status === aktualniTab;
    });
  }

  if (aktualniSort === 'name') {
    filtrovane = filtrovane.slice().sort(function(a, b) { return a.name.localeCompare(b.name); });
  } else if (aktualniSort === 'rating') {
    filtrovane = filtrovane.slice().sort(function(a, b) {
      return (backlog[b.id] ? backlog[b.id].rating || 0 : 0) - (backlog[a.id] ? backlog[a.id].rating || 0 : 0);
    });
  } else if (aktualniSort === 'metacritic') {
    filtrovane = filtrovane.slice().sort(function(a, b) { return (b.metacritic || 0) - (a.metacritic || 0); });
  }

  if (filtrovane.length === 0) {
    grid.innerHTML = '<div class="empty"><span class="emoji">🎮</span><h3>Žádné hry</h3><p>Zkus vyhledat hru nebo změň filtr.</p></div>';
    return;
  }

  filtrovane.forEach(function(hra) {
    grid.appendChild(aktualniView === 'grid' ? vytvorKartu(hra) : vytvorRadek(hra));
  });

  // Tlačítko "načíst více" jen u tabu Vše
  let wrap = document.getElementById('load-more-wrap');
  if (wrap) {
    if (aktualniTab === 'all') {
      wrap.classList.add('visible');
    } else {
      wrap.classList.remove('visible');
    }
  }
}

// ==========================================
// Načtení her
// ==========================================

async function nactiObsah() {
  zobrazLoader();
  aktualniStranka = 3;
  try {
    let data = await nactiTopHry();
    let hryZRAWG = data.results || [];

    let rawgIds = {};
    hryZRAWG.forEach(function(h) { rawgIds[h.id] = true; });
    let hryZBacklogu = Object.values(backlog)
      .filter(function(e) { return e.gameData && !rawgIds[e.gameData.id]; })
      .map(function(e) { return e.gameData; });

    window.vsechnyHry = hryZRAWG.concat(hryZBacklogu).slice(0, 60);
    zobrazHry(window.vsechnyHry);
    aktualizujPocitadla();

    let wrap = document.getElementById('load-more-wrap');
    if (wrap) wrap.classList.add('visible');
  } catch (chyba) {
    console.error(chyba);
    showToast('Nepodařilo se načíst hry');
    window.vsechnyHry = Object.values(backlog).map(function(e) { return e.gameData; }).filter(Boolean);
    zobrazHry(window.vsechnyHry);
  }
}

async function nactiDalsiStranku() {
  let btn = document.getElementById('load-more-btn');
  if (btn) btn.textContent = 'Načítám...';
  try {
    let ordering = aktualniSort === 'name' ? 'name' : '-metacritic';
    let params = { page_size: 20, ordering: ordering, metacritic: '60,100', page: aktualniStranka + 1 };
    if (aktualniFiltr !== 'all') params.genres = aktualniFiltr;

    let data = await volajRAWG('games', params);
    let noveHry = data.results || [];

    let existujiciIds = {};
    window.vsechnyHry.forEach(function(h) { existujiciIds[h.id] = true; });
    noveHry.forEach(function(h) { if (!existujiciIds[h.id]) window.vsechnyHry.push(h); });

    aktualniStranka++;
    zobrazHry(window.vsechnyHry);
    aktualizujPocitadla();

    if (btn) btn.textContent = 'Načíst více her';
    let wrap = document.getElementById('load-more-wrap');
    if (noveHry.length < 20 && wrap) wrap.classList.remove('visible');
  } catch {
    showToast('Chyba při načítání dalších her');
    if (btn) btn.textContent = 'Načíst více her';
  }
}

function zobrazLoader() {
  let grid = document.getElementById('games-grid');
  let html = '';
  for (let i = 0; i < 8; i++) {
    html += '<div class="game-card" style="pointer-events:none;">' +
      '<div class="game-cover-placeholder skeleton" style="font-size:0;"></div>' +
      '<div class="card-body">' +
        '<div class="skeleton" style="height:13px;width:80%;margin-bottom:6px;border-radius:4px;"></div>' +
        '<div class="skeleton" style="height:11px;width:50%;border-radius:4px;"></div>' +
      '</div></div>';
  }
  grid.innerHTML = html;
}

// ==========================================
// Vyhledávání
// ==========================================

function initVyhledavani() {
  let input   = document.getElementById('search-input');
  let results = document.getElementById('search-results');

  input.addEventListener('input', function() {
    clearTimeout(searchTimer);
    let dotaz = input.value.trim();
    if (dotaz.length < 2) { results.classList.remove('visible'); return; }
    searchTimer = setTimeout(function() { liveVyhledavani(dotaz); }, 350);
  });

  document.addEventListener('click', function(e) {
    if (!e.target.closest('.search-wrap')) results.classList.remove('visible');
  });

  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') doSearch();
    if (e.key === 'Escape') { results.classList.remove('visible'); input.blur(); }
  });
}

async function liveVyhledavani(dotaz) {
  let results = document.getElementById('search-results');
  results.innerHTML = '<div class="search-result-item" style="color:#aaa;font-size:13px;">Hledám...</div>';
  results.classList.add('visible');
  try {
    let data = await hledejHry(dotaz);
    zobrazVysledkyHledani(data.results || []);
  } catch {
    results.innerHTML = '<div class="search-result-item" style="color:#c62828;font-size:13px;">Chyba</div>';
  }
}

function zobrazVysledkyHledani(hry) {
  let results = document.getElementById('search-results');
  if (!hry.length) {
    results.innerHTML = '<div class="search-result-item" style="color:#aaa;font-size:13px;">Žádné výsledky</div>';
    return;
  }
  results.innerHTML = '';
  hry.slice(0, 8).forEach(function(hra) {
    let rok   = hra.released ? hra.released.slice(0, 4) : '—';
    let thumb = hra.background_image
      ? '<img class="search-result-thumb" src="' + hra.background_image + '" alt="' + hra.name + '">'
      : '<div class="search-result-thumb" style="display:flex;align-items:center;justify-content:center;font-size:16px;">🎮</div>';
    let item = document.createElement('div');
    item.className = 'search-result-item';
    item.innerHTML = thumb + '<div><div class="search-result-name">' + hra.name + '</div><div class="search-result-year">' + rok + (hra.metacritic ? ' · MC: ' + hra.metacritic : '') + '</div></div>';
    item.addEventListener('click', function() {
      results.classList.remove('visible');
      document.getElementById('search-input').value = '';
      otevriModal(hra);
    });
    results.appendChild(item);
  });
}

async function doSearch() {
  let dotaz = document.getElementById('search-input').value.trim();
  if (!dotaz) { nactiObsah(); return; }
  zobrazLoader();
  try {
    let data = await hledejHry(dotaz);
    window.vsechnyHry = data.results || [];
    zobrazHry(window.vsechnyHry);
    aktualizujPocitadla();
  } catch { showToast('Chyba při vyhledávání'); }
}

function clearSearch() {
  document.getElementById('search-input').value = '';
  document.getElementById('search-results').classList.remove('visible');
  nactiObsah();
}

// ==========================================
// Filtry, taby, řazení, view
// ==========================================

function setFilter(zanr, tlacitko) {
  document.querySelectorAll('.chip:not(select)').forEach(function(c) { c.classList.remove('active'); });
  tlacitko.classList.add('active');
  aktualniFiltr = zanr;
  nactiObsah();
}

function sortGames(hodnota) {
  aktualniSort = hodnota;
  zobrazHry(window.vsechnyHry || []);
}

function switchTab(tab, tlacitko) {
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  tlacitko.classList.add('active');
  aktualniTab = tab;
  zobrazHry(window.vsechnyHry || []);
}

function setView(pohled, tlacitko) {
  document.querySelectorAll('.view-btn').forEach(function(b) { b.classList.remove('active'); });
  tlacitko.classList.add('active');
  aktualniView = pohled;
  let grid = document.getElementById('games-grid');
  grid.className = pohled === 'grid' ? 'games-grid' : 'games-list';
  zobrazHry(window.vsechnyHry || []);
}

// ==========================================
// Modal
// ==========================================

async function otevriModal(hra) {
  aktualniHra = hra;
  let zaznam  = backlog[hra.id] || {};

  document.getElementById('modal-title').textContent = hra.name;
  let rok   = hra.released ? hra.released.slice(0, 4) : '—';
  let zanry = (hra.genres || []).map(function(g) { return g.name; }).join(', ') || '—';
  document.getElementById('modal-meta').textContent = rok + ' · ' + zanry;

  let platformy = (hra.platforms || []).map(function(p) {
    return '<span class="badge badge-platform">' + p.platform.name + '</span>';
  }).join('');
  document.getElementById('modal-platforms').innerHTML = platformy;

  let coverArea = document.getElementById('modal-cover-area');
  coverArea.innerHTML = hra.background_image
    ? '<img class="modal-cover-img" src="' + hra.background_image + '" alt="' + hra.name + '">'
    : '<div class="modal-cover-placeholder">🎮</div>';

  let descEl = document.getElementById('modal-desc');
  descEl.textContent = 'Načítám popis...';
  try {
    let detail = await nactiDetail(hra.id);
    descEl.textContent = detail.description_raw
      ? detail.description_raw.slice(0, 400) + (detail.description_raw.length > 400 ? '…' : '')
      : 'Popis není k dispozici.';
  } catch { descEl.textContent = 'Popis není k dispozici.'; }

  // Status
  document.querySelectorAll('.status-btn').forEach(function(b) { b.className = 'status-btn'; });
  if (zaznam.status) {
    let aktivni = document.querySelector('.status-btn[data-status="' + zaznam.status + '"]');
    if (aktivni) aktivni.classList.add('sel-' + zaznam.status);
  }

  // Hvězdičky
  nastavHvezdicky(zaznam.rating || 0);

  // Poznámky
  zobrazPoznamky(hra.id);

  document.getElementById('modal-backdrop').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.remove('open');
  aktualniHra = null;
}

function closeModalBackdrop(event) {
  if (event.target === document.getElementById('modal-backdrop')) closeModal();
}

// ==========================================
// Uložení hry
// ==========================================

function saveGame() {
  if (!aktualniHra) return;
  let aktivniBtn = document.querySelector('.status-btn[class*="sel-"]');
  if (!aktivniBtn) { showToast('Vyber stav hry'); return; }

  let stav    = aktivniBtn.dataset.status;
  let rating  = document.querySelectorAll('#star-rating .star.on').length || null;

  if (!backlog[aktualniHra.id]) {
    backlog[aktualniHra.id] = { notes: [] };
  }

  backlog[aktualniHra.id].status  = stav;
  backlog[aktualniHra.id].rating  = rating;
  backlog[aktualniHra.id].gameData = {
    id:               aktualniHra.id,
    name:             aktualniHra.name,
    background_image: aktualniHra.background_image,
    released:         aktualniHra.released,
    metacritic:       aktualniHra.metacritic,
    genres:           aktualniHra.genres,
    platforms:        aktualniHra.platforms,
  };

  if (!backlog[aktualniHra.id].notes) backlog[aktualniHra.id].notes = [];

  ulozBacklog();
  aktualizujStats();
  zobrazHry(window.vsechnyHry || []);
  closeModal();
  showToast('✅ ' + aktualniHra.name + ' uložena');
}

function removeGame() {
  if (!aktualniHra) return;
  let nazev = aktualniHra.name;
  delete backlog[aktualniHra.id];
  ulozBacklog();
  aktualizujStats();
  zobrazHry(window.vsechnyHry || []);
  closeModal();
  showToast('🗑 ' + nazev + ' odebrána');
}

// ==========================================
// Hvězdičky
// ==========================================

function nastavHvezdicky(pocet) {
  document.querySelectorAll('#star-rating .star').forEach(function(h, i) {
    h.classList.toggle('on', i < pocet);
  });
}

function setRating(pocet) { nastavHvezdicky(pocet); }

function selectStatus(stav, tlacitko) {
  document.querySelectorAll('.status-btn').forEach(function(b) { b.className = 'status-btn'; });
  tlacitko.classList.add('sel-' + stav);
}

// ==========================================
// Poznámky — více poznámek na hru
// ==========================================

function zobrazPoznamky(hraId) {
  let zaznam   = backlog[hraId] || {};
  let poznamky = zaznam.notes || [];
  let kontejner = document.getElementById('notes-list');
  kontejner.innerHTML = '';

  if (poznamky.length === 0) {
    kontejner.innerHTML = '<div class="notes-empty">Zatím žádné poznámky</div>';
  } else {
    poznamky.forEach(function(p, index) {
      let item = document.createElement('div');
      item.className = 'note-item';
      item.dataset.index = index;
      item.innerHTML =
        '<div class="note-view">' +
          '<div class="note-text">' + escHtml(p.text) + '</div>' +
          '<div class="note-date">' + p.datum + '</div>' +
          '<div class="note-actions">' +
            '<button class="note-btn note-btn-edit">Upravit</button>' +
            '<button class="note-btn note-btn-danger note-btn-remove">Odebrat</button>' +
          '</div>' +
        '</div>' +
        '<div class="note-edit" style="display:none;">' +
          '<textarea class="notes-input note-edit-input">' + escHtml(p.text) + '</textarea>' +
          '<div class="note-actions" style="margin-top:6px;">' +
            '<button class="note-btn note-btn-dark note-btn-save">Uložit</button>' +
            '<button class="note-btn note-btn-cancel">Zrušit</button>' +
          '</div>' +
        '</div>';

      // Upravit — zobraz inline editor
      item.querySelector('.note-btn-edit').addEventListener('click', function() {
        item.querySelector('.note-view').style.display = 'none';
        item.querySelector('.note-edit').style.display = '';
        item.querySelector('.note-edit-input').focus();
      });

      // Zrušit — schovat editor
      item.querySelector('.note-btn-cancel').addEventListener('click', function() {
        item.querySelector('.note-view').style.display = '';
        item.querySelector('.note-edit').style.display = 'none';
      });

      // Uložit
      item.querySelector('.note-btn-save').addEventListener('click', function() {
        let nova = item.querySelector('.note-edit-input').value.trim();
        if (!nova) return;
        backlog[hraId].notes[index].text  = nova;
        backlog[hraId].notes[index].datum = new Date().toLocaleDateString('cs-CZ') + ' (upraveno)';
        ulozBacklog();
        zobrazPoznamky(hraId);
      });

      // Odebrat
      item.querySelector('.note-btn-remove').addEventListener('click', function() {
        backlog[hraId].notes.splice(index, 1);
        ulozBacklog();
        zobrazPoznamky(hraId);
      });

      kontejner.appendChild(item);
    });
  }
}

function escHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function pridejPoznamku() {
  let input = document.getElementById('note-input');
  let text  = input.value.trim();
  if (!text || !aktualniHra) return;

  if (!backlog[aktualniHra.id]) {
    backlog[aktualniHra.id] = { notes: [], gameData: { id: aktualniHra.id, name: aktualniHra.name } };
  }
  if (!backlog[aktualniHra.id].notes) backlog[aktualniHra.id].notes = [];

  let datum = new Date().toLocaleDateString('cs-CZ');
  backlog[aktualniHra.id].notes.push({ text: text, datum: datum });

  ulozBacklog();
  input.value = '';
  zobrazPoznamky(aktualniHra.id);
}

// ==========================================
// Statistiky a sidebar
// ==========================================

function aktualizujStats() {
  let zaznamy  = Object.values(backlog);
  let playing  = zaznamy.filter(function(z) { return z.status === 'playing'; }).length;
  let done     = zaznamy.filter(function(z) { return z.status === 'done'; }).length;
  let wishlist = zaznamy.filter(function(z) { return z.status === 'wishlist'; }).length;
  aktualizujPocitadla();
  aktualizujSidebar(playing, done, wishlist, zaznamy);
}

function aktualizujPocitadla() {
  let vsechny  = (window.vsechnyHry || []).length;
  let playing  = Object.values(backlog).filter(function(z) { return z.status === 'playing'; }).length;
  let done     = Object.values(backlog).filter(function(z) { return z.status === 'done'; }).length;
  let wishlist = Object.values(backlog).filter(function(z) { return z.status === 'wishlist'; }).length;
  document.getElementById('count-all').textContent      = vsechny;
  document.getElementById('count-playing').textContent  = playing;
  document.getElementById('count-done').textContent     = done;
  document.getElementById('count-wishlist').textContent = wishlist;
}

function aktualizujSidebar(playing, done, wishlist, zaznamy) {
  let celkem = playing + done + wishlist;

  function nastav(id, pocet) {
    let procent = celkem > 0 ? Math.round((pocet / celkem) * 100) : 0;
    let bar = document.getElementById('pb-' + id + '-bar');
    let cnt = document.getElementById('pb-' + id + '-count');
    if (bar) bar.style.width = procent + '%';
    if (cnt) cnt.textContent = pocet;
  }
  nastav('playing', playing);
  nastav('done', done);
  nastav('wishlist', wishlist);

  let hodnocene = zaznamy.filter(function(z) { return z.rating; });
  let prumer    = '—';
  if (hodnocene.length > 0) {
    prumer = (hodnocene.reduce(function(s, z) { return s + z.rating; }, 0) / hodnocene.length).toFixed(1);
  }
  let avgEl = document.getElementById('avg-rating');
  if (avgEl) avgEl.textContent = prumer;

  let zanryMap = {};
  zaznamy.forEach(function(z) {
    (z.gameData && z.gameData.genres || []).forEach(function(g) {
      zanryMap[g.name] = (zanryMap[g.name] || 0) + 1;
    });
  });
  let top5 = Object.entries(zanryMap).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 5);
  let genreList = document.getElementById('genre-list');
  if (genreList) {
    genreList.innerHTML = top5.length
      ? top5.map(function(p) { return '<div class="genre-row"><span>' + p[0] + '</span><span>' + p[1] + '</span></div>'; }).join('')
      : '<div class="genre-row"><span class="genre-empty">Zatím žádné hry</span></div>';
  }
}

// ==========================================
// Můj seznam
// ==========================================

function zobrazMujSeznam() {
  let container = document.getElementById('mylist-container');
  let zaznamy   = Object.values(backlog);

  if (zaznamy.length === 0) {
    container.innerHTML = '<div class="empty"><span class="emoji">📋</span><h3>Seznam je prázdný</h3><p>Přejdi na Přehled a přidej hry.</p></div>';
    return;
  }

  container.innerHTML = '';
  let skupiny = [
    { klic: 'playing',  nadpis: '🎮 Hraju'   },
    { klic: 'done',     nadpis: '✅ Dohráno' },
    { klic: 'wishlist', nadpis: '⭐ Wishlist' },
  ];

  skupiny.forEach(function(skupina) {
    let hrySkupiny = zaznamy.filter(function(z) { return z.status === skupina.klic; });
    if (!hrySkupiny.length) return;
    let sekce = document.createElement('div');
    sekce.className = 'list-section';
    sekce.innerHTML = '<div class="list-section-title">' + skupina.nadpis + ' (' + hrySkupiny.length + ')</div>';
    let grid = document.createElement('div');
    grid.className = 'games-grid';
    hrySkupiny.forEach(function(z) { if (z.gameData) grid.appendChild(vytvorKartu(z.gameData)); });
    sekce.appendChild(grid);
    container.appendChild(sekce);
  });
}

// ==========================================
// Statistiky
// ==========================================

function zobrazStatistiky() {
  let zaznamy  = Object.values(backlog);
  let playing  = zaznamy.filter(function(z) { return z.status === 'playing'; }).length;
  let done     = zaznamy.filter(function(z) { return z.status === 'done'; }).length;
  let wishlist = zaznamy.filter(function(z) { return z.status === 'wishlist'; }).length;
  let hodnocene = zaznamy.filter(function(z) { return z.rating; });

  document.getElementById('st-total').textContent    = zaznamy.length;
  document.getElementById('st-playing').textContent  = playing;
  document.getElementById('st-done').textContent     = done;
  document.getElementById('st-wishlist').textContent = wishlist;
  document.getElementById('st-rated').textContent    = hodnocene.length;
  document.getElementById('st-avg').textContent      = hodnocene.length
    ? (hodnocene.reduce(function(s, z) { return s + z.rating; }, 0) / hodnocene.length).toFixed(1)
    : '—';

  // Graf žánrů
  let zanryMap = {};
  zaznamy.forEach(function(z) {
    (z.gameData && z.gameData.genres || []).forEach(function(g) { zanryMap[g.name] = (zanryMap[g.name] || 0) + 1; });
  });
  let topZ = Object.entries(zanryMap).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 8);
  let maxZ = topZ[0] ? topZ[0][1] : 1;
  document.getElementById('st-genre-chart').innerHTML = topZ.length
    ? topZ.map(function(p) {
        return '<div class="bar-row"><div class="bar-label">' + p[0] + '</div><div class="bar-track"><div class="bar-fill" style="width:' + Math.round(p[1]/maxZ*100) + '%"></div></div><div class="bar-val">' + p[1] + '</div></div>';
      }).join('')
    : '<div class="chart-empty">Zatím žádná data</div>';

  // Graf hodnocení
  let dist = [0,0,0,0,0,0,0,0,0,0];
  hodnocene.forEach(function(z) { if (z.rating >= 1 && z.rating <= 10) dist[z.rating - 1]++; });
  let maxD = Math.max.apply(null, dist.concat([1]));
  document.getElementById('st-rating-chart').innerHTML = dist.map(function(n, i) {
    return '<div class="col"><div class="col-bar-wrap"><div class="col-bar" style="height:' + Math.round(n/maxD*100) + '%"></div></div><div class="col-num">' + (i+1) + '</div></div>';
  }).join('');

  // Graf platforem
  let platMap = {};
  zaznamy.forEach(function(z) {
    (z.gameData && z.gameData.platforms || []).forEach(function(p) { platMap[p.platform.name] = (platMap[p.platform.name] || 0) + 1; });
  });
  let topP = Object.entries(platMap).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 5);
  let maxP = topP[0] ? topP[0][1] : 1;
  document.getElementById('st-plat-chart').innerHTML = topP.length
    ? topP.map(function(p) {
        return '<div class="bar-row"><div class="bar-label">' + p[0] + '</div><div class="bar-track"><div class="bar-fill" style="width:' + Math.round(p[1]/maxP*100) + '%"></div></div><div class="bar-val">' + p[1] + '</div></div>';
      }).join('')
    : '<div class="chart-empty">Zatím žádná data</div>';

  // Všechny poznámky
  let vsechy = [];
  zaznamy.forEach(function(z) {
    if (!z.notes || !z.notes.length) return;
    z.notes.forEach(function(p, index) {
      vsechy.push({
        hraId:  z.gameData ? z.gameData.id : null,
        hra:    z.gameData ? z.gameData.name : '—',
        text:   p.text,
        datum:  p.datum,
        index:  index
      });
    });
  });

  let notesEl = document.getElementById('st-all-notes');
  if (notesEl) {
    if (!vsechy.length) {
      notesEl.innerHTML = '<div class="chart-empty">Zatím žádné poznámky</div>';
    } else {
      notesEl.innerHTML = '';
      vsechy.forEach(function(p) {
        let item = document.createElement('div');
        item.className = 'stat-note-item';
        item.innerHTML =
          '<div class="stat-note-game">' + escHtml(p.hra) + '</div>' +
          '<div class="note-view">' +
            '<div class="stat-note-text">' + escHtml(p.text) + '</div>' +
            '<div class="stat-note-bottom">' +
              '<span class="stat-note-date">' + p.datum + '</span>' +
              '<div class="note-actions">' +
                '<button class="note-btn note-btn-edit">Upravit</button>' +
                '<button class="note-btn note-btn-danger note-btn-remove">Odebrat</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="note-edit" style="display:none;">' +
            '<textarea class="notes-input note-edit-input">' + escHtml(p.text) + '</textarea>' +
            '<div class="note-actions" style="margin-top:6px;">' +
              '<button class="note-btn note-btn-dark note-btn-save">Uložit</button>' +
              '<button class="note-btn note-btn-cancel">Zrušit</button>' +
            '</div>' +
          '</div>';

        // Upravit
        item.querySelector('.note-btn-edit').addEventListener('click', function() {
          item.querySelector('.note-view').style.display = 'none';
          item.querySelector('.note-edit').style.display = '';
          item.querySelector('.note-edit-input').focus();
        });

        // Zrušit
        item.querySelector('.note-btn-cancel').addEventListener('click', function() {
          item.querySelector('.note-view').style.display = '';
          item.querySelector('.note-edit').style.display = 'none';
        });

        // Uložit
        item.querySelector('.note-btn-save').addEventListener('click', function() {
          if (!p.hraId) return;
          let nova = item.querySelector('.note-edit-input').value.trim();
          if (!nova) return;
          backlog[p.hraId].notes[p.index].text  = nova;
          backlog[p.hraId].notes[p.index].datum = new Date().toLocaleDateString('cs-CZ') + ' (upraveno)';
          ulozBacklog();
          zobrazStatistiky();
        });

        // Odebrat
        item.querySelector('.note-btn-remove').addEventListener('click', function() {
          if (!p.hraId) return;
          backlog[p.hraId].notes.splice(p.index, 1);
          ulozBacklog();
          zobrazStatistiky();
        });

        notesEl.appendChild(item);
      });
    }
  }
}

// ==========================================
// Toast
// ==========================================

function showToast(zprava) {
  let wrap  = document.getElementById('toast-wrap');
  let toast = document.createElement('div');
  toast.className   = 'toast';
  toast.textContent = zprava;
  wrap.appendChild(toast);
  setTimeout(function() {
    toast.style.opacity    = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(function() { toast.remove(); }, 300);
  }, 3000);
}

// ==========================================
// PWA
// ==========================================

function toggleMobileMenu() {
  let menu = document.getElementById('mobile-menu');
  if (menu) menu.classList.toggle('open');
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('sw.js').catch(function() {});
  });
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeModal();
});

// ==========================================
// Init
// ==========================================

document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('page-mylist').classList.add('page-hidden');
  document.getElementById('page-stats').classList.add('page-hidden');
  initVyhledavani();
  aktualizujStats();
  nactiObsah();
});