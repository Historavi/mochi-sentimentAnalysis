// ---- Mochi calico pixel ----
// Digambar dari kotak-kotak 4x4 di viewBox 220x190. Nama kelas (.tail .body .earL .earR .eyes .m .tear .blush) sama dengan kucing lama, jadi semua animasi CSS tetap berlaku.
(() => {
  const U = 4;
  const S = { dark: '#d8cfc0', light: '#ffffff', base: '#f8f2e8', line: '#3d2c22', eye: '#8a6a12', ink: '#3d2c22' };
  const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const tri = (a, b, c) => (x, y) => {
    const s = (p, q) => (x - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (y - q[1]);
    const d = [s(a, b), s(b, c), s(c, a)];
    return !(d.some(v => v < 0) && d.some(v => v > 0));
  };
  const px = (x, y, color, w = 1, h = 1) => `<rect x="${x * U}" y="${y * U}" width="${w * U}" height="${h * U}" fill="${color}"/>`;
  const map = (cells, color) => cells.map(([x, y]) => px(x, y, color)).join('');

  // Bentuk: garis tepi otomatis, isi ditentukan fungsi warna
  function shape(inside, paint) {
    let out = '';
    for (let y = 0; y < 47; y++) for (let x = 0; x < 58; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      out += px(x, y, edge ? S.line : paint(x, y));
    }
    return out;
  }

  const head = oval(27, 23, 15.3, 12.2), torso = oval(27, 36, 15.8, 9.4);
  const ORANGE = '#e8923a', BROWN = '#46382f';

  // Bulu calico: bercak oranye dan cokelat di atas dasar krem
  const fur = isHead => (x, y) => {
    if (oval(17, 16, 9, 8)(x, y) || oval(38, 37, 7, 6)(x, y)) return ORANGE;
    if (oval(38, 17, 9, 8)(x, y) || oval(15, 38, 6, 5)(x, y)) return BROWN;
    if (isHead ? oval(27, 29, 7, 4)(x, y) : oval(27, 37, 8, 7)(x, y)) return S.light;
    if (!(isHead ? head : torso)(x + 2, y + 2)) return S.dark; // bayangan bawah
    if (isHead && oval(20, 15, 4, 2)(x, y)) return S.light;    // kilau atas
    return S.base;
  };

  const ear = (a, b, c, inner) => shape(tri(a, b, c), (x, y) => tri(...inner)(x, y) ? '#f4a3b0' : S.dark);
  const earL = ear([13, 20], [14, 5], [25, 13], [[15, 16], [16, 9], [21, 13]]);
  const earR = ear([41, 20], [40, 5], [29, 13], [[39, 16], [38, 9], [33, 13]]);

  // Ekor mengikuti kurva bezier
  const pts = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29, m = 1 - t;
    return [(m ** 3 * 164 + 3 * m * m * t * 207 + 3 * m * t * t * 208 + t ** 3 * 186) / U,
            (m ** 3 * 152 + 3 * m * m * t * 146 + 3 * m * t * t * 102 + t ** 3 * 92) / U];
  });
  const tail = shape((x, y) => pts.some(p => Math.hypot(x - p[0], y - p[1]) <= 2.4), (x, y) => y < 26 ? S.dark : S.base);

  // Wajah
  const eye = x => px(x, 21, S.line, 5, 6) + px(x + 1, 20, S.line, 3) + px(x + 1, 27, S.line, 3)
    + px(x + 1, 22, S.eye, 3, 4) + px(x + 2, 22, '#0b0b0b', 1, 4) + px(x + 1, 22, '#fff', 2, 2);
  const happyEye = x => map([[x, 25], [x + 1, 23], [x + 2, 22], [x + 3, 23], [x + 4, 25], [x + 1, 24], [x + 3, 24]], S.ink);
  const sadEye = x => px(x, 23, S.line, 5, 5) + px(x + 1, 24, S.eye, 3, 3) + px(x + 1, 24, '#fff', 2, 2);

  const svg = `<g shape-rendering="crispEdges">
    <ellipse cx="110" cy="182" rx="72" ry="6" fill="#000" opacity=".14"/>
    <g class="tail">${tail}</g>
    <g class="body">
      ${shape(torso, fur(false))}
      ${px(19, 43, S.line, 6)}${px(30, 43, S.line, 6)}
      <g class="ears"><g class="earL">${earL}</g><g class="earR">${earR}</g></g>
      ${shape(head, fur(true))}
      <g class="face">
        <g class="eyes n">${eye(18)}${eye(32)}</g>
        <g class="eyes h">${happyEye(18)}${happyEye(32)}</g>
        <g class="eyes s">${sadEye(18)}${sadEye(32)}
          ${map([[18, 21], [19, 21], [20, 20], [21, 20], [22, 19], [36, 21], [35, 21], [34, 20], [33, 20], [32, 19]], S.ink)}
          <g class="tear">${px(22, 28, '#59b7f2', 1, 3)}${px(21, 29, '#59b7f2', 3)}</g>
        </g>
        ${px(26, 27, '#e8677f', 3)}${px(27, 28, '#e8677f')}
        <g class="m n">${map([[24, 29], [25, 30], [26, 30], [27, 29], [28, 30], [29, 30], [30, 29]], S.ink)}</g>
        <g class="m h">${px(24, 29, S.ink, 7)}${px(25, 30, '#e8677f', 5, 2)}${px(26, 32, S.ink, 3)}</g>
        <g class="m s">${map([[24, 32], [25, 31], [26, 30], [27, 30], [28, 30], [29, 31], [30, 32]], S.ink)}</g>
        ${[[9, 26], [10, 26], [11, 27], [12, 27], [9, 31], [10, 30], [11, 30], [12, 29]]
          .map(([x, y]) => px(x, y, S.line) + px(54 - x, y, S.line)).join('')}
        <rect class="blush" x="56" y="108" width="20" height="8"/>
        <rect class="blush" x="144" y="108" width="20" height="8"/>
      </g>
    </g>
  </g>`;
  document.querySelector('#stage .cat').innerHTML = svg;
})();

// ---- Cute particles (kept clear of the title) ----
const pc = document.getElementById('particles');
const GLYPHS = ['✦', '♥', '✧', '✿', '★', '♡'], ICONS = ['paw-print', 'fish', 'heart', 'star'];
const spots = [];
for (let n = 0, t = 0; n < 28 && t < 600; t++) {
  const x = 3 + Math.random() * 94, y = 4 + Math.random() * 88;
  if (x > 24 && x < 76 && y > 16 && y < 84) continue;
  if (spots.some(s => Math.hypot(s[0] - x, (s[1] - y) * .6) < 9)) continue;
  spots.push([x, y]); n++;
  const useIcon = Math.random() < .4;
  const el = document.createElement(useIcon ? 'i' : 'span');
  if (useIcon) el.dataset.lucide = ICONS[n % ICONS.length]; else el.textContent = GLYPHS[n % GLYPHS.length];
  el.className = 'p' + (Math.random() < .35 ? ' soft' : '');
  el.style.cssText = `left:${x}%;top:${y}%;font-size:${14 + Math.random() * 18}px;--t:${3 + Math.random() * 3}s;--d:-${Math.random() * 4}s;--r:${Math.random() * 24 - 12}deg`;
  pc.appendChild(el);
}
const hero = document.getElementById('home');
hero.addEventListener('pointermove', e => {
  const r = hero.getBoundingClientRect();
  pc.style.transform = `translate(${-((e.clientX - r.left) / r.width - .5) * 24}px,${-((e.clientY - r.top) / r.height - .5) * 24}px)`;
});
window.lucide?.createIcons();

const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -80px 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// ---- Mochi the cat ----
const stage = document.getElementById('stage'), say = document.getElementById('say'), hearts = document.getElementById('hearts');
let typer, heartTimer;
function speak(msg) {
  clearInterval(typer); say.textContent = ''; let i = 0;
  typer = setInterval(() => { say.textContent = msg.slice(0, ++i); if (i >= msg.length) clearInterval(typer); }, 28);
}
function burst() {
  for (let i = 0; i < 7; i++) setTimeout(() => {
    const h = document.createElement('span');
    h.className = 'heart'; h.textContent = '♥';
    h.style.left = 30 + Math.random() * 40 + '%';
    h.style.setProperty('--x', (Math.random() * 80 - 40) + 'px');
    h.style.setProperty('--r', (Math.random() * 40 - 20) + 'deg');
    hearts.appendChild(h); setTimeout(() => h.remove(), 2000);
  }, i * 160);
}
const LINES = {
  neutral: 'Halo! Tempel komentar, aku baca.',
  happy: 'Purr! Komentar manis. Aku senang!',
  sad: 'Hiks... itu terasa menyakitkan.',
};
// Suara kucing sintetis (WebAudio), default mati.
// Sumber suara gergaji lewat 3 filter formant yang bergeser (huruf m-e-o-w), nada naik lalu turun, getar halus, dan sedikit napas.
// neutral = "miaw" anak kucing, happy = "mrrp!" dua kali dengan trill, sad = rengekan panjang yang menurun, pet = dengkuran.
let actx = null, soundOn = false, lastMeow = 0;
const MEOWS = {
  neutral: [{ t: 0, d: .62, f0: [640, 1000, 700], f1: [380, 780, 480], f2: [1150, 2450, 1100], vib: 5 }],
  happy: [
    { t: 0, d: .17, f0: [780, 1150, 1000], f1: [450, 760, 600], f2: [1500, 2500, 1900], trill: 26 },
    { t: .21, d: .24, f0: [900, 1320, 1100], f1: [450, 820, 600], f2: [1500, 2600, 1900], trill: 26 },
  ],
  sad: [{ t: 0, d: 1.2, f0: [1000, 800, 430], f1: [420, 690, 380], f2: [1700, 2050, 950], vib: 7 }],
};
function noiseSource(ctx, dur) {
  const buf = ctx.createBuffer(1, Math.max(1, Math.ceil(ctx.sampleRate * dur)), ctx.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; return src;
}
function renderMeow(ctx, out, kind, t0) {
  const master = ctx.createGain(); master.gain.value = 1.7; master.connect(out);
  (MEOWS[kind] || MEOWS.neutral).forEach(n => {
    const s = t0 + n.t, e = s + n.d, pk = s + n.d * .35;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.f0[0], s);
    osc.frequency.exponentialRampToValueAtTime(n.f0[1], pk);
    osc.frequency.exponentialRampToValueAtTime(n.f0[2], e);
    const stops = [osc];
    if (n.vib) { // getar nada
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = n.vib; lg.gain.value = 16;
      l.connect(lg); lg.connect(osc.frequency); stops.push(l);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(.0001, s); env.gain.exponentialRampToValueAtTime(1, s + .05);
    env.gain.exponentialRampToValueAtTime(.7, s + n.d * .7); env.gain.exponentialRampToValueAtTime(.0001, e);
    let src = env; osc.connect(env);
    if (n.trill) { // "rrr"
      const tr = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      tr.gain.value = .6; l.frequency.value = n.trill; lg.gain.value = .4;
      l.connect(lg); lg.connect(tr.gain); env.connect(tr); src = tr; stops.push(l);
    }
    [[n.f1, 8, 1], [n.f2, 10, .6], [[3300, 3300, 3300], 12, .2]].forEach(([f, q, g]) => {
      const bp = ctx.createBiquadFilter(), gn = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = q; gn.gain.value = g;
      bp.frequency.setValueAtTime(f[0], s); bp.frequency.linearRampToValueAtTime(f[1], pk); bp.frequency.linearRampToValueAtTime(f[2], e);
      src.connect(bp); bp.connect(gn); gn.connect(master);
    });
    // napas halus
    const ns = noiseSource(ctx, n.d + .1), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 3000; nf.Q.value = .8;
    ng.gain.setValueAtTime(.0001, s); ng.gain.exponentialRampToValueAtTime(.05, s + .05); ng.gain.exponentialRampToValueAtTime(.0001, e);
    ns.connect(nf); nf.connect(ng); ng.connect(master); stops.push(ns);
    stops.forEach(x => { x.start(s); x.stop(e + .1); });
  });
}
function renderPurr(ctx, out, t0, dur = 1.5) {
  const ns = noiseSource(ctx, dur), bp = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), env = ctx.createGain();
  ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 130; bp.Q.value = .8;
  g.gain.value = .5; l.frequency.value = 24; lg.gain.value = .5; l.connect(lg); lg.connect(g.gain); // denyut 24x per detik
  env.gain.setValueAtTime(.0001, t0); env.gain.exponentialRampToValueAtTime(1.3, t0 + .25);
  env.gain.setValueAtTime(1.3, t0 + dur - .4); env.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  ns.connect(bp); bp.connect(g); g.connect(env); env.connect(out);
  [ns, l].forEach(x => { x.start(t0); x.stop(t0 + dur + .05); });
}
function meow(kind) {
  if (!soundOn || !actx) return;
  if (performance.now() - lastMeow < 500) return;
  lastMeow = performance.now();
  renderMeow(actx, actx.destination, kind, actx.currentTime + .02);
}
function purr() {
  if (!soundOn || !actx) return;
  renderPurr(actx, actx.destination, actx.currentTime + .3);
}
let current = 'neutral';
function setMood(m, msg) {
  if (m === current && !msg) return;
  if (m !== current) meow(m);
  current = m; stage.dataset.mood = m; speak(msg || LINES[m]);
  clearInterval(heartTimer);
  if (m === 'happy') { burst(); heartTimer = setInterval(burst, 2200); }
}
speak(LINES.neutral);

// Kata kasar (Indonesia + Inggris)
const BAD = /\b(anjing|anjir|bangsat|bajingan|goblok|tolol|bodoh|brengsek|kampret|sialan|babi|tai|kontol|memek|asu|bego|idiot|stupid|fuck\w*|shit\w*|bitch|asshole|damn|crap)\b/i;
const rude = t => BAD.test(t);

// Mood dasar = suasana hati dari ketikan / hasil analisis. Klik kartu hanya pratinjau sementara.
let base = 'neutral', baseMsg = LINES.neutral, revertTimer;
document.querySelectorAll('.mood').forEach(b => b.addEventListener('click', () => {
  clearTimeout(revertTimer);
  setMood(b.dataset.m, LINES[b.dataset.m]);
  stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  revertTimer = setTimeout(() => setMood(base, baseMsg), 4000);
}));

// Elus Mochi: klik kucingnya
let petTimer;
function pet() {
  stage.classList.add('petting');
  speak('Purrrr... enak dielus~');
  burst(); meow('happy'); purr();
  clearTimeout(petTimer);
  petTimer = setTimeout(() => {
    stage.classList.remove('petting');
    speak(current === base ? baseMsg : LINES[current]);
  }, 1800);
}
const catEl = stage.querySelector('.cat');
catEl.addEventListener('click', pet);
catEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pet(); } });

// ---- Form ----
const form = document.getElementById('form'), text = document.getElementById('text');
const btn = document.getElementById('submit'), box = document.getElementById('result'), err = document.getElementById('error');
function live(value) {
  if (rude(value)) return ['sad', 'Hiks... ada kata kasar di situ.'];
  if (!value.trim()) return ['neutral', LINES.neutral];
  return ['neutral', 'Klik Analisis supaya Mochi bisa menilai ulasanmu.'];
}
text.addEventListener('input', () => {
  document.getElementById('count').textContent = text.value.length;
  box.hidden = true; err.hidden = true; lastResult = null;
  clearTimeout(revertTimer);
  const [m, msg] = live(text.value);
  base = m; baseMsg = msg;
  setMood(m, m !== current ? msg : undefined);
});
// Ekor dan telinga Mochi tegak saat kolom teks difokus
text.addEventListener('focus', () => { stage.dataset.focus = '1'; });
text.addEventListener('blur', () => { delete stage.dataset.focus; });

const SENTIMENTS = { positive: 'Positif', negative: 'Negatif' };
let lastResult = null;
const segs = [...document.querySelectorAll('#r-seg i')];

async function postJSON(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || 'Server gagal memproses ulasan.');
  return data;
}

function readPrediction(data) {
  const probabilities = [data?.probabilities?.positive, data?.probabilities?.negative];
  const k = ['positive', 'negative'].indexOf(data?.sentiment);
  if (k === -1 || probabilities.some(value => !Number.isFinite(value) || value < 0 || value > 1)
      || Math.abs(probabilities[0] + probabilities[1] - 1) > 0.001) {
    throw new Error('Respons model tidak memuat dua probabilitas sentimen yang valid.');
  }
  const probs = probabilities.map(value => value * 100);
  return { k, label: SENTIMENTS[data.sentiment], conf: probs[k], probs };
}

const show = ({ k, label, conf, probs }, comment) => {
  const pol = (probs[0] - probs[1]) / 100;
  const score = Math.round((pol + 1) * 50);
  lastResult = { label, conf, score, comment };
  box.dataset.tone = ['pos', 'neg'][k];
  document.getElementById('r-label').textContent = label;
  document.getElementById('r-score').textContent = score;
  document.getElementById('r-pol').textContent = `Polaritas: ${pol.toFixed(2)}`;
  document.getElementById('r-conf').textContent = `Keyakinan: ${conf.toFixed(1)}%`;
  box.hidden = false; box.dataset.shown = 1;
  box.style.animation = 'none'; box.offsetHeight; box.style.animation = '';
  const on = Math.round(score / 10), rows = box.querySelectorAll('.bar');
  segs.forEach((s, i) => { s.classList.remove('on'); s.style.setProperty('--d', i * .08 + 's'); });
  rows.forEach(r => { r.querySelector('.track div').style.width = '0'; });
  requestAnimationFrame(() => {
    segs.forEach((s, i) => s.classList.toggle('on', i < on));
    rows.forEach((r, i) => { r.querySelector('.track div').style.width = probs[i] + '%'; r.querySelector('b').textContent = probs[i].toFixed(1) + '%'; });
  });
};

form.addEventListener('submit', async e => {
  e.preventDefault();
  err.hidden = true; box.hidden = true; lastResult = null;
  clearTimeout(revertTimer);
  const comment = text.value.trim();
  if (!comment) {
    err.textContent = 'Masukkan teks ulasan.';
    err.hidden = false;
    return;
  }
  btn.disabled = true; text.readOnly = true; btn.querySelector('span').textContent = 'Menganalisis…';
  speak('Hmm... aku baca dulu ya.');
  try {
    const result = readPrediction(await postJSON('/predict', { text: comment }));
    show(result, comment);
    base = result.k === 0 ? 'happy' : 'sad';
    baseMsg = result.k === 0 ? 'Purr! Model memprediksi komentar positif.' : 'Model memprediksi komentar negatif.';
    setMood(base, baseMsg);
  } catch (error) {
    err.textContent = error.name === 'TimeoutError' ? 'Waktu analisis habis. Coba lagi.' : (error.message === 'Failed to fetch' ? 'Server tidak terhubung. Pastikan Flask berjalan.' : error.message);
    err.hidden = false;
    setMood('neutral', 'Ups, ulasan belum berhasil dianalisis.');
  } finally {
    btn.disabled = false; text.readOnly = false; btn.querySelector('span').textContent = 'Analisis';
  }
});

// ---- Suara, salin, bagikan ----
const sndBtn = document.getElementById('sound');
sndBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  if (soundOn) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch { soundOn = false; } }
  sndBtn.setAttribute('aria-pressed', soundOn);
  sndBtn.innerHTML = `<i data-lucide='${soundOn ? 'volume-2' : 'volume-x'}'></i><span>Suara: ${soundOn ? 'nyala' : 'mati'}</span>`;
  window.lucide?.createIcons();
  if (soundOn) meow('neutral');
});
const flash = (el, msg) => {
  if (el.dataset.busy) return; el.dataset.busy = 1;
  const s = el.querySelector('span'), old = s.textContent; s.textContent = msg;
  setTimeout(() => { s.textContent = old; delete el.dataset.busy; }, 1600);
};
const summary = () => lastResult ? `Komentar: “${lastResult.comment}” → Hasil: ${lastResult.label}${lastResult.conf != null ? ` (skor ${lastResult.score}/100, keyakinan ${lastResult.conf.toFixed(1)}%)` : ''} — dianalisis oleh Mochi, SentiLoop` : '';
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(a); a.select(); let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    a.remove(); return ok;
  }
}
document.getElementById('copy').addEventListener('click', async e => {
  const b = e.currentTarget; if (!lastResult) return;
  flash(b, (await copyText(summary())) ? 'Tersalin!' : 'Gagal menyalin');
});
document.getElementById('share').addEventListener('click', async e => {
  const b = e.currentTarget; if (!lastResult) return;
  const t = summary();
  if (navigator.share) {
    try { await navigator.share({ title: 'Hasil SentiLoop', text: t }); return; }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  flash(b, (await copyText(t)) ? 'Disalin untuk dibagikan' : 'Gagal');
});
