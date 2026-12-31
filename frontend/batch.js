// Analisis batch: unggah CSV/Excel, prediksi lewat /predict-batch,
// dashboard (donut, bar, wordcloud), tabel pratinjau, dan unduh hasil CSV.
// Dimuat SETELAH script.js.
(() => {
  const $ = id => document.getElementById(id);
  const MAX_ROWS = 500, MAX_BYTES = 2 * 1024 * 1024, CHUNK = 50, PAGE = 10;
  const LABELS = ['Positif', 'Negatif'], KEYS = ['pos', 'neg'];
  const COLORS = ['#16863f', '#c92a2a'];
  const el = {
    drop: $('drop'), file: $('file'), msg: $('drop-msg'), opts: $('b-opts'), col: $('col'), info: $('b-info'),
    run: $('b-run'), sample: $('sample-btn'), prog: $('b-prog'), bar: $('b-bar'), ptext: $('b-ptext'),
    err: $('b-error'), res: $('b-result'), flt: $('flt'), tbody: $('tbody'), pg: $('pg'),
    prev: $('prev'), next: $('next'), dl: $('dl'), cp: $('cp'),
  };

  let table = null;   // { name, header: [], rows: [[]] }
  let results = [];   // { idx, text, k, label, conf, probs }
  let running = false, loading = false, page = 0, filter = 'all';

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const showErr = msg => { el.err.textContent = msg; el.err.hidden = false; };
  const clearErr = () => { el.err.hidden = true; };

  // ---------- Membaca file ----------
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"' && cur === '') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += c;
    }
    if (q) throw new Error('Kutip CSV tidak lengkap. Periksa format berkas.');
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ''));
  }

  async function readExcel(file) {
    const upload = new FormData();
    upload.append('file', file);
    const response = await fetch('/read-excel', { method: 'POST', body: upload });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || 'File Excel tidak bisa dibaca.');
    return data.rows;
  }

  function guessCol(header, rows) {
    let i = header.findIndex(h => /^(ulasan|review|reviews|komentar|comment|comments|teks|text|content|isi|kalimat|tweet|opini|feedback)/i.test(h.trim()));
    if (i >= 0) return i;
    i = header.findIndex(h => /ulasan|review|komentar|comment|teks|text/i.test(h));
    if (i >= 0) return i;
    let best = 0, top = -1; // fallback: kolom bukan angka dengan teks rata-rata terpanjang
    header.forEach((_, c) => {
      const vals = rows.slice(0, 50).map(r => r[c] || '').filter(v => v.trim() && isNaN(v));
      const avg = vals.length ? vals.reduce((s, v) => s + v.length, 0) / vals.length : 0;
      if (avg > top) { top = avg; best = c; }
    });
    return best;
  }

  function setTable(name, rows) {
    if (rows.length < 2) throw new Error('empty');
    const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
    const header = Array.from({ length: width }, (_, i) => String(rows[0][i] ?? '').trim() || 'kolom_' + (i + 1));
    const data = rows.slice(1).map(r => Array.from({ length: width }, (_, i) => String(r[i] ?? '')));
    table = { name, header, rows: data };
    el.col.innerHTML = header.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('');
    el.col.value = guessCol(header, data);
    el.opts.hidden = false;
    el.drop.classList.add('has');
    el.msg.textContent = name;
    el.res.hidden = true; el.prog.hidden = true;
    updateInfo();
  }

  function updateInfo() {
    if (!table) return;
    const c = +el.col.value, filled = table.rows.filter(r => String(r[c] ?? '').trim()).length;
    const extra = filled > MAX_ROWS ? ` · hanya ${MAX_ROWS} ulasan pertama dianalisis` : '';
    el.info.textContent = `${table.rows.length} baris, ${filled} terisi${extra}`;
    if (!filled) {
      showErr(`Kolom "${table.header[c]}" kosong. Pilih kolom lain yang berisi teks ulasan.`);
      el.run.disabled = true;
    } else { clearErr(); el.run.disabled = running; }
  }

  function resetFile() {
    table = null; results = [];
    el.run.disabled = true; el.opts.hidden = true; el.res.hidden = true; el.prog.hidden = true;
    el.drop.classList.remove('has');
    el.msg.textContent = 'Seret file ke sini atau klik untuk memilih';
    clearErr();
  }

  async function handleFile(file) {
    if (running || loading || !file) return;
    resetFile();
    el.file.value = '';
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) return showErr('Format file tidak didukung. Gunakan .csv, .xlsx, atau .xls.');
    if (file.size === 0) return showErr('File kosong. Pilih file yang berisi ulasan.');
    if (file.size > MAX_BYTES) return showErr('Ukuran file terlalu besar (maksimal 2 MB).');
    loading = true;
    try {
      const rows = /\.csv$/i.test(file.name) ? parseCSV(await file.text()) : await readExcel(file);
      setTable(file.name, rows);
    } catch (error) {
      showErr(error.message === 'empty' ? 'File hanya berisi judul kolom atau kosong. Tambahkan baris ulasan.' : error.message);
    } finally { loading = false; }
  }

  function setProgress(done, total) {
    el.bar.style.width = (done / total * 100) + '%';
    el.ptext.textContent = `${done}/${total} ulasan`;
  }

  async function run() {
    if (!table || running) return;
    clearErr();
    const c = +el.col.value, items = [];
    table.rows.forEach((r, i) => { const t = String(r[c] ?? '').trim(); if (t) items.push({ idx: i, text: t.slice(0, 1000) }); });
    const use = items.slice(0, MAX_ROWS);
    if (!use.length) return showErr(`Kolom "${table.header[c]}" kosong. Pilih kolom lain yang berisi teks ulasan.`);

    running = true; results = [];
    el.run.disabled = true; el.run.querySelector('span').textContent = 'Menganalisis…';
    el.file.disabled = true; el.col.disabled = true; el.sample.disabled = true;
    el.prog.hidden = false; el.res.hidden = true; setProgress(0, use.length);
    try {
      const out = [];
      for (let start = 0; start < use.length; start += CHUNK) {
        const chunk = use.slice(start, start + CHUNK);
        const data = await postJSON('/predict-batch', { texts: chunk.map(item => item.text) });
        if (!Array.isArray(data.results) || data.results.length !== chunk.length) {
          throw new Error('Jumlah hasil prediksi berbeda dari jumlah ulasan yang dikirim.');
        }
        data.results.forEach((prediction, i) => out.push({ ...chunk[i], ...readPrediction(prediction) }));
        setProgress(out.length, use.length);
      }
      results = out;
      page = 0; filter = 'all'; el.flt.value = 'all';
      el.res.hidden = false;
      render();
      el.res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      el.res.hidden = true;
      showErr(error.name === 'TimeoutError' ? 'Waktu analisis habis. Coba unggah lebih sedikit ulasan.' : error.message);
    } finally {
      running = false;
      el.file.disabled = false; el.col.disabled = false; el.sample.disabled = false;
      el.run.querySelector('span').textContent = 'Analisis file'; el.run.disabled = false;
      el.prog.hidden = true;
    }
  }

  // ---------- Dashboard ----------
  const STOP = new Set(('yang dan di ke dari ini itu untuk pada dengan ada tidak juga saya aku kamu nya banget sangat sekali tapi tetapi atau karena jadi bisa sudah udah belum lebih agar dalam oleh akan saja aja gak ga nggak enggak tak mau lagi kalau kalo jika para sih deh dong kok lah pun yg dg dgn krn tp utk apa kan nih tuh yah mah bikin buat pas masih bagi seperti sama tiap setiap dapat harus padahal walau saat ketika setelah sebelum hanya cuma lalu terus kita kami mereka dia anda the and to of in is it this that for with was are be on my so but very too have has its you at as not just app all any can get got out one our they them then there their what when which who will would banyak semua benar every keep always even constant').split(' '));

  function words(texts) {
    const f = new Map();
    texts.forEach(t => (t.toLowerCase().match(/\p{L}{3,}/gu) || []).forEach(w => { if (!STOP.has(w)) f.set(w, (f.get(w) || 0) + 1); }));
    return [...f].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 45);
  }

  function cloud(box, list, palette) {
    box.innerHTML = '';
    if (!list.length) { box.innerHTML = '<p class="small empty">Belum ada kata untuk ditampilkan.</p>'; return; }
    const W = box.clientWidth, H = box.clientHeight, max = list[0][1], min = list[list.length - 1][1], placed = [];
    list.forEach(([w, n], rank) => {
      let size = 14 + (max === min ? 10 : (n - min) / (max - min) * 26);
      for (let attempt = 0; attempt < 3; attempt++, size *= .8) {
        const wd = w.length * size * .62 + 8, ht = size * 1.2;
        let spot = null;
        for (let a = 0; a < 420 && !spot; a += .3) {
          const r = 2.4 * a, x = W / 2 + r * Math.cos(a) * 1.7 - wd / 2, y = H / 2 + r * Math.sin(a) - ht / 2;
          if (x < 0 || y < 0 || x + wd > W || y + ht > H) continue;
          if (placed.some(p => !(x + wd < p.x || p.x + p.w < x || y + ht < p.y || p.y + p.h < y))) continue;
          spot = { x, y, w: wd, h: ht };
        }
        if (!spot) continue;
        placed.push(spot);
        const s = document.createElement('span');
        s.textContent = w; s.title = `${w}: ${n}×`;
        s.style.cssText = `left:${spot.x}px;top:${spot.y}px;font-size:${size}px;color:${palette[rank % palette.length]}`;
        box.appendChild(s);
        break;
      }
    });
  }

  function renderClouds() {
    const pos = results.filter(r => r.k === 0).map(r => r.text), neg = results.filter(r => r.k === 1).map(r => r.text);
    $('wc-pos-n').textContent = `${pos.length} ulasan`; $('wc-neg-n').textContent = `${neg.length} ulasan`;
    cloud($('cloud-pos'), words(pos), ['#16863f', '#0f6b31', '#2fa35a', '#0b0b0b']);
    cloud($('cloud-neg'), words(neg), ['#c92a2a', '#9f1d1d', '#e05252', '#0b0b0b']);
  }

  function render() {
    const n = results.length, counts = [0, 0];
    results.forEach(r => counts[r.k]++);
    const pct = c => n ? c / n * 100 : 0, avg = n ? results.reduce((s, r) => s + r.conf, 0) / n : 0;

    $('b-stats').innerHTML =
      `<div class="sc"><span class="cap">TOTAL</span><b>${n}</b><span class="small">ulasan dianalisis</span></div>` +
      counts.map((c, i) => `<div class="sc ${KEYS[i]}"><span class="cap">${LABELS[i].toUpperCase()}</span><b>${c}</b><span class="small">${pct(c).toFixed(1)}%</span></div>`).join('') +
      `<div class="sc"><span class="cap">RATA-RATA YAKIN</span><b>${avg.toFixed(0)}%</b><span class="small">keyakinan model</span></div>`;
    $('b-total').textContent = `${n} ulasan`;

    // Donut (keliling lingkaran = 100)
    let off = 25, segs = '';
    counts.forEach((c, i) => {
      const p = pct(c);
      if (p > 0) segs += `<circle cx="21" cy="21" r="15.9155" fill="none" stroke="${COLORS[i]}" stroke-width="8" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${off}"><title>${LABELS[i]}: ${c}</title></circle>`;
      off -= p;
    });
    $('donut').innerHTML = `<svg viewBox="0 0 42 42" role="img" aria-label="Diagram donat proporsi sentimen">
      <circle cx="21" cy="21" r="20.2" fill="none" stroke="#0b0b0b" stroke-width=".7"/>
      <circle cx="21" cy="21" r="11.6" fill="none" stroke="#0b0b0b" stroke-width=".7"/>
      <g transform="rotate(0 21 21)">${segs}</g>
      <text x="21" y="22" text-anchor="middle" font-family="Silkscreen,monospace" font-weight="700" font-size="6.5" fill="#0b0b0b">${n}</text>
      <text x="21" y="27" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="2.6" fill="#555">ulasan</text></svg>`;
    $('legend').innerHTML = counts.map((c, i) =>
      `<li><span class="sw" style="background:${COLORS[i]}"></span><b>${LABELS[i]}</b> ${c} (${pct(c).toFixed(1)}%)</li>`).join('');

    // Bar horizontal
    $('hbars').innerHTML = counts.map((c, i) =>
      `<div class="hbar"><span>${LABELS[i]}</span><div class="t"><i style="background:${COLORS[i]}"></i></div><b>${c}</b></div>`).join('');
    const fills = [...$('hbars').querySelectorAll('i')], mx = Math.max(...counts, 1);
    requestAnimationFrame(() => fills.forEach((f, i) => { f.style.width = (counts[i] / mx * 100) + '%'; }));

    renderClouds();
    renderTable();
  }

  function renderTable() {
    const rows = results.filter(r => filter === 'all' || r.k === +filter);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    page = Math.min(page, pages - 1);
    const slice = rows.slice(page * PAGE, page * PAGE + PAGE);
    el.tbody.innerHTML = slice.length ? slice.map(r => {
      const text = r.text.length > 110 ? r.text.slice(0, 110) + '…' : r.text;
      const tag = `<span class="tag ${KEYS[r.k]}">${r.label}</span>`;
      return `<tr><td class="n">${r.idx + 1}</td><td title="${esc(r.text)}">${esc(text)}</td><td>${tag}</td><td class="n">${r.conf.toFixed(1)}%</td></tr>`;
    }).join('') : '<tr><td colspan="4" class="small">Tidak ada data untuk filter ini.</td></tr>';
    el.pg.textContent = `Hal ${page + 1}/${pages}`;
    el.prev.disabled = page === 0; el.next.disabled = page >= pages - 1;
    $('t-count').textContent = `${rows.length} baris`;
  }

  // ---------- Ekspor CSV ----------
  const csvCell = v => { v = String(v ?? ''); if (/^\s*[=+@-]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function buildCSV() {
    const by = new Map(results.map(r => [r.idx, r]));
    const head = [...table.header, 'sentimen', 'keyakinan_persen', 'prob_positif_persen', 'prob_negatif_persen'];
    const lines = [head.map(csvCell).join(',')];
    table.rows.forEach((row, i) => {
      const r = by.get(i);
      const extra = r ? [r.label, r.conf.toFixed(1), ...r.probs.map(p => p.toFixed(1))] : ['', '', '', ''];
      lines.push([...row, ...extra].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }
  const flash = (b, msg) => {
    if (b.dataset.busy) return; b.dataset.busy = 1;
    const s = b.querySelector('span'), old = s.textContent; s.textContent = msg;
    setTimeout(() => { s.textContent = old; delete b.dataset.busy; }, 1600);
  };
  el.dl.addEventListener('click', () => {
    if (!results.length) return;
    const base = table.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'data';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buildCSV()], { type: 'text/csv;charset=utf-8' }));
    a.download = `hasil_sentimen_${base}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    flash(el.dl, 'Diunduh!');
  });
  el.cp.addEventListener('click', async () => {
    if (!results.length) return;
    const t = buildCSV().replace(/^\uFEFF/, '');
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; }
    catch {
      const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(a); a.select();
      try { ok = document.execCommand('copy'); } catch {}
      a.remove();
    }
    flash(el.cp, ok ? 'Tersalin!' : 'Gagal menyalin');
  });

  // ---------- Event ----------
  el.drop.addEventListener('click', () => el.file.click());
  el.drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.file.click(); } });
  el.file.addEventListener('change', () => handleFile(el.file.files[0]));
  ['dragenter', 'dragover'].forEach(t => el.drop.addEventListener(t, e => { e.preventDefault(); el.drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => el.drop.addEventListener(t, e => { e.preventDefault(); el.drop.classList.remove('over'); }));
  el.drop.addEventListener('drop', e => handleFile(e.dataTransfer.files[0]));
  el.col.addEventListener('change', updateInfo);
  el.run.addEventListener('click', run);
  el.flt.addEventListener('change', () => { filter = el.flt.value; page = 0; renderTable(); });
  el.prev.addEventListener('click', () => { page--; renderTable(); });
  el.next.addEventListener('click', () => { page++; renderTable(); });
  el.sample.addEventListener('click', async () => {
    if (running || loading) return;
    resetFile(); loading = true;
    try {
      const r = await fetch(el.sample.dataset.url);
      if (!r.ok) throw 0;
      setTable('sample_reviews.csv', parseCSV(await r.text()));
    } catch { showErr('Data sampel tidak ditemukan. Pastikan static/sample_reviews.csv ada.'); }
    finally { loading = false; }
  });

  let lastW = 0, t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => { const w = $('cloud-pos').clientWidth; if (results.length && !el.res.hidden && w !== lastW) { lastW = w; renderClouds(); } }, 200);
  });
})();
