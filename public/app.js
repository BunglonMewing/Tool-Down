const form = document.querySelector('#scrape-form');
const urlInput = document.querySelector('#media-url');
const urlError = document.querySelector('#url-error');
const categorySelect = document.querySelector('#category');
const providerSelect = document.querySelector('#provider');
const submitButton = document.querySelector('#submit-btn');
const resultArea = document.querySelector('#result-area');
const coverageList = document.querySelector('#coverage-list');
const clearButton = document.querySelector('#clear-url');
const serviceState = document.querySelector('#service-state');
let providersByCategory = {};
let currentDownloadUrl = null;
let currentMediaType = null;

function setService(ok, message, pending = false) {
  serviceState.textContent = message;
  serviceState.previousElementSibling.className = `status-dot${ok ? ' ok' : pending ? '' : ' err'}`;
}
function categoryLabel(value) {
  return ({ applemusic: 'Apple Music', bandcamp: 'Bandcamp', bilibili: 'Bilibili', douyin: 'Douyin', facebook: 'Facebook', instagram: 'Instagram', pinterest: 'Pinterest', pixiv: 'Pixiv', reddit: 'Reddit', rednote: 'Rednote', soundcloud: 'SoundCloud', spotify: 'Spotify', terabox: 'TeraBox', threads: 'Threads', tiktok: 'TikTok', twitter: 'X / Twitter', youtube: 'YouTube' })[value] || value;
}
async function loadCategories() {
  categorySelect.disabled = true;
  categorySelect.replaceChildren(new Option('Memuat kategori…', ''));
  coverageList.className = 'coverage-list';
  coverageList.textContent = 'Menghubungi layanan kategori…';
  setService(false, 'Memeriksa layanan', true);
  try {
    const response = await fetch('/api/categories', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.categories || typeof payload.categories !== 'object') {
      const detail = typeof payload.detail === 'string' ? payload.detail : payload.detail?.message;
      throw new Error(detail || `Server kategori merespons dengan status ${response.status}.`);
    }
    providersByCategory = payload.categories;
    const names = Object.keys(providersByCategory).filter((name) => !['resolver', 'comic', 'anime'].includes(name));
    if (!names.length) throw new Error('Layanan merespons, tetapi belum menyediakan kategori media.');
    categorySelect.replaceChildren(new Option('Pilih platform', ''));
    names.forEach((name) => categorySelect.add(new Option(categoryLabel(name), name)));
    categorySelect.disabled = false;
    coverageList.replaceChildren(...names.map((name) => { const chip = document.createElement('span'); chip.className = 'platform-chip'; chip.textContent = categoryLabel(name); return chip; }));
    setService(true, 'Layanan tersedia');
  } catch (error) {
    const detail = error?.name === 'TimeoutError'
      ? 'Waktu tunggu habis saat menghubungi layanan kategori.'
      : error?.message === 'Failed to fetch' || error?.name === 'TypeError'
        ? 'Proxy lokal tidak merespons. Jalankan “node server.js”, lalu buka http://localhost:4173 (jangan buka public/index.html langsung).'
        : error?.message || 'Terjadi kendala saat memuat kategori.';
    categorySelect.replaceChildren(new Option('Kategori tidak tersedia', ''));
    categorySelect.disabled = true;
    coverageList.replaceChildren();
    const message = document.createElement('p');
    message.className = 'coverage-error';
    message.setAttribute('role', 'alert');
    message.textContent = detail;
    const retry = document.createElement('button');
    retry.className = 'retry-btn';
    retry.type = 'button';
    retry.textContent = 'Coba muat ulang';
    retry.addEventListener('click', loadCategories, { once: true });
    coverageList.append(message, retry);
    coverageList.className = 'coverage-list state-message error';
    setService(false, 'Kategori gagal dimuat');
  }
}
categorySelect.addEventListener('change', () => {
  const providers = providersByCategory[categorySelect.value] || [];
  providerSelect.replaceChildren(new Option('Otomatis', 'auto'), ...providers.map((provider) => new Option(provider, provider)));
  providerSelect.disabled = !providers.length;
});
urlInput.addEventListener('input', () => {
  clearButton.hidden = !urlInput.value;
  if (urlError.textContent) urlError.textContent = '';
});
clearButton.addEventListener('click', () => { urlInput.value = ''; clearButton.hidden = true; urlError.textContent = ''; urlInput.focus(); });

function safeHttpUrl(value) {
  try { const parsed = new URL(value); return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null; } catch { return null; }
}
function safeDownloadUrl(value) {
  return typeof value === 'string' ? safeHttpUrl(value) : null;
}
function setLoading() {
  resultArea.hidden = false;
  resultArea.innerHTML = '<div class="state-message loading" role="status">Meminta hasil dari provider. Ini bisa memerlukan beberapa saat.</div>';
}
function showError(message) {
  resultArea.hidden = false;
  const box = document.createElement('div'); box.className = 'state-message error'; box.setAttribute('role', 'alert'); box.textContent = message; resultArea.replaceChildren(box);
}
function resultHeadFor(data) {
  const head = document.createElement('div'); head.className = 'result-head';
  const thumbUrl = safeDownloadUrl(data?.thumbnail || data?.cover || data?.image);
  if (thumbUrl) { const image = document.createElement('img'); image.className = 'result-thumb'; image.src = thumbUrl; image.alt = ''; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.replaceWith(Object.assign(document.createElement('div'), { className: 'result-thumb-placeholder', textContent: 'MEDIA' })); head.append(image); }
  else { const placeholder = document.createElement('div'); placeholder.className = 'result-thumb-placeholder'; placeholder.textContent = (String(data?.type || data?.media_type || 'media')).toUpperCase().slice(0, 6); head.append(placeholder); }
  const info = document.createElement('div'); const titleEl = document.createElement('div'); titleEl.className = 'result-title'; titleEl.textContent = String(data?.title || data?.name || 'Media ditemukan'); const meta = document.createElement('div'); meta.className = 'result-meta'; meta.textContent = String(data?.type || data?.media_type || 'media'); info.append(titleEl, meta); head.append(info);
  return head;
}
function playerControls(type, streamUrl) {
  const isVideo = type === 'video' || type === 'video_url' || type === 'mp4' || type === 'stream';
  currentMediaType = type;
  currentDownloadUrl = streamUrl;

  const controls = document.createElement('div'); controls.className = 'player-controls';

  if (isVideo && streamUrl) {
    const player = document.createElement('video');
    player.className = 'result-video';
    player.controls = true;
    player.preload = 'metadata';
    player.playsInline = true;
    player.src = streamUrl;
    player.setAttribute('playsinline', '');
    player.width = 100;
    player.height = 56;
    controls.append(player);
  } else if (streamUrl) {
    const audio = document.createElement('audio');
    audio.className = 'result-audio';
    audio.controls = true;
    audio.preload = 'metadata';
    audio.src = streamUrl;
    controls.append(audio);
  }

  const actions = document.createElement('div'); actions.className = 'player-actions';
  if (streamUrl) {
    const playBtn = document.createElement('button'); playBtn.className = 'primary play-btn'; playBtn.type = 'button'; playBtn.textContent = isVideo ? 'Putar video' : 'Putar audio'; playBtn.addEventListener('click', () => { const media = controls.querySelector(isVideo ? 'video' : 'audio'); if (media) media.play().catch(() => {}); });
    const dlBtn = document.createElement('a'); dlBtn.className = 'primary download-btn'; dlBtn.href = streamUrl; dlBtn.download = ''; dlBtn.rel = 'noopener'; dlBtn.textContent = 'Unduh'; actions.append(playBtn, dlBtn);
  } else {
    const note = document.createElement('p'); note.className = 'field-help'; note.textContent = 'Provider mengembalikan metadata, tetapi tidak memberikan tautan media yang dapat diputar atau diunduh.'; actions.append(note);
  }
  controls.append(actions);
  return controls;
}
function renderResult(payload) {
  const data = payload?.result ?? payload?.data ?? payload;
  if (payload?.status === false || payload?.success === false) throw new Error(payload?.message || data?.message || 'Provider tidak menemukan media.');
  const head = resultHeadFor(data);

  const items = Array.isArray(data?.downloads) ? data.downloads : Array.isArray(data?.links) ? data.links : [];
  const list = document.createElement('div'); list.className = 'downloads';
  let streamUrl = null;
  for (const item of items) {
    const href = safeDownloadUrl(item?.url || item?.download_url || item?.link);
    if (!href) continue;
    const link = document.createElement('a'); link.className = 'download-link'; link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer';
    const label = document.createElement('span'); label.textContent = [item.quality, item.type].filter(Boolean).join(' · ') || 'Buka hasil';
    const action = document.createElement('span'); action.textContent = 'Buka ↗';
    link.append(label, action); list.append(link);
    if (!streamUrl) streamUrl = href;
  }
  if (!items.length && safeDownloadUrl(data?.url || data?.download_url)) {
    const link = document.createElement('a'); link.className = 'download-link'; link.href = safeDownloadUrl(data.url || data.download_url); link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Buka tautan hasil ↗'; list.append(link);
    if (!streamUrl) streamUrl = safeDownloadUrl(data.url || data.download_url);
  }

  const section = document.createElement('div'); section.append(head);
  section.append(playerControls(String(data?.type || data?.media_type || 'media'), streamUrl));
  if (list.children.length) section.append(list); else { const note = document.createElement('p'); note.className = 'field-help'; note.textContent = 'Provider mengembalikan metadata, tetapi tidak memberikan tautan unduh yang dapat dibuka.'; section.append(note); }
  resultArea.replaceChildren(section);
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const cleanUrl = safeHttpUrl(urlInput.value.trim());
  if (!cleanUrl) { urlError.textContent = 'Masukkan tautan HTTP atau HTTPS yang valid.'; urlInput.focus(); return; }
  if (!categorySelect.value) { showError('Pilih platform terlebih dahulu.'); categorySelect.focus(); return; }
  urlError.textContent = '';
  submitButton.disabled = true; submitButton.querySelector('.btn-label').textContent = 'Sedang mencari…'; setLoading();
  try {
    const response = await fetch('/api/scrape', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ category: categorySelect.value, url: cleanUrl, provider: providerSelect.value }), signal: AbortSignal.timeout(95000) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) { const detail = typeof payload.detail === 'string' ? payload.detail : payload.detail?.message; throw new Error(detail || `Scraper merespons dengan status ${response.status}.`); }
    renderResult(payload);
  } catch (error) {
    showError(error?.name === 'TimeoutError' ? 'Permintaan melewati batas waktu. Coba provider lain atau ulangi nanti.' : error.message || 'Permintaan gagal. Periksa koneksi dan coba lagi.');
  } finally {
    submitButton.disabled = false; submitButton.querySelector('.btn-label').textContent = 'Cari media';
  }
});
loadCategories();
