'use strict';
/* =========================================================
   Quasselfuchs – App-Logik
   ========================================================= */

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.random() * a.length | 0];
const pad = (n) => String(n).padStart(2, '0');
const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateAdd = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return todayStr(d); };
const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const randHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const parseW = (s) => { const [t, d, e] = s.split('|'); return { t, d, e }; };
const parseS = (s) => { const [t, d] = s.split('|'); return { t, d }; };
const PUNCT = /[¿¡?!.,;:"„“”'’…]/g;
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(PUNCT, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const normA = (s) => String(s).toLowerCase().normalize('NFC').replace(PUNCT, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s) => s.replace(PUNCT, '').split(/\s+/).filter(Boolean);
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const similarity = (a, b) => { const L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 1; };
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); setTimeout(() => rej(new Error('timeout')), 8000); });
}

let D = null;          // Daten des eingeloggten Nutzers
const app = document.getElementById('app');
const UI = { tab: 'learn' };

/* ---------- Sound-Effekte (ohne Audiodateien) ---------- */
const Sound = {
  ctx: null,
  unlock() {
    // iOS 17+: Ton auch bei Stummschalter abspielen
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* egal */ }
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* kein Audio */ } }
    if (this.ctx && this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (e) { /* egal */ } }
    if (this.ctx && !this.warm) {
      try { const b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource(); src.buffer = b; src.connect(this.ctx.destination); src.start(0); this.warm = true; } catch (e) { /* egal */ }
    }
    // Älteres iOS: ein kurzes stilles <audio> schaltet in den "Wiedergabe"-Modus
    if (!this.media && !navigator.audioSession) {
      try {
        const n = 2205, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
        const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
        const a = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
        a.setAttribute('playsinline', ''); a.play().catch(() => {}); this.media = a;
      } catch (e) { /* egal */ }
    }
  },
  // Weicher Glocken-/Marimba-Klang: Grundton + leise Obertöne, sanft abklingend, gefiltert
  tone(f, start, dur, vol = 0.1) {
    const c = this.ctx, t = c.currentTime + start;
    if (!this.out) {
      this.out = c.createGain(); this.out.gain.value = 0.9;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.4;
      this.out.connect(lp).connect(c.destination);
    }
    [[1, 1], [2, 0.22], [3, 0.06]].forEach(([mul, amp]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * mul;
      const v = vol * amp, d = dur / mul ** 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + d + 0.05);
    });
  },
  play(name) {
    if (D && D.settings && !D.settings.sound) return;
    this.unlock(); if (!this.ctx) return;
    const s = {
      ok: [[1047, 0, .5, .09], [1568, .09, .7, .08]],                 // C6 → G6, helles "Ding-Ding"
      bad: [[392, 0, .35, .07], [330, .13, .5, .06]],                  // sanftes, tiefes "Bonk"
      tap: [[1319, 0, .12, .035]],
      pair: [[1175, 0, .3, .06], [1760, .06, .4, .05]],
      chest: [[784, 0, .5, .07], [988, .1, .5, .07], [1175, .2, .5, .07], [1568, .3, 1, .08]],
      win: [[784, 0, .5, .07], [988, .12, .5, .07], [1175, .24, .5, .07], [1568, .38, 1.2, .08], [1175, .38, 1.2, .04]],
      fire: [[659, 0, .4, .06], [880, .1, .4, .06], [1319, .2, .8, .07]],
      heart: [[523, 0, .35, .05], [440, .14, .5, .045]],
      tick: [[2093, 0, .05, .012]],
      whoosh: [],
    }[name];
    if (s) s.forEach(a => this.tone(...a));
    if (this.ctx.state !== 'running') this.ctx.resume();
  },
};

/* ---------- Sprachausgabe & Spracherkennung ---------- */
const Voice = {
  voices: [], unlocked: false,
  load() {
    if (!('speechSynthesis' in window)) return;
    const f = () => { this.voices = speechSynthesis.getVoices(); };
    f(); speechSynthesis.onvoiceschanged = f;
  },
  unlock() {
    if (!('speechSynthesis' in window) || this.unlocked) return;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); this.unlocked = true; } catch (e) { /* egal */ }
  },
  find(lang) {
    const L = lang.toLowerCase(), base = L.slice(0, 2);
    const vs = this.voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(base));
    const exact = vs.filter(v => v.lang.replace('_', '-').toLowerCase() === L);
    return exact.find(v => /premium|enhanced|natural|siri/i.test(v.name)) || exact[0] || vs[0] || null;
  },
  say(text, lang, { slow = false, pitch = 1, char = null } = {}) {
    const url = Clips.resolve(lang, text, char ? CHARACTERS[char].g : 'f');
    if (url) {
      if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
      const rate = slow ? 0.7 : ({ 0.75: 0.85, 0.9: 1, 1: 1.12 }[D?.settings?.rate] || 1);
      Clips.play(url, rate); return;
    }
    if (!('speechSynthesis' in window)) return;
    Clips.stop();
    const C = COURSES[lang];
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = C.tts; const v = this.find(C.tts); if (v) u.voice = v;
    u.rate = slow ? 0.55 : (D?.settings?.rate || 0.9); u.pitch = pitch;
    speechSynthesis.speak(u);
  },
};
/* Eigene Sprachaufnahmen (audio/<sprache>/<f|m>_<hash>.mp3), erzeugt von tools/generate_voices.py */
function fnv(text) {
  const b = new TextEncoder().encode(String(text).normalize('NFC')); let h = 0x811c9dc5;
  for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const Clips = {
  idx: null, buffers: new Map(), loading: new Map(), token: 0, src: null, el: null,
  async load() {
    try {
      const r = await fetch('audio/index.json', { cache: 'no-cache' });
      if (!r.ok) return;
      const j = await r.json(); const idx = {};
      for (const L in j) for (const g in j[L]) for (const h of j[L][g]) idx[`${L}/${g}_${h}`] = 1;
      this.idx = idx;
    } catch (e) { /* keine Aufnahmen vorhanden → iPhone-Stimme */ }
  },
  has(L, g, text) { const k = `${L}/${g}_${fnv(text)}`; return this.idx && this.idx[k] ? `audio/${k}.mp3` : null; },
  resolve(L, text, g = 'f') { if (!this.idx) return null; return this.has(L, g, text) || (g !== 'f' && this.has(L, 'f', text)) || null; },
  buffer(url) {
    if (this.buffers.has(url)) return Promise.resolve(this.buffers.get(url));
    if (this.loading.has(url)) return this.loading.get(url);
    Sound.unlock();
    const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => Sound.ctx.decodeAudioData(ab, res, rej)))
      .then(b => { this.buffers.set(url, b); this.loading.delete(url); return b; })
      .catch(err => { this.loading.delete(url); throw err; });
    this.loading.set(url, p); return p;
  },
  prefetch(urls) { if (!Sound.ctx) return; [...new Set(urls.filter(Boolean))].forEach(u => this.buffer(u).catch(() => {})); },
  stop() {
    this.token++;
    if (this.src) { try { this.src.stop(); } catch (e) { /* egal */ } this.src = null; }
    if (this.el) { try { this.el.pause(); } catch (e) { /* egal */ } }
  },
  async play(url, rate = 1) {
    this.stop(); Sound.unlock(); const my = this.token;
    if (rate !== 1 || !Sound.ctx) {          // langsam/schnell: Tonhöhe bleibt erhalten
      const a = this.el || (this.el = new Audio());
      a.src = url; a.playbackRate = rate; a.preservesPitch = true; a.webkitPreservesPitch = true;
      a.play().catch(() => {}); return;
    }
    try {
      const b = await this.buffer(url); if (my !== this.token) return;
      const src = Sound.ctx.createBufferSource(); src.buffer = b; src.connect(Sound.ctx.destination); src.start(); this.src = src;
    } catch (e) { const a = this.el || (this.el = new Audio()); a.src = url; a.playbackRate = 1; a.play().catch(() => {}); }
  },
};
function lessonClips(L, ex) {
  const out = [], add = (t, g = 'f') => out.push(Clips.resolve(L, t, g));
  for (const e of ex) {
    const g = e.char ? CHARACTERS[e.char].g : 'f';
    if (e.w) add(e.w.t);
    if (e.s) { add(e.s.t); add(e.s.t, g); tokens(e.s.t).forEach(t => add(t)); }
    if (e.text) add(e.text);
    if (e.pairs) e.pairs.forEach(p => add(p.t));
    if ((e.type === 'pic' || e.type === 'rev') && e.pool.words.length <= 12) e.pool.words.forEach(w => add(w.t));
  }
  return out;
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = () => !!SR && D.settings.speak && Date.now() > (D.speakOffUntil || 0);
function listenOnce(lang) {
  return new Promise((res, rej) => {
    let done = false; const r = new SR();
    r.lang = COURSES[lang].sr; r.interimResults = false; r.maxAlternatives = 5; r.continuous = false;
    r.onresult = (e) => { if (done) return; done = true; res([...e.results[0]].map(x => x.transcript)); };
    r.onerror = (e) => { if (done) return; done = true; rej(e.error || 'error'); };
    r.onend = () => { if (done) return; done = true; res([]); };
    try { r.start(); } catch (e) { done = true; rej(e.message); }
    setTimeout(() => { try { r.stop(); } catch (e) { /* egal */ } }, 7000);
  });
}
function speechScore(alts, target, L) {
  const C = COURSES[L];
  const conv = (s) => norm(String(s).replace(/\d+/g, n => C.numbers[+n] || n));
  const t = conv(target); let best = 0, heard = alts[0] || '';
  for (const a of alts) { const sc = similarity(conv(a), t); if (sc > best) { best = sc; heard = a; } }
  return { best, heard };
}

/* ---------- Spiel-Daten ---------- */
const HEART_MAX = 5, HEART_MS = 30 * 60 * 1000;
const PRICES = { freeze: 50, hearts: 60, boost: 40 };
function newData(username, avatar = 0) {
  return {
    v: 1, username: username || 'Lernfuchs', avatar, createdAt: Date.now(), lang: null,
    xp: 0, gems: 100, hearts: { n: HEART_MAX, ts: Date.now() },
    streak: { count: 0, best: 0, last: null, freezes: 0 },
    daily: { day: todayStr(), xp: 0, chest: false }, goal: 20,
    courses: { es: { done: 0, chests: [] }, nl: { done: 0, chests: [] } },
    stats: { lessons: 0, perfect: 0, chests: 0, speak: 0, practice: 0 },
    ach: [], boostUntil: 0, speakOffUntil: 0, xpLog: {},
    settings: { sound: true, speak: true, rate: 0.9 },
    onboarded: false, updatedAt: Date.now(),
  };
}
function migrate(d) {
  const base = newData(d.username, d.avatar);
  const out = { ...base, ...d };
  for (const k of ['hearts', 'streak', 'daily', 'stats', 'settings']) out[k] = { ...base[k], ...(d[k] || {}) };
  out.courses = { es: { ...base.courses.es, ...(d.courses?.es || {}) }, nl: { ...base.courses.nl, ...(d.courses?.nl || {}) } };
  return out;
}
function tickHearts() {
  const h = D.hearts;
  if (h.n >= HEART_MAX) { h.n = HEART_MAX; h.ts = Date.now(); return; }
  const gained = Math.floor((Date.now() - h.ts) / HEART_MS);
  if (gained > 0) { h.n = Math.min(HEART_MAX, h.n + gained); h.ts += gained * HEART_MS; if (h.n >= HEART_MAX) h.ts = Date.now(); }
}
const nextHeartIn = () => Math.max(0, HEART_MS - (Date.now() - D.hearts.ts));
const fmtTime = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const notices = [];
function refreshDay() {
  const t = todayStr();
  if (D.daily.day !== t) D.daily = { day: t, xp: 0, chest: false };
  const s = D.streak;
  if (s.last && s.count > 0) {
    const diff = dayDiff(s.last, t);
    if (diff > 1) {
      const missed = diff - 1;
      if (s.freezes >= missed) { s.freezes -= missed; s.last = dateAdd(t, -1); notices.push({ type: 'froze', n: missed }); }
      else { notices.push({ type: 'lost', n: s.count }); s.count = 0; }
    }
  }
}
function addXP(x) {
  const boosted = Date.now() < D.boostUntil; const v = boosted ? x * 2 : x; const t = todayStr();
  D.xp += v; D.daily.xp += v; D.xpLog[t] = (D.xpLog[t] || 0) + v;
  const keep = new Set([...Array(14)].map((_, i) => dateAdd(t, -i)));
  for (const k of Object.keys(D.xpLog)) if (!keep.has(k)) delete D.xpLog[k];
  return { v, boosted };
}
function bumpStreak() {
  const t = todayStr(), s = D.streak;
  if (s.last === t) return false;
  s.count = (s.last && dayDiff(s.last, t) === 1) ? s.count + 1 : 1;
  s.last = t; s.best = Math.max(s.best, s.count); return true;
}
const ACH = [
  { id: 'first', e: '🐣', t: 'Erste Schritte', d: 'Erste Lektion geschafft', f: d => d.stats.lessons >= 1 },
  { id: 'perfect', e: '💎', t: 'Fehlerfrei', d: 'Eine Lektion ohne Fehler', f: d => d.stats.perfect >= 1 },
  { id: 's3', e: '🔥', t: 'Am Ball', d: '3-Tage-Streak', f: d => d.streak.best >= 3 },
  { id: 's7', e: '🚀', t: 'Eine Woche!', d: '7-Tage-Streak', f: d => d.streak.best >= 7 },
  { id: 's30', e: '👑', t: 'Unaufhaltsam', d: '30-Tage-Streak', f: d => d.streak.best >= 30 },
  { id: 'xp100', e: '⭐', t: 'Sammler', d: '100 XP gesammelt', f: d => d.xp >= 100 },
  { id: 'xp1000', e: '🌟', t: 'XP-Profi', d: '1000 XP gesammelt', f: d => d.xp >= 1000 },
  { id: 'chest5', e: '🎁', t: 'Schatzjäger', d: '5 Truhen geöffnet', f: d => d.stats.chests >= 5 },
  { id: 'talk', e: '🗣️', t: 'Plaudertasche', d: '10 Sprechübungen geschafft', f: d => d.stats.speak >= 10 },
  { id: 'poly', e: '🌍', t: 'Polyglott', d: 'Lektionen in beiden Sprachen', f: d => d.courses.es.done > 0 && d.courses.nl.done > 0 },
  { id: 'unit', e: '🏅', t: 'Einheit geschafft', d: 'Eine ganze Einheit abgeschlossen', f: d => d.courses.es.done >= 6 || d.courses.nl.done >= 6 },
  { id: 'es', e: '🇪🇸', t: 'Spanisch-Held', d: 'Alle 24 Stages Spanisch', f: d => d.courses.es.done >= 24 },
  { id: 'nl', e: '🇳🇱', t: 'Niederländisch-Held', d: 'Alle 24 Stages Niederländisch', f: d => d.courses.nl.done >= 24 },
];
function checkAch() { const n = []; for (const a of ACH) if (!D.ach.includes(a.id) && a.f(D)) { D.ach.push(a.id); n.push(a); } return n; }

function rollReward(big) {
  const out = [];
  if (big) out.push({ k: 'gems', n: 60 + (Math.random() * 61 | 0) });
  const x = Math.random();
  if (x < 0.45) out.push({ k: 'gems', n: 15 + (Math.random() * 36 | 0) });
  else if (x < 0.65) out.push({ k: 'freeze', n: 1 });
  else if (x < 0.82) out.push({ k: 'hearts', n: HEART_MAX });
  else out.push({ k: 'boost', n: 15 });
  return out;
}
function applyReward(list) {
  for (const r of list) {
    if (r.k === 'gems') D.gems += r.n;
    if (r.k === 'freeze') { if (D.streak.freezes >= 2) { r.k = 'gems'; r.n = 30; D.gems += 30; } else D.streak.freezes++; }
    if (r.k === 'hearts') D.hearts = { n: HEART_MAX, ts: Date.now() };
    if (r.k === 'boost') D.boostUntil = Math.max(Date.now(), D.boostUntil) + r.n * 60000;
  }
  D.stats.chests++;
}
const rewardLabel = (r) => ({
  gems: `<span class="rw-e">💎</span><b>${r.n} Juwelen</b>`,
  freeze: `<span class="rw-e">🧊</span><b>Streak-Freeze</b>`,
  hearts: `<span class="rw-e">❤️</span><b>Herzen aufgefüllt</b>`,
  boost: `<span class="rw-e">⚡</span><b>${r.n} Min. Doppel-XP</b>`,
}[r.k]);

/* ---------- Speicher & Konten ---------- */
const SB_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
async function hashPw(pw, salt) {
  if (window.crypto && crypto.subtle) {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 7; for (const c of salt + pw) h = (h * 31 + c.charCodeAt(0)) | 0; return 'w' + h;
}
const getAccounts = () => { try { return JSON.parse(localStorage.getItem('qf_accounts')) || {}; } catch (e) { return {}; } };
const setAccounts = (a) => localStorage.setItem('qf_accounts', JSON.stringify(a));
function authMsg(err) {
  const m = (err && err.message) || String(err);
  if (/invalid login/i.test(m)) return 'E-Mail oder Passwort ist falsch.';
  if (/already registered|already been registered/i.test(m)) return 'Diese E-Mail ist schon registriert. Melde dich an.';
  if (/password.*(6|characters)/i.test(m)) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (/not confirmed/i.test(m)) return 'Bitte bestätige zuerst deine E-Mail (Link im Postfach).';
  if (/rate limit|too many/i.test(m)) return 'Zu viele Versuche. Warte kurz und probier es nochmal.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Diese E-Mail-Adresse sieht nicht richtig aus.';
  if (/fetch|network/i.test(m)) return 'Keine Verbindung zum Server. Bist du online?';
  return m;
}
const Store = {
  mode: 'local', sb: null, uid: null, email: null, dirty: false, timer: null, sync: 'ok',
  async init() {
    if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) {
      try {
        await loadScript(SB_CDN);
        this.sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
        this.mode = 'cloud';
      } catch (e) { console.warn('Supabase konnte nicht geladen werden', e); this.mode = 'offline'; }
    }
    window.addEventListener('online', () => this.flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); });
  },
  readCache(uid) { try { return JSON.parse(localStorage.getItem('qf_cache_' + uid)); } catch (e) { return null; } },
  writeCache() {
    try { localStorage.setItem('qf_cache_' + this.uid, JSON.stringify(D)); localStorage.setItem('qf_last_uid', this.uid); } catch (e) { /* voll */ }
  },
  async restore() {
    if (this.mode === 'cloud') {
      try {
        const { data: { session } } = await this.sb.auth.getSession();
        if (session) { this.uid = session.user.id; this.email = session.user.email; await this.loadProfile(session.user); return true; }
      } catch (e) {
        console.warn(e);
        const uid = localStorage.getItem('qf_last_uid'); const c = uid && this.readCache(uid);
        if (c) { this.uid = uid; D = migrate(c); this.dirty = true; return true; }
      }
      return false;
    }
    const uid = this.mode === 'offline' ? localStorage.getItem('qf_last_uid') : localStorage.getItem('qf_local_session');
    const c = uid && this.readCache(uid);
    if (c) { this.uid = uid; D = migrate(c); return true; }
    return false;
  },
  async loadProfile(user) {
    const cached = this.readCache(user.id);
    let remote = null;
    try {
      const { data, error } = await this.sb.from('profiles').select('data').eq('id', user.id).maybeSingle();
      if (error) console.warn(error);
      if (data && data.data && data.data.v) remote = data.data;
    } catch (e) { console.warn(e); }
    let chosen = remote && cached ? ((cached.updatedAt || 0) > (remote.updatedAt || 0) ? cached : remote) : (remote || cached);
    let push = !remote || chosen === cached;
    if (!chosen) { chosen = newData(user.user_metadata?.username || (user.email || '').split('@')[0]); push = true; }
    D = migrate(chosen);
    this.writeCache();
    if (push) this.queue(true);
  },
  save() { if (!D) return; D.updatedAt = Date.now(); this.writeCache(); if (this.mode === 'cloud') this.queue(); },
  queue(now) { this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), now ? 50 : 1500); },
  async flush() {
    if (this.mode !== 'cloud' || !this.dirty || !this.uid || !D) return;
    clearTimeout(this.timer); this.dirty = false;
    try {
      const { error } = await this.sb.from('profiles').upsert({ id: this.uid, username: D.username, avatar: D.avatar, data: D, updated_at: new Date().toISOString() });
      if (error) throw error;
      this.sync = 'ok';
    } catch (e) { console.warn('Sync-Fehler', e); this.dirty = true; this.sync = 'error'; }
  },
  async register({ name, login, pw }) {
    if (this.mode === 'offline') throw new Error('Keine Internetverbindung. Bitte später nochmal versuchen.');
    if (this.mode === 'cloud') {
      const { data, error } = await this.sb.auth.signUp({ email: login, password: pw, options: { data: { username: name } } });
      if (error) throw new Error(authMsg(error));
      if (!data.session) return { confirm: true };
      this.uid = data.user.id; this.email = login;
      D = newData(name); this.writeCache(); this.queue(true);
      return { ok: true };
    }
    const accts = getAccounts(), key = login.toLowerCase();
    if (accts[key]) throw new Error('Dieser Benutzername ist schon vergeben.');
    const salt = randHex(16), hash = await hashPw(pw, salt), uid = 'local-' + randHex(8);
    accts[key] = { salt, hash, uid }; setAccounts(accts);
    this.uid = uid; D = newData(name || login); this.writeCache();
    localStorage.setItem('qf_local_session', uid);
    return { ok: true };
  },
  async login({ login, pw }) {
    if (this.mode === 'offline') throw new Error('Keine Internetverbindung. Bitte später nochmal versuchen.');
    if (this.mode === 'cloud') {
      const { data, error } = await this.sb.auth.signInWithPassword({ email: login, password: pw });
      if (error) throw new Error(authMsg(error));
      this.uid = data.user.id; this.email = data.user.email;
      await this.loadProfile(data.user);
      return;
    }
    const a = getAccounts()[login.toLowerCase()];
    if (!a || (await hashPw(pw, a.salt)) !== a.hash) throw new Error('Benutzername oder Passwort ist falsch.');
    this.uid = a.uid; D = migrate(this.readCache(a.uid) || newData(login));
    localStorage.setItem('qf_local_session', a.uid);
  },
  async logout() {
    await this.flush();
    if (this.mode === 'cloud') { try { await this.sb.auth.signOut(); } catch (e) { /* egal */ } }
    localStorage.removeItem('qf_local_session'); localStorage.removeItem('qf_last_uid');
    this.uid = null; this.email = null; D = null;
  },
  async resetPassword(email) {
    if (this.mode !== 'cloud') throw new Error('Im lokalen Modus gibt es kein Passwort-Zurücksetzen.');
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(authMsg(error));
  },
};

/* ---------- UI-Bausteine ---------- */
function toast(msg, ms = 2200) {
  const t = el(`<div class="toast">${msg}</div>`); document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}
function sheet(html, { onMount, dismiss = true, center = false } = {}) {
  const ov = el(`<div class="overlay${center ? ' center' : ''}"><div class="sheet">${html}</div></div>`);
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('show'));
  let closed = false;
  const close = () => { if (closed) return; closed = true; ov.classList.remove('show'); setTimeout(() => ov.remove(), 260); };
  if (dismiss) ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  $$('[data-close]', ov).forEach(b => b.addEventListener('click', close));
  if (onMount) onMount($('.sheet', ov), close);
  return close;
}
function confetti(n = 50) {
  const c = el('<div class="confetti"></div>'); document.body.appendChild(c);
  const cols = ['#FF7A3D', '#1FB5A8', '#8B5CF6', '#FFC93C', '#3A86FF', '#FF5A5F', '#3DCC6E'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%'; p.style.background = pick(cols);
    p.style.animationDelay = Math.random() * 0.5 + 's'; p.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    c.appendChild(p);
  }
  setTimeout(() => c.remove(), 4000);
}
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* ---------- Router ---------- */
function render() {
  if (!D) return renderAuth();
  if (!D.onboarded || !D.lang) return renderOnboarding();
  renderMain();
}

/* ---------- Anmeldung ---------- */
function renderAuth(mode = 'login', info = '') {
  const cloud = Store.mode !== 'local';
  app.innerHTML = `
  <div class="screen auth">
    <div class="auth-hero">
      <div class="bob">${foxSVG('happy', 128)}</div>
      <h1>Quasselfuchs</h1>
      <p>Spanisch 🇪🇸 und Niederländisch 🇳🇱 lernen – mit Fips und seinen Freunden.</p>
    </div>
    <div class="card auth-card">
      <div class="seg"><button data-m="login" class="${mode === 'login' ? 'on' : ''}">Anmelden</button><button data-m="register" class="${mode === 'register' ? 'on' : ''}">Konto erstellen</button></div>
      <form id="authForm" autocomplete="on" novalidate>
        ${mode === 'register' ? `<label>Dein Name<input name="name" maxlength="20" required placeholder="z. B. Alex" autocomplete="nickname"></label>` : ''}
        <label>${cloud ? 'E-Mail' : 'Benutzername'}<input name="login" required ${cloud ? 'type="email" autocomplete="email" placeholder="du@beispiel.de"' : 'autocomplete="username" autocapitalize="off" placeholder="z. B. alex"'}></label>
        <label>Passwort<input name="pw" type="password" required minlength="6" placeholder="mind. 6 Zeichen" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}"></label>
        ${mode === 'register' ? `<label>Passwort wiederholen<input name="pw2" type="password" required autocomplete="new-password"></label>` : ''}
        <div class="form-msg ${info ? 'info' : ''}" id="authMsg">${info}</div>
        <button class="btn primary big" type="submit">${mode === 'login' ? 'Anmelden' : 'Los geht’s!'}</button>
        ${mode === 'login' && cloud ? `<button type="button" class="link" id="forgot">Passwort vergessen?</button>` : ''}
      </form>
      ${Store.mode === 'local' ? `<p class="mode-note">🔒 Lokaler Modus: Dein Konto wird nur auf diesem Gerät gespeichert. Für Konten auf allen Geräten trage Supabase in <code>config.js</code> ein.</p>` : ''}
      ${Store.mode === 'offline' ? `<p class="mode-note">📡 Du bist offline. Anmelden geht erst wieder mit Internet.</p>` : ''}
    </div>
  </div>`;
  $$('.seg button').forEach(b => b.onclick = () => renderAuth(b.dataset.m));
  const msg = $('#authMsg');
  const forgot = $('#forgot');
  if (forgot) forgot.onclick = async () => {
    const email = $('[name=login]').value.trim();
    if (!email) { msg.className = 'form-msg'; msg.textContent = 'Gib oben zuerst deine E-Mail ein.'; return; }
    try { await Store.resetPassword(email); msg.className = 'form-msg info'; msg.textContent = 'Wir haben dir einen Link zum Zurücksetzen geschickt.'; }
    catch (e) { msg.className = 'form-msg'; msg.textContent = e.message; }
  };
  $('#authForm').onsubmit = async (ev) => {
    ev.preventDefault(); Sound.unlock();
    const f = Object.fromEntries(new FormData(ev.target)); const btn = $('button[type=submit]', ev.target);
    msg.className = 'form-msg'; msg.textContent = '';
    const login = (f.login || '').trim();
    if (mode === 'register' && !(f.name || '').trim()) return (msg.textContent = 'Wie heißt du?');
    if (!login) return (msg.textContent = cloud ? 'Bitte gib deine E-Mail ein.' : 'Bitte gib einen Benutzernamen ein.');
    if ((f.pw || '').length < 6) return (msg.textContent = 'Das Passwort braucht mindestens 6 Zeichen.');
    if (mode === 'register' && f.pw !== f.pw2) return (msg.textContent = 'Die Passwörter stimmen nicht überein.');
    btn.disabled = true; btn.textContent = 'Einen Moment…';
    try {
      if (mode === 'register') {
        const r = await Store.register({ name: f.name.trim(), login, pw: f.pw });
        if (r.confirm) return renderAuth('login', '📬 Fast geschafft! Bestätige den Link in deiner E-Mail und melde dich dann hier an.');
      } else {
        await Store.login({ login, pw: f.pw });
      }
      tickHearts(); refreshDay(); Store.save(); render();
    } catch (e) {
      msg.textContent = e.message || 'Da ist etwas schiefgelaufen.';
      btn.disabled = false; btn.textContent = mode === 'login' ? 'Anmelden' : 'Los geht’s!';
    }
  };
}

/* ---------- Onboarding ---------- */
function renderOnboarding(step = 0) {
  const goals = [[10, 'Locker', '5 Min. am Tag'], [20, 'Normal', '10 Min. am Tag'], [30, 'Ernsthaft', '15 Min. am Tag'], [50, 'Intensiv', '20+ Min. am Tag']];
  let body = '';
  if (step === 0) body = `
    <div class="ob-fox">${foxSVG('happy', 110)}<div class="bubble">Hi ${esc(D.username)}! Ich bin <b>Fips</b>. Was möchtest du lernen?</div></div>
    <div class="ob-list">${Object.entries(COURSES).map(([k, c]) => `<button class="ob-opt" data-lang="${k}"><span class="flag">${c.flag}</span><span><b>${c.name}</b><small>mit ${c.chars.map(x => CHARACTERS[x].name).join(' & ')}</small></span></button>`).join('')}</div>
    <p class="hint">Du kannst später jederzeit oben links die Sprache wechseln.</p>`;
  if (step === 1) body = `
    <div class="ob-fox">${foxSVG('happy', 90)}<div class="bubble">Such dir einen Avatar aus!</div></div>
    <div class="avatar-grid">${AVATARS.map((a, i) => `<button class="av ${i === D.avatar ? 'on' : ''}" data-av="${i}">${userAvatar(i, 64)}</button>`).join('')}</div>
    <button class="btn primary big" id="obNext">Weiter</button>`;
  if (step === 2) body = `
    <div class="ob-fox">${foxSVG('happy', 90)}<div class="bubble">Wie viel willst du jeden Tag lernen?</div></div>
    <div class="ob-list">${goals.map(([x, t, d]) => `<button class="ob-opt ${D.goal === x ? 'on' : ''}" data-goal="${x}"><span class="flag">🎯</span><span><b>${t}</b><small>${d} · ${x} XP</small></span></button>`).join('')}</div>`;
  if (step === 3) body = `
    <div class="ob-fox big">${foxSVG('cheer', 150)}</div>
    <h2 class="center">Alles bereit!</h2>
    <p class="center muted">Mach jeden Tag eine Lektion, damit deine 🔥 Streak wächst. Nach jeder Einheit wartet eine Truhe auf dich.</p>
    <button class="btn primary big" id="obGo">Erste Lektion starten</button>`;
  app.innerHTML = `<div class="screen onboarding"><div class="ob-dots">${[0, 1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>${body}</div>`;
  $$('[data-lang]').forEach(b => b.onclick = () => { D.lang = b.dataset.lang; Sound.play('tap'); Store.save(); renderOnboarding(1); });
  $$('[data-av]').forEach(b => b.onclick = () => { D.avatar = +b.dataset.av; $$('.av').forEach(x => x.classList.toggle('on', x === b)); Sound.play('tap'); });
  if ($('#obNext')) $('#obNext').onclick = () => { Store.save(); renderOnboarding(2); };
  $$('[data-goal]').forEach(b => b.onclick = () => { D.goal = +b.dataset.goal; Sound.play('tap'); Store.save(); renderOnboarding(3); });
  if ($('#obGo')) $('#obGo').onclick = () => { D.onboarded = true; Store.save(); UI.tab = 'learn'; renderMain(); startLesson({ kind: 'stage', idx: D.courses[D.lang].done }); };
}

/* ---------- Hauptansicht ---------- */
function renderMain() {
  tickHearts();
  const C = COURSES[D.lang];
  const boost = Date.now() < D.boostUntil;
  app.innerHTML = `
  <div class="screen main">
    <header class="topbar">
      <button class="tb tb-flag" id="tbLang" aria-label="Sprache wechseln">${C.flag}</button>
      <button class="tb ${D.streak.last === todayStr() ? 'lit' : 'dim'}" id="tbStreak">🔥<b>${D.streak.count}</b></button>
      <button class="tb" id="tbGems">💎<b>${D.gems}</b></button>
      <button class="tb" id="tbHearts">❤️<b>${D.hearts.n}</b></button>
      ${boost ? `<span class="boost-pill">⚡2×</span>` : ''}
    </header>
    <main class="content" id="content"></main>
    <nav class="tabbar">
      ${[['learn', '🏠', 'Lernen'], ['practice', '🎯', 'Üben'], ['shop', '🛒', 'Shop'], ['profile', '👤', 'Profil']].map(([k, i, t]) =>
        `<button data-tab="${k}" class="${UI.tab === k ? 'on' : ''}"><span>${i}</span><small>${t}</small></button>`).join('')}
    </nav>
  </div>`;
  $$('.tabbar button').forEach(b => b.onclick = () => { UI.tab = b.dataset.tab; Sound.play('tap'); renderMain(); });
  $('#tbLang').onclick = showLangSheet;
  $('#tbStreak').onclick = showStreakSheet;
  $('#tbGems').onclick = () => { UI.tab = 'shop'; renderMain(); };
  $('#tbHearts').onclick = showHeartsSheet;
  const prev = UI.prev || {}; const now = { s: D.streak.count, g: D.gems, h: D.hearts.n };
  if (prev.s !== undefined) { if (prev.s !== now.s) $('#tbStreak').classList.add('bump'); if (prev.g !== now.g) $('#tbGems').classList.add('bump'); if (prev.h !== now.h) $('#tbHearts').classList.add('bump'); }
  UI.prev = now;
  const c = $('#content');
  ({ learn: renderLearn, practice: renderPractice, shop: renderShop, profile: renderProfile })[UI.tab](c);
  showNotices();
}

function showNotices() {
  while (notices.length) {
    const n = notices.shift();
    if (n.type === 'froze') toast(`🧊 Dein Streak-Freeze hat deine Streak gerettet!`, 3200);
    if (n.type === 'lost') sheet(`<div class="center">${foxSVG('sad', 110)}<h2>Streak verloren</h2><p class="muted">Deine ${n.n}-Tage-Streak ist leider vorbei. Kein Problem – fang heute eine neue an! Tipp: Mit einem 🧊 Streak-Freeze aus dem Shop passiert das nicht mehr.</p><button class="btn primary big" data-close>Neu starten</button></div>`, { center: true });
  }
}

const OFFS = [0, 46, 70, 46, 0, -46];
function renderLearn(c) {
  const L = D.lang, C = COURSES[L], cr = D.courses[L];
  const goalPct = Math.min(100, Math.round(100 * D.daily.xp / D.goal));
  let html = '';
  if (isIOS() && !isStandalone() && !localStorage.getItem('qf_install_hide')) {
    html += `<div class="card install"><span>📲</span><p><b>Als App installieren:</b> Tippe in Safari unten auf <b>Teilen</b> <span class="ios-share">⬆︎</span> und dann auf <b>„Zum Home-Bildschirm“</b>.</p><button class="x" id="installHide">✕</button></div>`;
  }
  html += `
    <div class="card goal-card">
      <div class="goal-top"><b>Tagesziel</b><span>${Math.min(D.daily.xp, D.goal)} / ${D.goal} XP</span></div>
      <div class="bar"><div class="fill" style="width:${goalPct}%"></div></div>
      <div class="goal-chest ${D.daily.chest ? 'claimed' : goalPct >= 100 ? 'ready' : ''}">${chestSVG(D.daily.chest, 40)}</div>
    </div>`;
  UNITS.forEach((u, ui) => {
    const host = C.chars[ui % 2];
    html += `<section class="unit" style="--uc:${u.c};--ucd:${u.cd}">
      <div class="unit-head"><div><small>Einheit ${ui + 1}</small><h2>${u.t}</h2><p>${u.d}</p></div><button class="unit-char" data-char="${host}">${charAvatar(host, 54)}</button></div>
      <div class="path">`;
    for (let k = 0; k < STAGES_PER_UNIT; k++) {
      const i = ui * STAGES_PER_UNIT + k, st = C.stages[i];
      const state = i < cr.done ? 'done' : i === cr.done ? 'current' : 'locked';
      html += `<div class="node-wrap${state === 'current' ? ' cur' : ''}" style="--x:${OFFS[k]}px;--i:${k}">
        ${state === 'current' ? '<div class="start-bubble">START</div>' : ''}
        <button class="node ${state}" data-stage="${i}" id="${state === 'current' ? 'curNode' : ''}"><span>${state === 'done' ? '✓' : st.e}</span></button>
        <div class="node-label">${i + 1}. ${st.t}</div>
        ${k === 2 ? `<div class="side-fox bob ${OFFS[k] > 0 ? 'left' : 'right'}">${ui % 2 ? charAvatar(C.chars[(ui + 1) % 2], 64) : foxSVG(state === 'locked' ? 'happy' : 'cheer', 74)}</div>` : ''}
      </div>`;
    }
    const unlocked = cr.done >= (ui + 1) * STAGES_PER_UNIT, claimed = cr.chests.includes(ui);
    html += `<div class="node-wrap" style="--x:0px"><button class="chest-node ${claimed ? 'claimed' : unlocked ? 'ready' : 'locked'}" data-chest="${ui}">${chestSVG(claimed, 78)}</button></div>`;
    html += `</div></section>`;
  });
  html += `<div class="path-end">${foxSVG('cheer', 90)}<p>${cr.done >= C.stages.length ? `Du hast alle ${C.stages.length} Stages geschafft! 🎉` : 'Weitere Stages kommen bald!'}</p></div>`;
  c.innerHTML = html;
  if (!UI.pathShown) { c.classList.add('anim'); UI.pathShown = true; }
  if ($('#installHide')) $('#installHide').onclick = () => { localStorage.setItem('qf_install_hide', '1'); renderMain(); };
  $$('[data-stage]', c).forEach(b => b.onclick = () => { Sound.play('tap'); showStageSheet(+b.dataset.stage); });
  $$('[data-chest]', c).forEach(b => b.onclick = () => {
    const ui = +b.dataset.chest;
    if (cr.chests.includes(ui)) return toast('Diese Truhe hast du schon geöffnet.');
    if (cr.done < (ui + 1) * STAGES_PER_UNIT) return toast(`🔒 Schließe Einheit ${ui + 1} ab, um diese Truhe zu öffnen.`);
    openChest({ big: true, title: `Truhe von Einheit ${ui + 1}`, onDone: () => { cr.chests.push(ui); Store.save(); renderMain(); } });
  });
  $$('[data-char]', c).forEach(b => b.onclick = () => showCharSheet(b.dataset.char));
  const gc = $('.goal-chest', c);
  gc.onclick = () => {
    if (D.daily.chest) return toast('Die Tagestruhe hast du heute schon geöffnet.');
    if (D.daily.xp < D.goal) return toast(`Erreiche ${D.goal} XP, um die Tagestruhe zu öffnen.`);
    openChest({ big: false, title: 'Tagestruhe', onDone: () => { D.daily.chest = true; Store.save(); renderMain(); } });
  };
  const cur = $('#curNode');
  if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 30);
}

function showStageSheet(i) {
  const L = D.lang, C = COURSES[L], st = C.stages[i], cr = D.courses[L];
  const host = C.chars[i % 2], ch = CHARACTERS[host];
  const unit = UNITS[Math.floor(i / STAGES_PER_UNIT)];
  const state = i < cr.done ? 'done' : i === cr.done ? 'current' : 'locked';
  const words = st.w.map(parseW);
  sheet(`
    <div class="stage-sheet" style="--uc:${unit.c};--ucd:${unit.cd}">
      <div class="ss-head"><span class="ss-emoji">${st.e}</span><div><small>Stage ${i + 1} von ${C.stages.length}</small><h2>${esc(st.t)}</h2></div></div>
      <div class="ss-host">${charAvatar(host, 48)}<div class="bubble small">${i % 2 ? '¡Vamos!' : '¡Hola!'} Ich bin ${ch.name}. ${state === 'locked' ? 'Wir sehen uns bald!' : 'Lass uns üben!'}</div></div>
      <div class="ss-words">${words.map(w => `<span class="chip-w">${w.e} ${esc(w.t)}</span>`).join('')}</div>
      ${state === 'locked'
        ? `<button class="btn big" disabled>🔒 Schließe zuerst Stage ${cr.done + 1} ab</button>`
        : `<button class="btn primary big" id="ssGo">${state === 'done' ? 'Wiederholen · +5 XP' : 'Los geht’s · +10 XP'}</button>`}
    </div>`.replace('¡Vamos!', L === 'nl' ? 'Kom op!' : '¡Vamos!').replace('¡Hola!', L === 'nl' ? 'Hoi!' : '¡Hola!'),
    { onMount: (s, close) => { const g = $('#ssGo', s); if (g) g.onclick = () => { close(); startLesson({ kind: 'stage', idx: i }); }; } });
  if (state !== 'locked') setTimeout(() => Voice.unlock(), 0);
}

function showCharSheet(key) {
  const ch = CHARACTERS[key];
  const L = COURSES.es.chars.includes(key) ? 'es' : 'nl';
  const hello = { lucia: '¡Hola! Me llamo Lucía.', mateo: '¡Hola! Soy Mateo.', sanne: 'Hoi! Ik heet Sanne.', daan: 'Hallo! Ik ben Daan.' }[key];
  sheet(`<div class="center">${charAvatar(key, 110)}<h2>${ch.name}</h2><p class="muted">aus ${ch.from} ${COURSES[L].flag}</p><p>${ch.bio}</p>
    <button class="bubble say" id="sayHi">🔊 ${hello}</button><button class="btn big" data-close>Schließen</button></div>`,
    { onMount: (s) => { $('#sayHi', s).onclick = () => { Voice.unlock(); Voice.say(hello, L, { pitch: ch.pitch, char: key }); }; } });
}

function showLangSheet() {
  sheet(`<h2>Sprache wählen</h2><div class="ob-list">${Object.entries(COURSES).map(([k, c]) => {
    const done = D.courses[k].done;
    return `<button class="ob-opt ${D.lang === k ? 'on' : ''}" data-l="${k}"><span class="flag">${c.flag}</span><span><b>${c.name}</b><small>Stage ${Math.min(done + 1, c.stages.length)} von ${c.stages.length}</small><span class="mini-bar"><i style="width:${100 * done / c.stages.length}%"></i></span></span></button>`;
  }).join('')}</div>`, {
    onMount: (s, close) => $$('[data-l]', s).forEach(b => b.onclick = () => { D.lang = b.dataset.l; Store.save(); close(); UI.tab = 'learn'; renderMain(); }),
  });
}

function weekDots() {
  const t = todayStr(); const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return [...Array(7)].map((_, i) => { const d = dateAdd(t, i - 6); const dt = new Date(d + 'T12:00:00');
    return `<div class="wd ${D.xpLog[d] ? 'on' : ''} ${d === t ? 'today' : ''}"><i>${D.xpLog[d] ? '🔥' : ''}</i><small>${days[dt.getDay()]}</small></div>`; }).join('');
}
function showStreakSheet() {
  const s = D.streak, today = s.last === todayStr();
  sheet(`<div class="center"><div class="big-flame ${today ? '' : 'dim'}">🔥</div><h2>${s.count} ${s.count === 1 ? 'Tag' : 'Tage'} Streak</h2>
    <p class="muted">${today ? 'Heute schon gelernt – stark!' : 'Mach heute eine Lektion, um deine Streak zu verlängern.'}</p>
    <div class="week">${weekDots()}</div>
    <div class="stat-row"><div><b>${s.best}</b><small>Rekord</small></div><div><b>${s.freezes} 🧊</b><small>Streak-Freeze</small></div></div>
    <button class="btn big" data-close>OK</button></div>`);
}
function showHeartsSheet() {
  tickHearts();
  const full = D.hearts.n >= HEART_MAX;
  sheet(`<div class="center"><div class="hearts-row">${[...Array(HEART_MAX)].map((_, i) => `<span class="${i < D.hearts.n ? '' : 'empty'}">❤️</span>`).join('')}</div>
    <h2>${full ? 'Herzen sind voll' : `${D.hearts.n} von ${HEART_MAX} Herzen`}</h2>
    <p class="muted">${full ? 'Jeder Fehler in einer Lektion kostet ein Herz.' : `Nächstes Herz in <b id="hTimer">${fmtTime(nextHeartIn())}</b>. Beim Üben bekommst du ein Herz zurück.`}</p>
    ${full ? '' : `<button class="btn primary big" id="hRefill">Auffüllen · ${PRICES.hearts} 💎</button><button class="btn big" id="hPractice">🎯 Üben für +1 ❤️</button>`}
    <button class="btn big ghost" data-close>Schließen</button></div>`, {
    onMount: (s, close) => {
      const r = $('#hRefill', s); if (r) r.onclick = () => { if (buy('hearts')) { close(); renderMain(); } };
      const p = $('#hPractice', s); if (p) p.onclick = () => { close(); startLesson({ kind: 'practice', mode: 'mix' }); };
      const timer = setInterval(() => { const t = $('#hTimer', s); if (!t || !document.body.contains(t)) return clearInterval(timer); t.textContent = fmtTime(nextHeartIn()); }, 1000);
    },
  });
}

function buy(item) {
  const price = PRICES[item];
  if (D.gems < price) { toast(`Dir fehlen ${price - D.gems} 💎`); return false; }
  if (item === 'freeze' && D.streak.freezes >= 2) { toast('Du kannst höchstens 2 Streak-Freezes haben.'); return false; }
  if (item === 'hearts' && D.hearts.n >= HEART_MAX) { toast('Deine Herzen sind schon voll.'); return false; }
  D.gems -= price;
  if (item === 'freeze') D.streak.freezes++;
  if (item === 'hearts') D.hearts = { n: HEART_MAX, ts: Date.now() };
  if (item === 'boost') D.boostUntil = Math.max(Date.now(), D.boostUntil) + 15 * 60000;
  Sound.play('chest'); Store.save(); toast('Gekauft! ✨'); return true;
}

function openChest({ big, title, onDone }) {
  Sound.unlock();
  sheet(`<div class="center chest-open"><h2>${title}</h2><div class="chest-stage" id="cs">${chestSVG(false, 160, big ? '#8B5CF6' : '#FFC93C')}</div>
    <div id="rw"></div><button class="btn primary big" id="cOpen">Öffnen!</button></div>`, {
    center: true, dismiss: false,
    onMount: (s, close) => {
      const btn = $('#cOpen', s);
      btn.onclick = () => {
        if (btn.dataset.done) { close(); onDone && onDone(); return; }
        const cs = $('#cs', s); cs.classList.add('shake');
        btn.disabled = true;
        setTimeout(() => {
          const list = rollReward(big); applyReward(list); const na = checkAch(); Store.save();
          cs.classList.remove('shake'); cs.innerHTML = `<div class="rays"></div>${chestSVG(true, 160, big ? '#8B5CF6' : '#FFC93C')}`; cs.classList.add('opened');
          $('#rw', s).innerHTML = `<div class="rewards">${list.map(r => `<div class="rw">${rewardLabel(r)}</div>`).join('')}</div>`;
          Sound.play('chest'); confetti();
          btn.disabled = false; btn.dataset.done = '1'; btn.textContent = 'Super!';
          if (na.length) setTimeout(() => toast(`🏆 Erfolg: ${na.map(a => a.t).join(', ')}`), 900);
        }, 900);
      };
    },
  });
}

/* ---------- Üben ---------- */
function learnedPool(L) {
  const C = COURSES[L], n = D.courses[L].done; const words = [], sents = [];
  for (let i = 0; i < n; i++) { words.push(...C.stages[i].w.map(parseW)); sents.push(...C.stages[i].s.map(parseS)); }
  return { words, sents };
}
function renderPractice(c) {
  const L = D.lang, C = COURSES[L], pool = learnedPool(L), has = pool.words.length > 0;
  const allChars = Object.keys(CHARACTERS);
  c.innerHTML = `
    <h1 class="page-title">Üben</h1>
    <p class="muted page-sub">Wiederhole, was du schon kannst. Jede Übung bringt +10 XP und ein ❤️ zurück.</p>
    ${has ? '' : `<div class="card empty">${foxSVG('happy', 70)}<p>Schließe zuerst Stage 1 ab – dann kannst du hier üben.</p></div>`}
    <div class="practice-grid ${has ? '' : 'disabled'}">
      <button class="pcard" data-mode="mix" style="--pc:#FF7A3D"><span>🔀</span><b>Gemischt</b><small>Alles durcheinander</small></button>
      <button class="pcard" data-mode="listen" style="--pc:#1FB5A8"><span>🎧</span><b>Hören</b><small>Ohren spitzen</small></button>
      <button class="pcard" data-mode="speak" style="--pc:#8B5CF6"><span>🎙️</span><b>Sprechen</b><small>${SR ? 'Aussprache üben' : 'Nicht verfügbar'}</small></button>
      <button class="pcard" data-mode="words" style="--pc:#3A86FF"><span>📚</span><b>Vokabeln</b><small>${pool.words.length} Wörter</small></button>
    </div>
    <h2 class="sec-title">Deine Freunde</h2>
    <div class="friends">${['fox', ...allChars].map(k => k === 'fox'
      ? `<button class="friend" data-friend="fox">${userAvatar(0, 64)}<b>Fips</b><small>Dein Coach</small></button>`
      : `<button class="friend" data-char="${k}">${charAvatar(k, 64)}<b>${CHARACTERS[k].name}</b><small>${COURSES.es.chars.includes(k) ? '🇪🇸' : '🇳🇱'} ${CHARACTERS[k].from}</small></button>`).join('')}</div>`;
  $$('[data-mode]', c).forEach(b => b.onclick = () => {
    if (!has) return toast('Schließe zuerst Stage 1 ab.');
    const m = b.dataset.mode;
    if (m === 'words') return showWordList(L, pool.words);
    if (m === 'speak' && !SR) return toast('Dein Browser unterstützt keine Spracherkennung.');
    if (m === 'speak' && !D.settings.speak) return toast('Sprechübungen sind in deinem Profil ausgeschaltet.');
    startLesson({ kind: 'practice', mode: m });
  });
  $$('[data-char]', c).forEach(b => b.onclick = () => showCharSheet(b.dataset.char));
  const f = $('[data-friend]', c); if (f) f.onclick = () => sheet(`<div class="center">${foxSVG('cheer', 120)}<h2>Fips</h2><p class="muted">Dein Lern-Coach</p><p>Fips ist ein Fuchs, der in jeder Sprache quasseln will. Er feuert dich bei jeder Lektion an – und freut sich riesig über deine Streak!</p><button class="btn big" data-close>Schließen</button></div>`);
}
function showWordList(L, words) {
  sheet(`<h2>Deine Vokabeln (${words.length})</h2><p class="muted">Tippe ein Wort, um es zu hören.</p>
    <div class="wordlist">${words.map((w, i) => `<button class="wl" data-i="${i}"><span>${w.e}</span><b>${esc(w.t)}</b><small>${esc(w.d)}</small></button>`).join('')}</div>`,
    { onMount: (s) => $$('.wl', s).forEach(b => b.onclick = () => { Voice.unlock(); Voice.say(words[+b.dataset.i].t, L); }) });
}

/* ---------- Shop ---------- */
function renderShop(c) {
  const boostLeft = Math.max(0, D.boostUntil - Date.now());
  const items = [
    ['freeze', '🧊', 'Streak-Freeze', 'Schützt deine Streak, wenn du mal einen Tag verpasst.', `Du hast ${D.streak.freezes}/2`],
    ['hearts', '❤️', 'Herzen auffüllen', 'Sofort wieder 5 volle Herzen.', `Aktuell ${D.hearts.n}/${HEART_MAX}`],
    ['boost', '⚡', 'Doppel-XP', '15 Minuten lang doppelte XP für alles.', boostLeft ? `Aktiv: noch ${fmtTime(boostLeft)}` : ''],
  ];
  c.innerHTML = `
    <h1 class="page-title">Shop</h1>
    <div class="card gem-bal"><span>💎</span><div><b>${D.gems}</b><small>Juwelen</small></div><p>Juwelen bekommst du aus Truhen.</p></div>
    ${items.map(([k, e, t, d, note]) => `<div class="card shop-item"><span class="si-e">${e}</span><div class="si-t"><b>${t}</b><small>${d}</small>${note ? `<em>${note}</em>` : ''}</div><button class="btn primary price" data-buy="${k}">${PRICES[k]} 💎</button></div>`).join('')}`;
  $$('[data-buy]', c).forEach(b => b.onclick = () => { if (buy(b.dataset.buy)) renderMain(); });
}

/* ---------- Profil ---------- */
function renderProfile(c) {
  const days = [...Array(7)].map((_, i) => dateAdd(todayStr(), i - 6));
  const max = Math.max(D.goal, ...days.map(d => D.xpLog[d] || 0));
  const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const since = new Date(D.createdAt).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  c.innerHTML = `
    <div class="profile-head">
      <button class="ph-av" id="editProf">${userAvatar(D.avatar, 96)}<span class="edit">✏️</span></button>
      <h1>${esc(D.username)}</h1><p class="muted">Dabei seit ${since}${Store.email ? ` · ${esc(Store.email)}` : ''}</p>
    </div>
    <div class="stats-grid">
      <div class="st"><span>🔥</span><b>${D.streak.count}</b><small>Streak</small></div>
      <div class="st"><span>🏆</span><b>${D.streak.best}</b><small>Rekord</small></div>
      <div class="st"><span>⭐</span><b>${D.xp}</b><small>XP gesamt</small></div>
      <div class="st"><span>📘</span><b>${D.stats.lessons}</b><small>Lektionen</small></div>
    </div>
    <h2 class="sec-title">Diese Woche</h2>
    <div class="card chart">${days.map(d => { const v = D.xpLog[d] || 0; const dt = new Date(d + 'T12:00:00');
      return `<div class="col"><em>${v || ''}</em><div class="b" style="height:${Math.max(4, 100 * v / max)}%"></div><small>${wd[dt.getDay()]}</small></div>`; }).join('')}
      <div class="goal-line" style="bottom:calc(22px + ${(100 * D.goal / max) * 0.78}%)"></div></div>
    <h2 class="sec-title">Kurse</h2>
    ${Object.entries(COURSES).map(([k, co]) => { const d = D.courses[k].done; return `<div class="card course-row"><span class="flag">${co.flag}</span><div><b>${co.name}</b><small>${d} von ${co.stages.length} Stages</small><span class="mini-bar"><i style="width:${100 * d / co.stages.length}%"></i></span></div></div>`; }).join('')}
    <h2 class="sec-title">Erfolge <small>${D.ach.length}/${ACH.length}</small></h2>
    <div class="ach-grid">${ACH.map(a => `<button class="ach ${D.ach.includes(a.id) ? 'got' : ''}" data-ach="${a.id}"><span>${a.e}</span><small>${a.t}</small></button>`).join('')}</div>
    <h2 class="sec-title">Einstellungen</h2>
    <div class="card settings">
      <label class="set"><span>🎯 Tagesziel</span><select id="sGoal">${[10, 20, 30, 50].map(x => `<option value="${x}" ${D.goal === x ? 'selected' : ''}>${x} XP</option>`).join('')}</select></label>
      <label class="set"><span>🔊 Soundeffekte</span><input type="checkbox" class="sw" id="sSound" ${D.settings.sound ? 'checked' : ''}></label>
      <label class="set"><span>🎙️ Sprechübungen</span><input type="checkbox" class="sw" id="sSpeak" ${D.settings.speak ? 'checked' : ''}></label>
      <label class="set"><span>🐢 Sprechtempo</span><select id="sRate"><option value="0.75" ${D.settings.rate == 0.75 ? 'selected' : ''}>Langsam</option><option value="0.9" ${D.settings.rate == 0.9 ? 'selected' : ''}>Normal</option><option value="1" ${D.settings.rate == 1 ? 'selected' : ''}>Schnell</option></select></label>
    </div>
    <div class="card account">
      <p>${Store.mode === 'cloud' ? `☁️ Konto in der Cloud gespeichert${Store.sync === 'error' ? ' · <span class="warn">Sync ausstehend</span>' : ' · synchronisiert'}` : Store.mode === 'offline' ? '📡 Offline – wird später synchronisiert' : '🔒 Lokales Konto (nur auf diesem Gerät)'}</p>
      <button class="btn big" id="logout">Abmelden</button>
    </div>
    <p class="footer-note">Quasselfuchs · Version 1.2</p>`;
  $('#editProf').onclick = showEditProfile;
  $$('[data-ach]', c).forEach(b => b.onclick = () => { const a = ACH.find(x => x.id === b.dataset.ach); toast(`${a.e} <b>${a.t}</b> – ${a.d}${D.ach.includes(a.id) ? ' ✅' : ''}`, 2600); });
  $('#sGoal').onchange = (e) => { D.goal = +e.target.value; Store.save(); };
  $('#sSound').onchange = (e) => { D.settings.sound = e.target.checked; Store.save(); };
  $('#sSpeak').onchange = (e) => { D.settings.speak = e.target.checked; Store.save(); };
  $('#sRate').onchange = (e) => { D.settings.rate = +e.target.value; Store.save(); Voice.unlock(); Voice.say(D.lang === 'es' ? 'Hola, ¿qué tal?' : 'Hallo, hoe gaat het?', D.lang); };
  $('#logout').onclick = () => sheet(`<div class="center"><h2>Abmelden?</h2><p class="muted">${Store.mode === 'local' ? 'Dein Fortschritt bleibt auf diesem Gerät gespeichert.' : 'Dein Fortschritt ist in der Cloud gespeichert.'}</p><button class="btn red big" id="lo">Abmelden</button><button class="btn big ghost" data-close>Abbrechen</button></div>`,
    { onMount: (s, close) => { $('#lo', s).onclick = async () => { close(); await Store.logout(); UI.tab = 'learn'; render(); }; } });
}
function showEditProfile() {
  let av = D.avatar;
  sheet(`<h2>Profil bearbeiten</h2><label class="lbl">Name<input id="pName" maxlength="20" value="${esc(D.username)}"></label>
    <div class="avatar-grid">${AVATARS.map((a, i) => `<button class="av ${i === av ? 'on' : ''}" data-av="${i}">${userAvatar(i, 56)}</button>`).join('')}</div>
    <button class="btn primary big" id="pSave">Speichern</button>`, {
    onMount: (s, close) => {
      $$('[data-av]', s).forEach(b => b.onclick = () => { av = +b.dataset.av; $$('.av', s).forEach(x => x.classList.toggle('on', x === b)); });
      $('#pSave', s).onclick = () => { const n = $('#pName', s).value.trim(); if (n) D.username = n; D.avatar = av; Store.save(); close(); renderMain(); };
    },
  });
}

/* =========================================================
   Lektionen
   ========================================================= */
let LS = null;
const PRAISE = ['Super!', 'Richtig!', 'Klasse!', 'Genau so!', 'Stark!', 'Perfekt!', 'Weiter so!', 'Wow!'];
const langName = (L) => COURSES[L].name;

function distract(list, correct, n, key) {
  const seen = new Set([key(correct)]); const out = [];
  for (const x of shuffle(list)) { const k = key(x); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; }
  return out;
}

function buildStage(L, idx) {
  const C = COURSES[L], st = C.stages[idx];
  const words = st.w.map(parseW), sents = st.s.map(parseS);
  const host = C.chars[idx % 2];
  const w = shuffle(words), s = shuffle(sents), W = (i) => w[i % w.length];
  const ex = [
    { type: 'pic', w: W(0) }, { type: 'trans', w: W(1) }, { type: 'pic', w: W(2) }, { type: 'listen', w: W(3) },
    { type: 'match', pairs: shuffle(words).slice(0, 5) },
    { type: 'dialog', s: s[0] }, { type: 'bank', s: s[1], dir: 'de' }, { type: 'type', w: W(4) },
    { type: 'bank', s: s[2], dir: 'target' }, { type: 'listenBank', s: s[3] },
    canSpeak() ? { type: 'speak', text: pick([s[0].t, s[1].t, W(5).t]) } : { type: 'listen', w: W(5) },
    { type: 'rev', w: W(6) }, { type: 'pic', w: W(7) },
  ];
  ex.forEach(e => { e.pool = { words, sents }; e.char = host; });
  return ex;
}
function buildPractice(L, mode) {
  const pool = learnedPool(L); if (!pool.words.length) return [];
  const C = COURSES[L], chars = C.chars;
  // Wörter aus den letzten Stages etwas häufiger
  const w = () => pick(Math.random() < 0.5 ? pool.words.slice(-16) : pool.words);
  const s = () => pick(Math.random() < 0.5 ? pool.sents.slice(-8) : pool.sents);
  let types;
  if (mode === 'listen') types = ['listen', 'listenBank', 'dialog', 'listen', 'listenBank', 'dialog', 'listen', 'listenBank', 'dialog', 'listenBank'];
  else if (mode === 'speak') types = Array(8).fill('speak');
  else types = shuffle(['pic', 'trans', 'rev', 'listen', 'bank', 'type', 'dialog', 'listenBank', 'match', canSpeak() ? 'speak' : 'type']);
  return types.map(t => {
    const e = { type: t, pool, char: pick(chars) };
    if (['pic', 'trans', 'rev', 'listen', 'type'].includes(t)) e.w = w();
    if (['dialog', 'listenBank', 'bank'].includes(t)) e.s = s();
    if (t === 'bank') e.dir = pick(['de', 'target']);
    if (t === 'match') e.pairs = shuffle(pool.words).filter((x, i, a) => a.findIndex(y => y.t === x.t || y.d === x.d) === i).slice(0, 5);
    if (t === 'speak') e.text = Math.random() < 0.5 ? s().t : w().t;
    return e;
  });
}

function startLesson(opts) {
  Sound.unlock(); Voice.unlock(); tickHearts();
  if (opts.kind === 'stage' && D.hearts.n <= 0) return showNoHearts();
  const ex = opts.kind === 'stage' ? buildStage(D.lang, opts.idx) : buildPractice(D.lang, opts.mode);
  if (!ex.length) return toast('Schließe zuerst eine Stage ab.');
  Clips.prefetch(lessonClips(D.lang, ex));
  LS = { ...opts, L: D.lang, queue: ex, total: ex.length, solved: 0, mistakes: 0, start: Date.now(), combo: 0, speakOk: 0 };
  app.innerHTML = `
  <div class="screen lesson">
    <div class="lesson-top">
      <button class="x" id="quit" aria-label="Beenden">✕</button>
      <div class="bar"><div class="fill" id="lbar"></div></div>
      <div class="lhearts" id="lhearts">${opts.kind === 'stage' ? `❤️ ${D.hearts.n}` : '🎯'}</div>
    </div>
    <div class="lesson-body" id="lbody"></div>
    <div class="lesson-foot" id="lfoot"><button class="btn primary big" id="checkBtn" disabled>Prüfen</button></div>
    <div class="feedback" id="fb"></div>
  </div>`;
  $('#quit').onclick = () => sheet(`<div class="center">${foxSVG('sad', 100)}<h2>Wirklich aufhören?</h2><p class="muted">Dein Fortschritt in dieser Lektion geht verloren.</p>
    <button class="btn primary big" data-close>Weiterlernen</button><button class="btn big ghost red-text" id="qq">Beenden</button></div>`,
    { onMount: (s, close) => { $('#qq', s).onclick = () => { close(); if ('speechSynthesis' in window) speechSynthesis.cancel(); LS = null; renderMain(); }; } });
  nextExercise();
}
function showNoHearts() {
  sheet(`<div class="center">${foxSVG('sad', 110)}<h2>Keine Herzen mehr</h2><p class="muted">Nächstes Herz in ${fmtTime(nextHeartIn())}. Übe, um Herzen zurückzubekommen – oder fülle sie mit Juwelen auf.</p>
    <button class="btn primary big" id="nhRefill">Auffüllen · ${PRICES.hearts} 💎</button><button class="btn big" id="nhPractice">🎯 Üben für +1 ❤️</button><button class="btn big ghost" data-close>Später</button></div>`, {
    center: true,
    onMount: (s, close) => {
      $('#nhRefill', s).onclick = () => { if (buy('hearts')) { close(); if (LS) { $('#lhearts').textContent = `❤️ ${D.hearts.n}`; } else renderMain(); } };
      $('#nhPractice', s).onclick = () => { close(); if (learnedPool(D.lang).words.length) startLesson({ kind: 'practice', mode: 'mix' }); else toast('Zum Üben brauchst du mindestens eine geschaffte Stage. Warte kurz auf ein neues Herz.'); };
    },
  });
}
function updateBar() { const f = $('#lbar'); if (f) f.style.width = (100 * LS.solved / LS.total) + '%'; }

function nextExercise() {
  if (!LS) return;
  updateBar();
  if (!LS.queue.length) return finishLesson();
  const e = LS.queue.shift(); LS.cur = e;
  const body = $('#lbody'), btn = $('#checkBtn');
  body.innerHTML = ''; body.classList.remove('locked'); btn.disabled = true; btn.textContent = 'Prüfen'; btn.style.display = '';
  const ctx = {
    setReady: (v) => { btn.disabled = !v; },
    autoCheck: () => doCheck(),
    hideCheck: () => { btn.style.display = 'none'; },
  };
  const api = EX[e.type](e, ctx);
  LS.api = api;
  body.appendChild(api.node);
  body.scrollTop = 0;
  btn.onclick = doCheck;
  if (api.mount) api.mount();
}
function doCheck() {
  if (!LS || !LS.api) return;
  const r = LS.api.check(); if (!r) return;
  const e = LS.cur; LS.api = null; $('#lbody').classList.add('locked');
  if (r.ok) {
    LS.solved++; LS.combo++;
    if (!r.skipped) Sound.play('ok');
    if (e.type === 'speak' && !r.skipped) LS.speakOk++;
  } else {
    LS.combo = 0;
    if (r.noPenalty) { LS.solved++; }
    else {
      LS.mistakes++; Sound.play('bad');
      if (LS.kind === 'stage') {
        tickHearts(); D.hearts.n = Math.max(0, D.hearts.n - 1);
        const lh = $('#lhearts'); lh.textContent = `❤️ ${D.hearts.n}`; lh.classList.remove('pop'); void lh.offsetWidth; lh.classList.add('pop');
        const bh = el('<div class="heart-break">💔</div>'); document.body.appendChild(bh); setTimeout(() => bh.remove(), 1100);
        setTimeout(() => Sound.play('heart'), 250); Store.save();
      }
      if (!e.retried) { e.retried = true; LS.queue.push(e); } else LS.solved++;
    }
  }
  updateBar(); if (r.ok) { const f = $('#lbar'); f.classList.remove('shine'); void f.offsetWidth; f.classList.add('shine'); }
  showFeedback(r);
}
function showFeedback(r) {
  const fb = $('#fb'); $('#checkBtn').style.display = 'none';
  const combo = r.ok && !r.skipped && [3, 5, 8, 12].includes(LS.combo) ? `<div class="combo">${foxSVG('cheer', 40)} ${LS.combo} richtig in Folge! 🔥</div>` : '';
  fb.className = 'feedback show ' + (r.ok ? 'ok' : 'bad');
  fb.innerHTML = `<div class="fb-in">
    ${combo}
    <div class="fb-row"><div class="fb-fox ${r.ok ? 'jump' : 'droop'}">${foxSVG(r.ok ? 'cheer' : 'sad', 54)}</div>
    <div class="fb-title">${r.skipped ? 'Okay!' : r.ok ? `${pick(PRAISE)}` : 'Nicht ganz…'}</div></div>
    ${r.answer && (!r.ok || r.note) ? `<div class="fb-ans">${r.ok ? 'Lösung' : 'Richtig'}: <b>${esc(r.answer)}</b>${r.say ? ` <button class="spk mini" id="fbSay">🔊</button>` : ''}</div>` : ''}
    ${r.meaning ? `<div class="fb-note">Bedeutung: ${esc(r.meaning)}</div>` : ''}
    ${r.note ? `<div class="fb-note">${r.note}</div>` : ''}
    <button class="btn big ${r.ok ? 'green' : 'red'}" id="contBtn">Weiter</button></div>`;
  const say = $('#fbSay'); if (say) say.onclick = () => Voice.say(r.say, LS.L);
  if (r.ok && r.say && !r.skipped) setTimeout(() => LS && Voice.say(r.say, LS.L), 150);
  $('#contBtn').onclick = () => {
    fb.className = 'feedback'; Sound.play('whoosh');
    if (LS.kind === 'stage' && D.hearts.n <= 0) return outOfHeartsInLesson();
    nextExercise();
  };
}
function outOfHeartsInLesson() {
  sheet(`<div class="center">${foxSVG('sad', 110)}<h2>Keine Herzen mehr!</h2><p class="muted">Fülle deine Herzen auf, um weiterzumachen – sonst endet die Lektion hier.</p>
    <button class="btn primary big" id="oh1">Auffüllen · ${PRICES.hearts} 💎</button><button class="btn big ghost red-text" id="oh2">Lektion beenden</button></div>`, {
    center: true, dismiss: false,
    onMount: (s, close) => {
      $('#oh1', s).onclick = () => { if (buy('hearts')) { close(); $('#lhearts').textContent = `❤️ ${D.hearts.n}`; nextExercise(); } };
      $('#oh2', s).onclick = () => { close(); LS = null; renderMain(); };
    },
  });
}

function finishLesson() {
  const L = LS.L, C = COURSES[L];
  const secs = Math.round((Date.now() - LS.start) / 1000);
  const acc = Math.round(100 * LS.total / (LS.total + LS.mistakes));
  let base, first = false, heartGain = false, unitDone = -1;
  if (LS.kind === 'stage') {
    const cr = D.courses[L]; first = LS.idx === cr.done;
    base = first ? 10 : 5; if (LS.mistakes === 0) base += 5;
    if (first) { cr.done++; if (cr.done % STAGES_PER_UNIT === 0) unitDone = cr.done / STAGES_PER_UNIT - 1; }
  } else {
    base = 10; D.stats.practice++;
    tickHearts(); if (D.hearts.n < HEART_MAX) { D.hearts.n++; heartGain = true; }
  }
  const goalBefore = D.daily.xp;
  const { v, boosted } = addXP(base);
  D.stats.lessons++; if (LS.mistakes === 0) D.stats.perfect++; D.stats.speak += LS.speakOk;
  const goalReached = goalBefore < D.goal && D.daily.xp >= D.goal && !D.daily.chest;
  const streakUp = bumpStreak();
  const newAch = checkAch();
  Store.save();
  const mistakes = LS.mistakes; LS = null;

  const steps = [];
  steps.push(() => `
    <div class="res-fox">${foxSVG('cheer', 150)}</div>
    <h1 class="res-title">${mistakes === 0 ? 'Perfekte Lektion!' : 'Lektion geschafft!'}</h1>
    <p class="muted center">${first ? `Stage ${D.courses[L].done} von ${C.stages.length} in ${C.name} erledigt.` : heartGain ? 'Du hast ein ❤️ zurückbekommen.' : 'Stark gemacht!'}</p>
    <div class="res-tiles">
      <div class="rt" style="--c:#FFC93C"><small>XP</small><b>+<span data-count="${v}">0</span>${boosted ? ' ⚡' : ''}</b></div>
      <div class="rt" style="--c:#3DCC6E"><small>Genauigkeit</small><b><span data-count="${acc}">0</span>%</b></div>
      <div class="rt" style="--c:#3A86FF"><small>Zeit</small><b>${Math.floor(secs / 60)}:${pad(secs % 60)}</b></div>
    </div>`);
  if (streakUp) steps.push(() => `
    <div class="big-flame pulse">🔥</div>
    <h1 class="res-title"><span data-count="${D.streak.count}" data-from="${Math.max(0, D.streak.count - 1)}">${Math.max(0, D.streak.count - 1)}</span> ${D.streak.count === 1 ? 'Tag' : 'Tage'} Streak!</h1>
    <p class="muted center">${D.streak.count === 1 ? 'Deine Streak hat begonnen. Komm morgen wieder!' : 'Du bist on fire! Mach morgen weiter.'}</p>
    <div class="week">${weekDots()}</div>`);
  if (unitDone >= 0) steps.push(() => `
    <div class="res-fox">${chestSVG(false, 140, '#8B5CF6')}</div>
    <h1 class="res-title">Einheit ${unitDone + 1} geschafft!</h1>
    <p class="muted center">Auf dem Lernpfad wartet jetzt eine Truhe auf dich.</p>`);
  newAch.forEach(a => steps.push(() => `
    <div class="ach-big">${a.e}</div><h1 class="res-title">Neuer Erfolg!</h1><p class="center"><b>${a.t}</b><br><span class="muted">${a.d}</span></p>`));

  let i = 0;
  const show = () => {
    app.innerHTML = `<div class="screen result"><div class="res-body">${steps[i]()}</div><div class="lesson-foot"><button class="btn primary big" id="resNext">Weiter</button></div></div>`;
    if (i === 0) { Sound.play('win'); confetti(); } else if (steps[i]().includes('big-flame')) Sound.play('fire'); else Sound.play('chest');
    $$('[data-count]').forEach(n => countUp(n, +n.dataset.count, +(n.dataset.from || 0)));
    $('#resNext').onclick = () => {
      i++;
      if (i < steps.length) return show();
      UI.tab = 'learn'; renderMain();
      if (goalReached) setTimeout(() => openChest({ big: false, title: '🎯 Tagesziel erreicht!', onDone: () => { D.daily.chest = true; Store.save(); renderMain(); } }), 250);
    };
  };
  show();
}

function countUp(node, to, from = 0) {
  const start = performance.now(), dur = 900; let lastTick = 0;
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    node.textContent = v; if (v !== lastTick && to - from <= 40) { lastTick = v; Sound.play('tick'); }
    if (p < 1) requestAnimationFrame(step);
  };
  setTimeout(() => requestAnimationFrame(step), 350);
}

/* ---------- Übungstypen ---------- */
const EX = {};
const spk = (text, extra = '') => `<button class="spk ${extra}" data-say="${esc(text)}" aria-label="Anhören">🔊</button>`;
function wireSpk(node, char = null) {
  const pitch = char ? CHARACTERS[char].pitch : 1;
  $$('[data-say]', node).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); Voice.say(b.dataset.say, LS.L, { slow: b.classList.contains('slow'), pitch, char }); });
}
function markOpts(node, sel, correct) {
  const o = $$('.opt', node);
  if (o[correct]) o[correct].classList.add('right');
  if (sel !== correct && o[sel]) o[sel].classList.add('wrongpick');
}
function optionList(node, ctx, onSel) {
  let sel = null;
  $$('.opt', node).forEach(b => b.onclick = () => { $$('.opt', node).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = +b.dataset.i; Sound.play('tap'); onSel && onSel(sel); ctx.setReady(true); });
  return () => sel;
}

// Bild wählen: deutsches Wort → Emoji-Karten mit Zielwort
EX.pic = (e, ctx) => {
  const opts = shuffle([e.w, ...distract(e.pool.words, e.w, 3, x => x.e + x.t)]);
  const node = el(`<div class="ex"><h3 class="ex-q">Was heißt „${esc(e.w.d)}“?</h3>
    <div class="grid2">${opts.map((o, i) => `<button class="opt pic" data-i="${i}"><span class="emo">${o.e}</span><b>${esc(o.t)}</b></button>`).join('')}</div></div>`);
  const get = optionList(node, ctx, (i) => Voice.say(opts[i].t, LS.L));
  return { node, check: () => { markOpts(node, get(), opts.indexOf(e.w)); return { ok: opts[get()] === e.w, answer: e.w.t, say: e.w.t }; } };
};
// Zielwort → deutsche Bedeutung
EX.trans = (e, ctx) => {
  const opts = shuffle([e.w, ...distract(e.pool.words, e.w, 3, x => x.d)]);
  const node = el(`<div class="ex"><h3 class="ex-q">Was bedeutet das?</h3>
    <div class="prompt-word">${spk(e.w.t)}<span>${esc(e.w.t)}</span></div>
    <div class="list">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.d)}</button>`).join('')}</div></div>`);
  wireSpk(node);
  const get = optionList(node, ctx);
  return { node, mount: () => setTimeout(() => Voice.say(e.w.t, LS.L), 250), check: () => { markOpts(node, get(), opts.indexOf(e.w)); return { ok: opts[get()] === e.w, answer: e.w.d }; } };
};
// Deutsch → Zielwort wählen
EX.rev = (e, ctx) => {
  const opts = shuffle([e.w, ...distract(e.pool.words, e.w, 3, x => x.t)]);
  const node = el(`<div class="ex"><h3 class="ex-q">Wie sagt man „${esc(e.w.d)}“ auf ${langName(LS.L)}?</h3>
    <div class="list">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div></div>`);
  const get = optionList(node, ctx, (i) => Voice.say(opts[i].t, LS.L));
  return { node, check: () => { markOpts(node, get(), opts.indexOf(e.w)); return { ok: opts[get()] === e.w, answer: e.w.t, say: e.w.t }; } };
};
// Hören → Wort wählen
EX.listen = (e, ctx) => {
  const opts = shuffle([e.w, ...distract(e.pool.words, e.w, 3, x => x.t)]);
  const node = el(`<div class="ex"><h3 class="ex-q">Was hörst du?</h3>
    <div class="listen-btns">${spk(e.w.t, 'huge')}${spk(e.w.t, 'slow')}</div>
    <div class="list">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div></div>`);
  $('.slow', node).textContent = '🐢';
  wireSpk(node);
  const get = optionList(node, ctx);
  return { node, mount: () => setTimeout(() => Voice.say(e.w.t, LS.L), 300), check: () => { markOpts(node, get(), opts.indexOf(e.w)); return { ok: opts[get()] === e.w, answer: e.w.t, meaning: e.w.d }; } };
};
// Dialog mit Charakter
EX.dialog = (e, ctx) => {
  const ch = CHARACTERS[e.char];
  const opts = shuffle([e.s, ...distract(e.pool.sents, e.s, 2, x => x.d)]);
  const node = el(`<div class="ex"><h3 class="ex-q">Was sagt ${ch.name}?</h3>
    <div class="dialog">${charAvatar(e.char, 84)}<button class="bubble say" data-say="${esc(e.s.t)}">🔊 ${esc(e.s.t)}</button></div>
    <div class="list">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.d)}</button>`).join('')}</div></div>`);
  wireSpk(node, e.char);
  const get = optionList(node, ctx);
  return { node, mount: () => setTimeout(() => Voice.say(e.s.t, LS.L, { pitch: ch.pitch, char: e.char }), 250), check: () => { markOpts(node, get(), opts.indexOf(e.s)); return { ok: opts[get()] === e.s, answer: e.s.d }; } };
};
// Wortbausteine
function wordBank(node, ctx, answerTokens, distractTokens, speakTokens) {
  const all = shuffle([...answerTokens, ...distractTokens]);
  const pool = $('.bank-pool', node), ans = $('.bank-answer', node);
  pool.innerHTML = all.map((t, i) => `<button class="tok" data-i="${i}">${esc(t)}</button>`).join('');
  const chosen = [];
  const refresh = () => { ctx.setReady(chosen.length > 0); };
  $$('.tok', pool).forEach(b => b.onclick = () => {
    if (b.classList.contains('used')) return;
    b.classList.add('used'); const i = +b.dataset.i; chosen.push(i);
    if (speakTokens) Voice.say(all[i], LS.L); else Sound.play('tap');
    const a = el(`<button class="tok in" style="--d:${chosen.length * 40}ms">${esc(all[i])}</button>`);
    a.onclick = () => { const k = chosen.indexOf(i); chosen.splice(k, 1); a.remove(); b.classList.remove('used'); refresh(); };
    ans.appendChild(a); refresh();
  });
  return () => chosen.map(i => all[i]).join(' ');
}
function extraTokens(sents, exclude, side, n) {
  const have = new Set(tokens(exclude).map(norm)); const out = [];
  for (const s of shuffle(sents)) for (const t of shuffle(tokens(s[side]))) { if (!have.has(norm(t))) { have.add(norm(t)); out.push(t); } if (out.length >= n) return out; }
  return out;
}
EX.bank = (e, ctx) => {
  const toDe = e.dir === 'de';
  const prompt = toDe ? e.s.t : e.s.d, answer = toDe ? e.s.d : e.s.t;
  const node = el(`<div class="ex"><h3 class="ex-q">Übersetze diesen Satz</h3>
    <div class="dialog small">${charAvatar(e.char, 60)}<div class="bubble">${toDe ? spk(e.s.t) : ''}<span>${esc(prompt)}</span></div></div>
    <div class="bank-answer"></div><div class="bank-pool"></div></div>`);
  wireSpk(node, e.char);
  const get = wordBank(node, ctx, tokens(answer), extraTokens(e.pool.sents, answer, toDe ? 'd' : 't', 3), !toDe);
  return { node, mount: () => toDe && setTimeout(() => Voice.say(e.s.t, LS.L, { pitch: CHARACTERS[e.char].pitch, char: e.char }), 250),
    check: () => { const ok = norm(get()) === norm(answer); $('.bank-answer', node).classList.add(ok ? 'good' : 'bad'); return { ok, answer, say: e.s.t }; } };
};
EX.listenBank = (e, ctx) => {
  const node = el(`<div class="ex"><h3 class="ex-q">Tippe, was du hörst</h3>
    <div class="listen-btns">${spk(e.s.t, 'huge')}${spk(e.s.t, 'slow')}</div>
    <div class="bank-answer"></div><div class="bank-pool"></div></div>`);
  $('.slow', node).textContent = '🐢';
  wireSpk(node);
  const get = wordBank(node, ctx, tokens(e.s.t), extraTokens(e.pool.sents, e.s.t, 't', 3), false);
  return { node, mount: () => setTimeout(() => Voice.say(e.s.t, LS.L), 300), check: () => { const ok = norm(get()) === norm(e.s.t); $('.bank-answer', node).classList.add(ok ? 'good' : 'bad'); return { ok, answer: e.s.t, meaning: e.s.d }; } };
};
// Wort eintippen
function stripArticle(s, L) { const ws = s.split(' '); if (ws.length > 1 && COURSES[L].articles.includes(ws[0])) ws.shift(); return ws.join(' '); }
EX.type = (e, ctx) => {
  const C = COURSES[LS.L];
  const node = el(`<div class="ex"><h3 class="ex-q">Schreib auf ${C.name}:</h3>
    <div class="prompt-word de"><span class="emo">${e.w.e}</span><span>${esc(e.w.d)}</span></div>
    <input class="type-in" id="typeIn" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Deine Antwort…" lang="${C.tts}">
    <div class="special">${C.special.map(c => `<button class="sp" data-c="${c}">${c}</button>`).join('')}</div></div>`);
  const inp = $('#typeIn', node);
  inp.oninput = () => ctx.setReady(inp.value.trim().length > 0);
  inp.onkeydown = (ev) => { if (ev.key === 'Enter' && inp.value.trim()) { ev.preventDefault(); inp.blur(); ctx.autoCheck(); } };
  $$('.sp', node).forEach(b => { b.onmousedown = (ev) => ev.preventDefault(); b.onclick = () => {
    const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? s;
    inp.value = inp.value.slice(0, s) + b.dataset.c + inp.value.slice(en); inp.focus(); inp.setSelectionRange(s + 1, s + 1); inp.oninput(); }; });
  return {
    node, mount: () => setTimeout(() => inp.focus(), 200),
    check: () => { const r = typeCheck(); inp.classList.add(r.ok ? 'good' : 'bad'); inp.blur(); return r; },
  };
  function typeCheck() {
    {
      const L = LS.L, a = normA(inp.value), t = normA(e.w.t);
      const res = { answer: e.w.t, say: e.w.t };
      if (a === t) return { ...res, ok: true };
      if (stripArticle(a, L) === stripArticle(t, L)) return { ...res, ok: true, note: `Mit Artikel: <b>${esc(e.w.t)}</b>` };
      const na = stripArticle(norm(a), L), nt = stripArticle(norm(t), L);
      if (na === nt) return { ...res, ok: true, note: `Achte auf die Akzente: <b>${esc(e.w.t)}</b>` };
      if (nt.length >= 5 && lev(na, nt) <= 1) return { ...res, ok: true, note: `Kleiner Tippfehler – richtig ist <b>${esc(e.w.t)}</b>` };
      return { ...res, ok: false };
    }
  }
};
// Sprechen
EX.speak = (e, ctx) => {
  const node = el(`<div class="ex"><h3 class="ex-q">Sprich nach</h3>
    <div class="prompt-word">${spk(e.text)}<span>${esc(e.text)}</span></div>
    <button class="mic" id="micBtn"><span>🎙️</span><small>Tippen & sprechen</small></button>
    <div class="heard" id="heard"></div>
    <button class="link" id="noMic">Ich kann gerade nicht sprechen</button></div>`);
  wireSpk(node);
  let result = null, tries = 0;
  const mic = $('#micBtn', node), heard = $('#heard', node);
  mic.onclick = async () => {
    if (mic.classList.contains('rec')) return;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    mic.classList.add('rec'); $('small', mic).textContent = 'Ich höre zu…'; heard.textContent = '';
    try {
      const alts = await listenOnce(LS.L); tries++;
      mic.classList.remove('rec'); $('small', mic).textContent = 'Nochmal versuchen';
      if (!alts.length) { heard.innerHTML = 'Ich habe nichts gehört. Sprich etwas lauter 🙂'; return; }
      const sc = speechScore(alts, e.text, LS.L); result = sc;
      if (sc.best >= 0.72) { heard.innerHTML = `Verstanden: „${esc(sc.heard)}“`; ctx.setReady(true); setTimeout(() => ctx.autoCheck(), 350); }
      else { heard.innerHTML = `Ich habe „${esc(sc.heard)}“ verstanden. ${tries >= 2 ? 'Du kannst es nochmal versuchen oder auf Prüfen tippen.' : 'Versuch’s nochmal!'}`; if (tries >= 2) ctx.setReady(true); }
    } catch (err) {
      mic.classList.remove('rec'); $('small', mic).textContent = 'Tippen & sprechen';
      heard.innerHTML = /not-allowed|service-not-allowed/.test(err) ? 'Mikrofon nicht erlaubt. Erlaube den Zugriff in den Einstellungen oder überspringe die Übung.' : 'Spracherkennung hat nicht geklappt. Versuch es nochmal oder überspring die Übung.';
      tries++; if (tries >= 2) ctx.setReady(true);
    }
  };
  let skipped = false;
  $('#noMic', node).onclick = () => { D.speakOffUntil = Date.now() + 15 * 60000; Store.save(); skipped = true; ctx.setReady(true); ctx.autoCheck(); };
  return {
    node,
    check: () => {
      if (skipped) return { ok: true, skipped: true, note: 'Sprechübungen sind für 15 Minuten pausiert.' };
      if (result && result.best >= 0.72) return { ok: true, answer: e.text, say: e.text };
      return { ok: false, noPenalty: true, answer: e.text, say: e.text, note: 'Kein Herz verloren – Spracherkennung ist nicht immer perfekt.' };
    },
  };
};
// Paare finden
EX.match = (e, ctx) => {
  const pairs = e.pairs; const left = shuffle(pairs), right = shuffle(pairs);
  const node = el(`<div class="ex"><h3 class="ex-q">Finde die Paare</h3>
    <div class="match"><div class="mcol">${left.map((p, i) => `<button class="mt" data-side="l" data-k="${esc(p.t)}">${esc(p.t)}</button>`).join('')}</div>
    <div class="mcol">${right.map((p, i) => `<button class="mt" data-side="r" data-k="${esc(p.t)}">${esc(p.d)}</button>`).join('')}</div></div></div>`);
  ctx.hideCheck();
  let selL = null, selR = null, done = 0, errs = 0;
  const tryPair = () => {
    if (!selL || !selR) return;
    const a = selL, b = selR; selL = selR = null;
    if (a.dataset.k === b.dataset.k) {
      [a, b].forEach(x => { x.classList.remove('sel'); x.classList.add('ok'); x.disabled = true; }); done++; Sound.play('pair');
      if (done === pairs.length) setTimeout(() => { ctx.autoCheck(); }, 450);
    } else {
      errs++; [a, b].forEach(x => { x.classList.remove('sel'); x.classList.add('wrong'); setTimeout(() => x.classList.remove('wrong'), 500); }); Sound.play('bad');
    }
  };
  $$('.mt', node).forEach(b => b.onclick = () => {
    if (b.disabled) return;
    if (b.dataset.side === 'l') { if (selL) selL.classList.remove('sel'); selL = b; Voice.say(b.dataset.k, LS.L); }
    else { if (selR) selR.classList.remove('sel'); selR = b; }
    b.classList.add('sel'); tryPair();
  });
  return { node, check: () => ({ ok: true, note: errs ? `${errs} ${errs === 1 ? 'Versuch' : 'Versuche'} daneben – aber geschafft!` : '' }) };
};

/* ---------- Start ---------- */
async function boot() {
  Voice.load();
  const firstTouch = () => { Sound.unlock(); Voice.unlock(); };
  ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, firstTouch, { capture: true, passive: true }));
  app.innerHTML = `<div class="splash"><div class="bob">${foxSVG('happy', 120)}</div><b>Quasselfuchs</b></div>`;
  await Promise.all([Store.init(), Clips.load()]);
  const ok = await Store.restore();
  if (ok) { tickHearts(); refreshDay(); Store.save(); }
  render();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !D || LS) return;
    const before = D.daily.day; tickHearts(); refreshDay();
    if (before !== D.daily.day || notices.length) { Store.save(); render(); }
  });
  setInterval(() => {
    if (!D || LS) return; const before = D.hearts.n; tickHearts();
    if (D.hearts.n !== before) { Store.save(); const h = $('#tbHearts b'); if (h) h.textContent = D.hearts.n; }
  }, 30000);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
