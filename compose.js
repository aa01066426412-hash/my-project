/* ============================================================ 직접 만들기
   index.html의 음악 이론·신디사이저·저장 코드를 그대로 쓰고, 여기서는 편집 화면과 실시간 재생만 담당한다.

   곡 데이터(song)
   - drums[레인]: 16분음표 칸마다 0(없음) / 1(약하게) / 2(강하게)
   - prog[마디]: 그 마디의 코드 {root: 0~11, type} 또는 null
   - notes.bass / notes.melody: {s: 시작 칸, l: 길이(칸), p: MIDI 음높이}
   칸 하나 = 16분음표, 한 마디 = 16칸. */

const SCALES = {
  minor: { name: "마이너", iv: [0, 2, 3, 5, 7, 8, 10], fam: "minor" },
  major: { name: "메이저", iv: [0, 2, 4, 5, 7, 9, 11], fam: "major" },
  minpent: { name: "마이너 펜타토닉", iv: [0, 3, 5, 7, 10], fam: "minor" },
  majpent: { name: "메이저 펜타토닉", iv: [0, 2, 4, 7, 9], fam: "major" },
};
// 스케일 안의 코드: [키에서 떨어진 반음 수, 3화음, 7th 화음, 로마 숫자]
const DIATONIC = {
  minor: [[0, "min", "m7", "i"], [2, "dim", "m7b5", "ii°"], [3, "maj", "maj7", "III"], [5, "min", "m7", "iv"],
          [7, "min", "m7", "v"], [8, "maj", "maj7", "VI"], [10, "maj", "7", "VII"]],
  major: [[0, "maj", "maj7", "I"], [2, "min", "m7", "ii"], [4, "min", "m7", "iii"], [5, "maj", "maj7", "IV"],
          [7, "maj", "7", "V"], [9, "min", "m7", "vi"], [11, "dim", "m7b5", "vii°"]],
};
// 자주 쓰는 진행 (DIATONIC 안의 번호)
const PROG_PRESETS = {
  minor: [["i – VI – III – VII", [0, 5, 2, 6]], ["i – iv – VII – III", [0, 3, 6, 2]], ["i – VII – VI – VII", [0, 6, 5, 6]],
          ["i – iv – v – i", [0, 3, 4, 0]], ["VI – VII – i – i", [5, 6, 0, 0]]],
  major: [["I – V – vi – IV", [0, 4, 5, 3]], ["vi – IV – I – V", [5, 3, 0, 4]], ["I – vi – IV – V", [0, 5, 3, 4]],
          ["ii – V – I – I", [1, 4, 0, 0]], ["IV – V – iii – vi", [3, 4, 2, 5]]],
};
const CHORD_TYPE_LABELS = { min: "m (마이너)", maj: "메이저", m7: "m7", maj7: "maj7", "7": "7", m9: "m9", maj9: "maj9",
                            dim: "dim", m7b5: "m7b5", sus2: "sus2", sus4: "sus4" };
const LANES = [
  { id: "kick", name: "킥", pitch: KICK, v: 112, color: "--kick" },
  { id: "snare", name: "스네어", pitch: SNARE, v: 105, color: "--snare" },
  { id: "clap", name: "클랩", pitch: CLAP, v: 105, color: "--snare" },
  { id: "rim", name: "림샷", pitch: RIM, v: 85, color: "--snare" },
  { id: "hat", name: "하이햇", pitch: HAT, v: 80, color: "--hat" },
  { id: "ohat", name: "오픈햇", pitch: OPEN_HAT, v: 76, color: "--hat" },
  { id: "shaker", name: "셰이커", pitch: SHAKER, v: 76, color: "--hat" },
  { id: "crash", name: "크래시", pitch: CRASH, v: 96, color: "--hat" },
  { id: "tomH", name: "하이 톰", pitch: 50, v: 96, color: "--snare" },
  { id: "tomL", name: "로우 톰", pitch: 45, v: 96, color: "--snare" },
];
// 드럼 패턴 (x = 강하게, o = 약하게). full이면 그 마디의 드럼을 먼저 비운다
const DRUM_PRESETS = {
  basic: { name: "기본 8비트", full: true, kick: "x.......x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." },
  boombap: { name: "붐뱁", full: true, kick: "x.....x...x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", ohat: "..............x." },
  lofi: { name: "로파이", full: true, kick: "x.........x.x...", snare: "....x.......x..o", hat: "x.xox.x.x.xox.x.", rim: "......o.......o." },
  trap: { name: "트랩", full: true, kick: "x......x..x.....", snare: "........x.......", hat: "xxxxxxxxxxxxxxxx", rim: "......x......x.." },
  house: { name: "하우스", full: true, kick: "x...x...x...x...", clap: "....x.......x...", ohat: "..x...x...x...x.", hat: "oooooooooooooooo" },
  hat8: { name: "하이햇 8분만", hat: "x.x.x.x.x.x.x.x." },
  hat16: { name: "하이햇 16분만", hat: "xoxoxoxoxoxoxoxo" },
  four: { name: "킥 4박만", kick: "x...x...x...x..." },
  back: { name: "스네어 2·4박만", snare: "....x.......x..." },
};
const CHORD_STYLES = { hold: "한 마디 길게", half: "2박씩 두 번", quarter: "4분음표로", strum: "스트럼", stab: "엇박 스탭" };
const NOTE_LENS = [[1, "16분음표"], [2, "8분음표"], [3, "점8분음표"], [4, "4분음표"], [8, "2분음표"], [16, "한 마디"]];
const ROLLS = { bass: { lo: 28, hi: 52, len: 4, vel: 100 }, melody: { lo: 57, hi: 86, len: 2, vel: 84 } };
const RH = 18;              // 피아노롤 한 줄 높이(px), CSS의 --rh와 같아야 한다
const LIVE_SCALE = 0.65;    // 실시간 재생 음량 (저장할 때는 따로 최고 음량을 맞춘다)
const STORE_KEY = "beatmaker.song.v1";

const mod12 = n => ((n % 12) + 12) % 12;
const noteName = p => NOTE_NAMES[mod12(p)] + (Math.floor(p / 12) - 1);
const clampN = (v, lo, hi, d) => Number.isFinite(+v) && v !== null && v !== "" ? Math.max(lo, Math.min(hi, Math.round(+v))) : d;

function blankSong(bars = 4) {
  return {
    v: 1, bpm: 90, bars, key: 9, scale: "minor", swing: 0, chordStyle: "hold",
    snd: { kit: "acoustic", bass: "sub", chords: "ep", melody: "lead", reverb: 20 },
    drums: Object.fromEntries(LANES.map(l => [l.id, new Array(bars * 16).fill(0)])),
    prog: new Array(bars).fill(null),
    notes: { bass: [], melody: [] },
  };
}

// 저장된 곡·불러온 파일을 검사해서 올바른 곡으로 만든다 (모르는 값은 기본값으로)
function normSong(o) {
  if (!o || typeof o !== "object") return blankSong();
  const s = blankSong(clampN(o.bars, 1, 64, 4)), n = s.bars * 16, so = o.snd || {};
  s.bpm = clampN(o.bpm, 40, 220, 90);
  s.key = clampN(o.key, 0, 11, 9);
  s.scale = SCALES[o.scale] ? o.scale : "minor";
  s.swing = Math.max(0, Math.min(0.6, Number(o.swing) || 0));
  s.chordStyle = CHORD_STYLES[o.chordStyle] ? o.chordStyle : "hold";
  s.snd = {
    kit: KIT_LABELS[so.kit] ? so.kit : "acoustic", bass: BASS_LABELS[so.bass] ? so.bass : "sub",
    chords: CHORD_LABELS[so.chords] ? so.chords : "ep", melody: MELODY_LABELS[so.melody] ? so.melody : "lead",
    reverb: clampN(so.reverb, 0, 100, 20),
  };
  for (const l of LANES) {
    const a = o.drums && Array.isArray(o.drums[l.id]) ? o.drums[l.id] : [];
    s.drums[l.id] = Array.from({ length: n }, (_, i) => clampN(a[i], 0, 2, 0));
  }
  s.prog = Array.from({ length: s.bars }, (_, i) => {
    const c = Array.isArray(o.prog) ? o.prog[i] : null;
    return c && CHORD_TYPES[c.type] ? { root: clampN(c.root, 0, 11, 0), type: c.type } : null;
  });
  for (const part of ["bass", "melody"]) {
    const arr = o.notes && Array.isArray(o.notes[part]) ? o.notes[part] : [];
    s.notes[part] = arr.slice(0, 5000)
      .map(x => ({ s: clampN(x && x.s, 0, n - 1, -1), l: clampN(x && x.l, 1, 64, 1), p: clampN(x && x.p, 12, 108, -1) }))
      .filter(x => x.s >= 0 && x.p >= 0);
  }
  return s;
}

function resizeSong(s, bars) {
  const n = bars * 16;
  for (const l of LANES) {
    const a = s.drums[l.id].slice(0, n);
    while (a.length < n) a.push(0);
    s.drums[l.id] = a;
  }
  s.prog = Array.from({ length: bars }, (_, i) => s.prog[i] || null);
  for (const p of ["bass", "melody"]) s.notes[p] = s.notes[p].filter(x => x.s < n);
  s.bars = bars;
}

/* 곡 → 비트(박 단위 음표 목록). 실시간 재생, WAV, MIDI가 모두 이 결과를 쓴다 */
function songToBeat(s) {
  const notes = [], at = st => stepTime(st, s.swing), end = s.bars * 16;
  for (const l of LANES)
    s.drums[l.id].forEach((v, i) => { if (v) notes.push(note("drums", at(i), 0.2, l.pitch, v === 2 ? l.v : Math.round(l.v * 0.45))); });
  const strum = 0.03 * s.bpm / 60;
  s.prog.forEach((c, bar) => {
    if (!c) return;
    const ps = chordNotes(0, c.root, c.type), b0 = bar * 16;
    const hit = (st, len, v, up = 0, spread = 0) =>
      ps.forEach((p, i) => notes.push(note("chords", at(b0 + st) + i * spread, len * 0.25 * 0.97, p + up, v)));
    switch (s.chordStyle) {
      case "half": hit(0, 8, 64); hit(8, 8, 58); break;
      case "quarter": [0, 4, 8, 12].forEach((st, k) => hit(st, 3, k % 2 ? 54 : 64)); break;
      case "strum": hit(0, 16, 62, 0, strum); break;
      case "stab": [2, 5, 10, 13].forEach(st => hit(st, 1, 78, 12)); break;
      default: hit(0, 16, 64);
    }
  });
  for (const part of ["bass", "melody"]) {
    const ns = s.notes[part].filter(n => n.s < end).sort((a, b) => a.s - b.s || a.p - b.p);
    for (const n of ns) notes.push(note(part, at(n.s), Math.min(n.l, end - n.s) * 0.25 * 0.95, n.p, ROLLS[part].vel));
  }
  notes.sort((a, b) => a.start - b.start);
  return { genre: "custom", custom: true, bpm: s.bpm, key: s.key, bars: s.bars, seed: 1, progression: [], notes };
}

/* 자동 생성한 비트 → 곡 (가져와서 고치기) */
function beatToSong(bt, sd) {
  const s = blankSong(Math.min(64, bt.bars)), cfg = GENRES[bt.genre], n = s.bars * 16;
  s.bpm = bt.bpm; s.key = bt.key; s.scale = "minor"; s.swing = cfg.swing;
  s.chordStyle = { strum: "strum", hold: "hold", pad: "hold", stab: "stab" }[cfg.chordStyle] || "hold";
  s.snd = { kit: sd.kit, bass: sd.bass, chords: sd.chords, melody: sd.melody, reverb: sd.reverb };
  const laneOf = { [KICK]: "kick", [SNARE]: "snare", [CLAP]: "clap", [RIM]: "rim", [HAT]: "hat", [OPEN_HAT]: "ohat",
                   [CRASH]: "crash", [SHAKER]: "shaker", 50: "tomH", 48: "tomH", 45: "tomL", 43: "tomL" };
  for (const x of bt.notes) {
    const i = Math.round(x.start * 4);
    if (i < 0 || i >= n) continue;
    if (x.track === "drums") {
      const id = laneOf[x.pitch], lane = LANES.find(l => l.id === id);
      if (lane) s.drums[id][i] = Math.max(s.drums[id][i], x.vel >= lane.v * 0.7 ? 2 : 1);
    } else if (x.track === "bass" || x.track === "melody") {
      s.notes[x.track].push({ s: i, l: Math.max(1, Math.round(x.dur * 4)), p: x.pitch });
    }
  }
  s.prog = s.prog.map((_, b) => { const [off, t] = bt.progression[b % bt.progression.length]; return { root: mod12(bt.key + off), type: t }; });
  return s;
}

/* ============================================================ 실시간 재생 */
const live = { ctx: null, part: {}, revGain: null, playing: false, timer: 0, raf: 0, step: 0, t: 0, marks: [],
               byStep: [], srcs: new Set(), voices: new Map(), drumBufs: {}, hBar: -1, hCol: -1 };

function ensureAudio() {
  if (live.ctx) { if (live.ctx.state === "suspended") live.ctx.resume(); return live.ctx; }
  audioCtx = audioCtx || new AudioContext({ sampleRate: SR });
  const ctx = live.ctx = audioCtx;
  const shaper = ctx.createWaveShaper(), curve = new Float32Array(1024);   // 저장할 때와 같은 부드러운 리미터
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 2.2) * 0.976;
  shaper.curve = curve;
  const pre = ctx.createGain();
  pre.gain.value = 0.5 * LIVE_SCALE;
  pre.connect(shaper); shaper.connect(ctx.destination);
  // 리버브: 오프라인 리버브에 '딱' 소리 하나를 넣어 얻은 울림을 컨볼버로 쓴다
  const imp = new Float32Array(SR * 3); imp[0] = 1;
  const ir = reverb(imp), irb = ctx.createBuffer(1, ir.length, SR);
  irb.copyToChannel(ir, 0);
  const conv = ctx.createConvolver();
  conv.normalize = false; conv.buffer = irb;
  live.revGain = ctx.createGain();
  conv.connect(live.revGain); live.revGain.connect(pre);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass"; hp.frequency.value = 300; hp.connect(conv);
  for (const p of PARTS) {
    const g = ctx.createGain(), send = ctx.createGain();
    send.gain.value = REVERB_SEND[p];
    g.connect(pre); g.connect(send); send.connect(p === "drums" ? hp : conv);
    live.part[p] = g;
  }
  applyLive();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function applyLive() {
  if (!live.ctx) return;
  const now = live.ctx.currentTime;
  for (const p of PARTS) live.part[p].gain.setTargetAtTime(cMuted[p] ? 0 : cGains[p], now, 0.015);
  live.revGain.gain.setTargetAtTime(song.snd.reverb / 100 * 1.4, now, 0.02);
}

function toBuffer(arr) { const b = live.ctx.createBuffer(1, arr.length, SR); b.copyToChannel(arr, 0); return b; }
function drumBuf(kit, p) {
  const k = kit + "|" + p;
  if (!live.drumBufs[k]) {
    const set = KIT_CACHE[kit] || (KIT_CACHE[kit] = drumKit(kit, 1));
    live.drumBufs[k] = toBuffer(set[p]);
  }
  return live.drumBufs[k];
}
function voiceBuf(kind, pitch, secs, fromF) {
  const d = Math.max(0.05, Math.round(secs * 100) / 100), k = `${kind}|${pitch}|${d}|${fromF ? fromF.toFixed(1) : 0}`;
  let b = live.voices.get(k);
  if (!b) {
    if (live.voices.size > 800) live.voices.clear();
    b = toBuffer(voice(kind, pitch, d, 127, fromF || 0));
    live.voices.set(k, b);
  }
  return b;
}

// 편집할 때마다 다시 만든다: 칸 번호별로 그 칸에서 시작하는 소리 목록
function rebuildLive() {
  const bt = songToBeat(song), list = [];
  for (const n of bt.notes)
    if (n.track !== "bass") list.push({ part: n.track, start: n.start, pitch: n.pitch, dur: n.dur, vel: n.vel });
  const bass = bt.notes.filter(n => n.track === "bass");
  bass.forEach((n, i) => {   // 베이스는 한 번에 한 음: 다음 음이 나오면 앞 음을 끊는다
    const prev = bass[i - 1], next = bass[i + 1];
    const legato = song.snd.bass === "808glide" && prev && prev.pitch !== n.pitch && n.start - (prev.start + prev.dur) < 0.3;
    list.push({ part: "bass", start: n.start, pitch: n.pitch, dur: n.dur, vel: n.vel,
                fromF: legato ? midiToFreq(prev.pitch) : 0, cut: next ? next.start - n.start : 0 });
  });
  const by = Array.from({ length: song.bars * 16 }, () => []);
  for (const e of list) by[Math.min(by.length - 1, Math.floor(e.start * 4 + 1e-6))].push(e);
  live.byStep = by;
}

function fire(e, when) {
  const ctx = live.ctx, s = song.snd, spb = 60 / song.bpm;
  let buf, gain;
  if (e.part === "drums") { buf = drumBuf(s.kit, e.pitch); gain = DRUM_GAIN[e.pitch] * e.vel / 127; }
  else { const kind = s[e.part]; buf = voiceBuf(kind, e.pitch, e.dur * spb, e.fromF); gain = VOICE_GAIN[e.part][kind] * e.vel / 127; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = gain;
  src.connect(g); g.connect(live.part[e.part]);
  src.start(when);
  if (e.cut > 0) {
    const end = when + e.cut * spb;
    g.gain.setValueAtTime(gain, Math.max(when, end - 0.008));
    g.gain.linearRampToValueAtTime(0, end);
    src.stop(end + 0.01);
  }
  live.srcs.add(src);
  src.onended = () => live.srcs.delete(src);
}
function preview(e) {
  try { ensureAudio(); fire({ vel: 100, ...e, cut: 0 }, live.ctx.currentTime + 0.01); } catch (err) { /* 소리를 못 내는 환경 */ }
}

function loopRange() { return cLoop === "bar" ? [view * 16, view * 16 + 16] : [0, song.bars * 16]; }
function schedule() {
  const ctx = live.ctx, spb = 60 / song.bpm;
  while (live.t < ctx.currentTime + 0.12) {
    const [a, z] = loopRange();
    if (live.step < a || live.step >= z) live.step = a;
    const st = live.step;
    for (const e of live.byStep[st] || []) fire(e, live.t + Math.max(0, e.start - st * 0.25) * spb);
    live.marks.push([live.t, st]);
    if (live.marks.length > 48) live.marks.shift();
    live.step++;
    live.t += spb / 4;
  }
}
function warmVoices() {   // 재생 전에 필요한 악기 소리를 미리 만들어 둔다
  for (const list of live.byStep) for (const e of list) {
    if (e.part === "drums") drumBuf(song.snd.kit, e.pitch);
    else voiceBuf(song.snd[e.part], e.pitch, e.dur * 60 / song.bpm, e.fromF);
  }
}
function cPlay() {
  if (live.playing) return cStop();
  stop();   // 자동 생성 탭의 재생은 멈춘다
  ensureAudio();
  rebuildLive();
  warmVoices();
  live.playing = true;
  live.step = loopRange()[0];
  live.t = live.ctx.currentTime + 0.08;
  live.marks = [];
  schedule();
  live.timer = setInterval(schedule, 25);
  $("cPlay").textContent = "■ 정지";
  cTick();
}
function cStop() {
  if (!live.playing) return;
  live.playing = false;
  clearInterval(live.timer);
  cancelAnimationFrame(live.raf);
  for (const s of live.srcs) { try { s.stop(); } catch (e) { /* 이미 끝남 */ } }
  live.srcs.clear();
  $("cPlay").textContent = "▶ 재생";
  showHead(-1, -1, 0);
}
function cTick() {
  if (!live.playing) return;
  const now = live.ctx.currentTime;
  let m = null;
  for (const x of live.marks) { if (x[0] <= now) m = x; else break; }
  if (m) {
    const bar = Math.floor(m[1] / 16), frac = Math.min(1, (now - m[0]) / (15 / song.bpm));
    if ($("cFollow").checked && cLoop === "all" && bar !== view && !paint && !drag) setView(bar);
    showHead(bar, m[1] % 16, frac);
  }
  live.raf = requestAnimationFrame(cTick);
}
function showHead(bar, col, frac) {
  if (bar !== live.hBar) {
    document.querySelectorAll("#cBarStrip .bar").forEach((b, i) => b.classList.toggle("playing", i === bar));
    live.hBar = bar;
  }
  const c = bar === view ? col : -1;
  if (c !== live.hCol) {
    document.querySelectorAll("#cDrums .c.now").forEach(e => e.classList.remove("now"));
    if (c >= 0) document.querySelectorAll(`#cDrums .c[data-k="${c}"]`).forEach(e => e.classList.add("now"));
    live.hCol = c;
  }
  for (const p of ["bass", "melody"]) {
    const ph = $("grid-" + p).querySelector(".ph");
    if (!ph) continue;
    ph.hidden = c < 0;
    if (c >= 0) ph.style.left = ((c + frac) / 16 * 100) + "%";
  }
}

/* ============================================================ 상태, 되돌리기, 자동 저장 */
let song = blankSong(), view = 0, clip = null, brush = 2, cLoop = "all", scaleOnly = true;
let hist = [], redoStack = [], saveTimer = 0, paint = null, drag = null;
const cGains = { drums: 1, bass: 1, chords: 1, melody: 1 }, cMuted = { drums: false, bass: false, chords: false, melody: false };
const say = msg => { $("cStatus").textContent = msg; };

function commit() {
  hist.push(JSON.stringify(song));
  if (hist.length > 200) hist.shift();
  redoStack = [];
  updUndo();
}
function settle() {   // 아무것도 바뀌지 않은 조작은 되돌리기 목록에서 뺀다
  if (hist.length && hist[hist.length - 1] === JSON.stringify(song)) hist.pop();
  updUndo();
}
function undo() {
  if (!hist.length) return;
  redoStack.push(JSON.stringify(song));
  song = normSong(JSON.parse(hist.pop()));
  refresh(); say("되돌렸어요.");
}
function redo() {
  if (!redoStack.length) return;
  hist.push(JSON.stringify(song));
  song = normSong(JSON.parse(redoStack.pop()));
  refresh(); say("다시 했어요.");
}
function updUndo() { $("cUndo").disabled = !hist.length; $("cRedo").disabled = !redoStack.length; }

function touched() {
  rebuildLive();
  applyLive();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 300);
}
function persist() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(song)); } catch (e) { /* 저장 불가 환경 */ }
}

/* ============================================================ 화면 그리기 */
function refresh() {
  view = Math.max(0, Math.min(view, song.bars - 1));
  syncSettings(); renderBars(); renderDrums(); renderChords(); renderRoll("bass"); renderRoll("melody"); renderMixerLabels();
  updUndo(); touched();
}
function syncSettings() {
  $("cBpm").value = song.bpm; $("cBars").value = song.bars; $("cKey").value = song.key; $("cScale").value = song.scale;
  $("cSwing").value = Math.round(song.swing * 100); $("cSwingOut").textContent = Math.round(song.swing * 100) + "%";
  $("cKit").value = song.snd.kit; $("cBassInst").value = song.snd.bass; $("cChordInst").value = song.snd.chords; $("cMelInst").value = song.snd.melody;
  $("cReverb").value = song.snd.reverb; $("cReverbOut").textContent = song.snd.reverb + "%";
  $("cChordStyle").value = song.chordStyle;
}
function barHas(i) {
  const a = i * 16, z = a + 16;
  return LANES.some(l => song.drums[l.id].slice(a, z).some(Boolean)) || !!song.prog[i]
    || ["bass", "melody"].some(p => song.notes[p].some(n => n.s >= a && n.s < z));
}
function renderBars() {
  $("cBarStrip").innerHTML = song.prog.map((c, i) =>
    `<button class="bar${barHas(i) ? " has" : ""}" data-i="${i}" aria-current="${i === view}"><b>${i + 1}마디</b><span>${c ? chordLabel(0, c.root, c.type) : "–"}</span></button>`).join("");
  $("cBarNo").textContent = `${view + 1} / ${song.bars}`;
  live.hBar = -2;
}
function setView(i) {
  view = Math.max(0, Math.min(song.bars - 1, i));
  document.querySelectorAll("#cBarStrip .bar").forEach((b, k) => b.setAttribute("aria-current", k === view));
  const cur = document.querySelector(`#cBarStrip .bar[data-i="${view}"]`);
  if (cur) cur.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("cBarNo").textContent = `${view + 1} / ${song.bars}`;
  renderDrums(); renderChords(); renderRoll("bass"); renderRoll("melody");
}
function markBar() {   // 마디 칩의 '내용 있음' 점만 갱신
  const b = document.querySelector(`#cBarStrip .bar[data-i="${view}"]`);
  if (b) b.classList.toggle("has", barHas(view));
}

function renderDrums() {
  const a = view * 16;
  let h = `<div class="steps"><span></span>${Array.from({ length: 16 }, (_, k) => `<span>${k % 4 === 0 ? k / 4 + 1 : "·"}</span>`).join("")}</div><div class="dg" id="cDg">`;
  for (const l of LANES) {
    h += `<button class="ln" data-l="${l.id}" title="${l.name} 소리 듣기">${l.name}</button>`;
    for (let k = 0; k < 16; k++) {
      const v = song.drums[l.id][a + k];
      h += `<button class="c${Math.floor(k / 4) % 2 ? " b" : ""}${v === 2 ? " on" : v === 1 ? " soft" : ""}" data-l="${l.id}" data-k="${k}"
        style="--lc:var(${l.color})" aria-label="${l.name} ${k + 1}번째 칸" aria-pressed="${v > 0}"></button>`;
    }
  }
  $("cDrums").innerHTML = h + "</div>";
  live.hCol = -2;
}
function setCell(lane, k, v) {
  song.drums[lane][view * 16 + k] = v;
  const el = document.querySelector(`#cDg .c[data-l="${lane}"][data-k="${k}"]`);
  if (el) { el.classList.toggle("on", v === 2); el.classList.toggle("soft", v === 1); el.setAttribute("aria-pressed", v > 0); }
}

function renderChords() {
  const fam = SCALES[song.scale].fam, sev = $("cSev").checked, cur = song.prog[view];
  $("cChordBtns").innerHTML = DIATONIC[fam].map(([off, t3, t7, rn]) => {
    const root = mod12(song.key + off), t = sev ? t7 : t3, on = !!cur && cur.root === root && cur.type === t;
    return `<button data-r="${root}" data-t="${t}" aria-pressed="${on}">${chordLabel(0, root, t)}<small>${rn}</small></button>`;
  }).join("") + `<button data-none="1" aria-pressed="${!cur}">없음<small>쉼</small></button>`;
  $("cChordNow").textContent = `${view + 1}마디 · ${cur ? chordLabel(0, cur.root, cur.type) : "코드 없음"}`;
  $("cPreset").innerHTML = `<option value="">고르세요…</option>` +
    PROG_PRESETS[fam].map(([name], i) => `<option value="${i}">${name}</option>`).join("");
  if (cur) { $("cRoot").value = cur.root; $("cType").value = cur.type; }
}
function previewChord(c) {
  if (c) for (const p of chordNotes(0, c.root, c.type)) preview({ part: "chords", pitch: p, dur: 1.6, vel: 64 });
}
function setChord(c) {
  commit();
  song.prog[view] = c;
  previewChord(c);
  touched();
  renderBars();
  if (c && $("cAdvance").checked && view < song.bars - 1) setView(view + 1);
  else { renderChords(); renderRoll("melody"); renderRoll("bass"); }
}

const inScale = p => SCALES[song.scale].iv.includes(mod12(p - song.key));
const rowsOf = {};
function renderRoll(part) {
  const r = ROLLS[part], ns = song.notes[part], a = view * 16;
  let lo = r.lo, hi = r.hi;
  for (const n of ns) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); }
  const used = new Set(ns.map(n => n.p)), rows = [];
  for (let p = hi; p >= lo; p--) if (!scaleOnly || inScale(p) || used.has(p)) rows.push(p);
  rowsOf[part] = rows;
  const c = song.prog[view], ct = new Set(c ? chordNotes(0, c.root, c.type).map(mod12) : []);
  $("keys-" + part).innerHTML = rows.map(p =>
    `<div class="${mod12(p - song.key) === 0 ? "rt" : ""}${ct.has(mod12(p)) ? " ct" : ""}">${noteName(p)}</div>`).join("");
  let h = rows.map(p => `<div class="r${inScale(p) ? "" : " off"}${mod12(p - song.key) === 0 ? " rt" : ""}"></div>`).join("");
  ns.forEach((n, i) => {
    if (n.s + n.l <= a || n.s >= a + 16) return;
    const row = rows.indexOf(n.p);
    if (row < 0) return;
    const s0 = Math.max(n.s, a), e0 = Math.min(n.s + n.l, a + 16);
    h += `<div class="note${n.s < a ? " cont" : ""}" data-i="${i}" style="top:${row * RH + 1}px;left:${(s0 - a) / 16 * 100}%;width:calc(${(e0 - s0) / 16 * 100}% - 2px)">${noteName(n.p)}</div>`;
  });
  $("grid-" + part).innerHTML = h + `<div class="ph" hidden></div>`;
  live.hCol = -2;
}
function rollPos(part, e) {
  const rc = $("grid-" + part).getBoundingClientRect(), rows = rowsOf[part];
  const col = Math.floor((e.clientX - rc.left) / rc.width * 16), row = Math.floor((e.clientY - rc.top) / RH);
  return { step: view * 16 + Math.max(0, Math.min(15, col)), pitch: rows[Math.max(0, Math.min(rows.length - 1, row))] };
}
function noteDur(n) { return Math.min(n.l, 8) * 0.25; }

function renderMixerLabels() {
  $("cinst-drums").textContent = KIT_LABELS[song.snd.kit];
  $("cinst-bass").textContent = BASS_LABELS[song.snd.bass];
  $("cinst-chords").textContent = CHORD_LABELS[song.snd.chords];
  $("cinst-melody").textContent = MELODY_LABELS[song.snd.melody];
}

/* ============================================================ 마디 도구 */
function grabBar(i) {
  const a = i * 16, z = a + 16, pick = p => song.notes[p].filter(n => n.s >= a && n.s < z).map(n => ({ ...n, s: n.s - a }));
  return { drums: Object.fromEntries(LANES.map(l => [l.id, song.drums[l.id].slice(a, z)])),
           chords: song.prog[i] ? { ...song.prog[i] } : null, bass: pick("bass"), melody: pick("melody") };
}
function putBar(i, d, target) {
  const a = i * 16, z = a + 16, has = p => target === "all" || target === p, end = song.bars * 16;
  if (has("drums")) for (const l of LANES) for (let k = 0; k < 16; k++) song.drums[l.id][a + k] = d ? d.drums[l.id][k] : 0;
  if (has("chords")) song.prog[i] = d && d.chords ? { ...d.chords } : null;
  for (const p of ["bass", "melody"]) if (has(p)) {
    song.notes[p] = song.notes[p].filter(n => n.s < a || n.s >= z);
    if (d) song.notes[p].push(...d[p].map(n => ({ ...n, s: n.s + a, l: Math.min(n.l, end - n.s - a) })));
  }
}
const targetName = () => $("cTarget").selectedOptions[0].textContent;

/* ============================================================ 이벤트 연결 */
function buildCompose() {
  NOTE_NAMES.forEach((n, i) => { $("cKey").add(new Option(n, i)); $("cRoot").add(new Option(n, i)); });
  for (const [k, s] of Object.entries(SCALES)) $("cScale").add(new Option(s.name, k));
  for (const [k, l] of Object.entries(CHORD_TYPE_LABELS)) $("cType").add(new Option(l, k));
  for (const [k, l] of Object.entries(CHORD_STYLES)) $("cChordStyle").add(new Option(l, k));
  $("cDrumPreset").add(new Option("이 마디에 패턴 넣기…", ""));
  for (const [k, p] of Object.entries(DRUM_PRESETS)) $("cDrumPreset").add(new Option(p.name, k));
  for (const part of ["bass", "melody"]) {
    for (const [v, l] of NOTE_LENS) $("len-" + part).add(new Option(l, v));
    $("len-" + part).value = ROLLS[part].len;
  }
  const fill = (id, labels) => { for (const [v, l] of Object.entries(labels)) $(id).add(new Option(l, v)); };
  fill("cKit", KIT_LABELS); fill("cBassInst", BASS_LABELS); fill("cChordInst", CHORD_LABELS); fill("cMelInst", MELODY_LABELS);

  // 탭
  $("tabC").onclick = () => setTab("c");
  $("tabG").onclick = () => setTab("g");

  // 재생
  $("cPlay").onclick = cPlay;
  $("cLoop").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    cLoop = b.dataset.v;
    $("cLoop").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  };
  $("cUndo").onclick = undo;
  $("cRedo").onclick = redo;

  // 곡 설정
  const num = (id, lo, hi, key) => { $(id).onchange = () => {
    const v = clampN($(id).value, lo, hi, song[key]);
    if (v === song[key]) { $(id).value = v; return; }
    commit();
    if (key === "bars") { resizeSong(song, v); refresh(); }
    else { song[key] = v; touched(); }
    $(id).value = v;
  }; };
  num("cBpm", 40, 220, "bpm");
  num("cBars", 1, 64, "bars");
  $("cKey").onchange = () => { commit(); song.key = +$("cKey").value; touched(); renderChords(); renderRoll("bass"); renderRoll("melody"); };
  $("cScale").onchange = () => { commit(); song.scale = $("cScale").value; touched(); renderChords(); renderRoll("bass"); renderRoll("melody"); };
  $("cSwing").oninput = () => { $("cSwingOut").textContent = $("cSwing").value + "%"; };
  $("cSwing").onchange = () => { commit(); song.swing = $("cSwing").value / 100; touched(); };
  const transpose = d => {
    commit();
    song.key = mod12(song.key + d);
    song.prog = song.prog.map(c => c && { ...c, root: mod12(c.root + d) });
    for (const p of ["bass", "melody"]) song.notes[p].forEach(n => { n.p = Math.max(12, Math.min(108, n.p + d)); });
    refresh();
    say(`키를 ${NOTE_NAMES[song.key]}(으)로 옮겼어요. 코드와 음도 같이 옮겨졌어요.`);
  };
  $("cTrDown").onclick = () => transpose(-1);
  $("cTrUp").onclick = () => transpose(1);
  $("cScaleOnly").onchange = () => { scaleOnly = $("cScaleOnly").checked; renderRoll("bass"); renderRoll("melody"); };
  const sndSel = (id, key) => { $(id).onchange = () => { commit(); song.snd[key] = $(id).value; touched(); renderMixerLabels(); }; };
  sndSel("cKit", "kit"); sndSel("cBassInst", "bass"); sndSel("cChordInst", "chords"); sndSel("cMelInst", "melody");
  $("cReverb").oninput = () => { $("cReverbOut").textContent = $("cReverb").value + "%"; };
  $("cReverb").onchange = () => { commit(); song.snd.reverb = +$("cReverb").value; touched(); };

  // 파일
  const title = () => `mybeat_${song.bpm}bpm`;
  $("cWav").onclick = () => {
    say("WAV를 만드는 중…");
    setTimeout(() => {
      const bt = songToBeat(song), st = render(bt, song.snd);
      saveFile(toWav(mixdown(st, Object.fromEntries(PARTS.map(p => [p, cMuted[p] ? 0 : cGains[p]])))), title() + ".wav", $("cStatus"));
    }, 20);
  };
  $("cMid").onclick = () => saveFile(toMidi(songToBeat(song), song.snd, title()), title() + ".mid", $("cStatus"));
  $("cSave").onclick = () => saveFile(new Blob([JSON.stringify(song)], { type: "application/json" }), title() + ".json", $("cStatus"));
  $("cOpen").onchange = async () => {
    const f = $("cOpen").files[0];
    $("cOpen").value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !data.drums || !data.notes) throw new Error("not a project");
      commit(); cStop();
      song = normSong(data); view = 0;
      refresh(); say(`불러왔어요: ${f.name}`);
    } catch (e) { say("이 파일은 Beatmaker 프로젝트 파일(.json)이 아니에요."); }
  };
  $("cNew").onclick = () => {
    commit(); cStop();
    const keep = song.snd;
    song = blankSong(song.bars); song.snd = { ...keep }; song.bpm = +$("cBpm").value || 90;
    view = 0; refresh();
    say("새 곡을 시작했어요. 이전 곡은 되돌리기로 살릴 수 있어요.");
  };

  // 마디 도구
  $("cBarStrip").onclick = e => { const b = e.target.closest(".bar"); if (b) setView(+b.dataset.i); };
  $("cCopy").onclick = () => { clip = grabBar(view); $("cPaste").disabled = false; say(`${view + 1}마디를 복사했어요.`); };
  $("cPaste").onclick = () => {
    if (!clip) return;
    commit(); putBar(view, clip, $("cTarget").value); refresh();
    say(`${view + 1}마디에 붙여 넣었어요 (${targetName()}).`);
  };
  $("cClear").onclick = () => { commit(); putBar(view, null, $("cTarget").value); refresh(); say(`${view + 1}마디를 비웠어요 (${targetName()}).`); };
  $("cFillAll").onclick = () => {
    const d = grabBar(view), t = $("cTarget").value;
    commit();
    for (let i = 0; i < song.bars; i++) if (i !== view) putBar(i, d, t);
    refresh(); say(`${view + 1}마디를 모든 마디에 복사했어요 (${targetName()}).`);
  };

  // 드럼
  $("cBrush").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    brush = +b.dataset.v;
    $("cBrush").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  };
  const laneOf = id => LANES.find(l => l.id === id);
  $("cDrums").addEventListener("pointerdown", e => {
    const ln = e.target.closest(".ln");
    if (ln) { preview({ part: "drums", pitch: laneOf(ln.dataset.l).pitch, vel: laneOf(ln.dataset.l).v }); return; }
    const c = e.target.closest(".c");
    if (!c || e.button > 0) return;
    e.preventDefault();
    commit();
    const lane = c.dataset.l, k = +c.dataset.k, cur = song.drums[lane][view * 16 + k];
    paint = { v: cur === brush ? 0 : brush };
    setCell(lane, k, paint.v);
    if (paint.v) preview({ part: "drums", pitch: laneOf(lane).pitch, vel: paint.v === 2 ? laneOf(lane).v : laneOf(lane).v * 0.45 });
  });
  $("cDrums").addEventListener("pointermove", e => {
    if (!paint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest && el.closest("#cDg .c");
    if (c && song.drums[c.dataset.l][view * 16 + +c.dataset.k] !== paint.v) setCell(c.dataset.l, +c.dataset.k, paint.v);
  });
  $("cDrums").addEventListener("click", e => {   // 키보드(스페이스/엔터)로 누를 때
    const c = e.target.closest(".c");
    if (!c || e.detail !== 0) return;
    commit();
    const cur = song.drums[c.dataset.l][view * 16 + +c.dataset.k];
    setCell(c.dataset.l, +c.dataset.k, cur ? 0 : brush);
    settle(); touched(); markBar();
  });
  $("cDrumPreset").onchange = () => {
    const p = DRUM_PRESETS[$("cDrumPreset").value];
    $("cDrumPreset").value = "";
    if (!p) return;
    commit();
    const a = view * 16;
    if (p.full) for (const l of LANES) for (let k = 0; k < 16; k++) song.drums[l.id][a + k] = 0;
    for (const l of LANES) if (p[l.id]) for (let k = 0; k < 16; k++)
      song.drums[l.id][a + k] = p[l.id][k] === "x" ? 2 : p[l.id][k] === "o" ? 1 : 0;
    renderDrums(); touched(); markBar();
    say(`${view + 1}마디에 '${p.name}' 패턴을 넣었어요. 칸을 눌러 마음대로 고치세요.`);
  };

  // 코드
  $("cChordBtns").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    setChord(b.dataset.none ? null : { root: +b.dataset.r, type: b.dataset.t });
  };
  $("cSev").onchange = renderChords;
  $("cSetChord").onclick = () => setChord({ root: +$("cRoot").value, type: $("cType").value });
  $("cPreset").onchange = () => {
    const fam = SCALES[song.scale].fam, pr = PROG_PRESETS[fam][+$("cPreset").value];
    if (!pr || $("cPreset").value === "") return;
    commit();
    const sev = $("cSev").checked;
    song.prog = song.prog.map((_, i) => {
      const [off, t3, t7] = DIATONIC[fam][pr[1][i % 4]];
      return { root: mod12(song.key + off), type: sev ? t7 : t3 };
    });
    refresh(); say(`'${pr[0]}' 진행을 모든 마디에 넣었어요.`);
  };
  $("cChordStyle").onchange = () => { commit(); song.chordStyle = $("cChordStyle").value; touched(); };

  // 베이스 자동 채우기
  $("cBassFill").onchange = () => {
    const mode = $("cBassFill").value;
    $("cBassFill").value = "";
    if (!mode) return;
    commit();
    const out = [];
    for (let b = 0; b < song.bars; b++) {
      const c = song.prog[b], a = b * 16;
      let p = 36 + (c ? c.root : song.key);
      if (p > 43) p -= 12;
      if (mode === "kick") {
        const ks = [];
        for (let k = 0; k < 16; k++) if (song.drums.kick[a + k]) ks.push(k);
        if (!ks.length) ks.push(0);
        ks.forEach((k, i) => out.push({ s: a + k, l: Math.max(1, Math.min(8, (i + 1 < ks.length ? ks[i + 1] : 16) - k)), p }));
      } else if (mode === "long") out.push({ s: a, l: 16, p });
      else if (mode === "off") [2, 6, 10, 14].forEach(k => out.push({ s: a + k, l: 2, p }));
      else for (let k = 0; k < 16; k += 2) out.push({ s: a + k, l: 2, p: k === 6 || k === 14 ? p + 12 : p });
    }
    song.notes.bass = out;
    renderRoll("bass"); renderBars(); touched();
    say("코드의 근음으로 베이스를 채웠어요. 음을 끌어서 고치거나, 마음에 안 들면 되돌리기를 누르세요.");
  };

  // 피아노롤
  for (const part of ["bass", "melody"]) {
    const g = $("grid-" + part);
    g.addEventListener("pointerdown", e => {
      if (e.button > 0) return;
      e.preventDefault();
      g.setPointerCapture(e.pointerId);
      const pos = rollPos(part, e), ns = song.notes[part], el = e.target.closest(".note");
      commit();
      if (el) {
        const n = ns[+el.dataset.i], rc = el.getBoundingClientRect();
        const edge = e.clientX > rc.right - 10 && n.s + n.l <= view * 16 + 16;
        drag = { part, n, mode: edge ? "len" : "move", moved: false, off: pos.step - n.s, pitch: n.p, x0: e.clientX, y0: e.clientY };
      } else {
        const n = { s: pos.step, l: Math.max(1, Math.min(+$("len-" + part).value, song.bars * 16 - pos.step)), p: pos.pitch };
        ns.push(n);
        drag = { part, n, mode: "new", moved: false, x0: e.clientX, y0: e.clientY };
        preview({ part, pitch: n.p, dur: noteDur(n), vel: ROLLS[part].vel });
        renderRoll(part);
      }
    });
    g.addEventListener("pointermove", e => {
      if (!drag || drag.part !== part) return;
      const pos = rollPos(part, e), n = drag.n, end = song.bars * 16;
      if (drag.mode === "new" || drag.mode === "len") {
        if (drag.mode === "new" && pos.step === n.s && !drag.moved) return;
        const l = Math.max(1, Math.min(end - n.s, pos.step - n.s + 1));
        if (l !== n.l) { n.l = l; drag.moved = true; renderRoll(part); }
      } else {
        if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4 && Math.abs(e.clientY - drag.y0) < 4) return;
        const a = view * 16, s = Math.max(a, Math.min(a + 15, pos.step - drag.off));
        drag.moved = true;
        if (s !== n.s || pos.pitch !== n.p) {
          const newPitch = pos.pitch !== n.p;
          n.s = s; n.p = pos.pitch; n.l = Math.min(n.l, end - s);
          if (newPitch) preview({ part, pitch: n.p, dur: noteDur(n), vel: ROLLS[part].vel });
          renderRoll(part);
        }
      }
    });
    const up = () => {
      if (!drag || drag.part !== part) return;
      if (drag.mode === "move" && !drag.moved) song.notes[part].splice(song.notes[part].indexOf(drag.n), 1);   // 한 번 누르면 지우기
      drag = null;
      settle(); touched(); renderRoll(part); markBar();
    };
    g.addEventListener("pointerup", up);
    g.addEventListener("pointercancel", up);
    g.addEventListener("contextmenu", e => {
      e.preventDefault();
      const el = e.target.closest(".note");
      if (!el) return;
      commit();
      song.notes[part].splice(+el.dataset.i, 1);
      touched(); renderRoll(part); markBar();
    });
  }
  window.addEventListener("pointerup", () => { if (paint) { paint = null; settle(); touched(); markBar(); } });

  // 믹서
  for (const p of PARTS) {
    const el = document.createElement("div");
    el.className = "ch";
    el.innerHTML = `<div class="ch-top"><b><i style="background:var(${PART_INFO[p].color})"></i>${PART_INFO[p].name}</b>
      <button class="mute" aria-pressed="false" title="음소거">M</button></div>
      <div class="ch-inst" id="cinst-${p}"></div>
      <input type="range" min="0" max="150" value="100" aria-label="${PART_INFO[p].name} 음량">`;
    el.querySelector("input").oninput = e => { cGains[p] = e.target.value / 100; applyLive(); };
    const m = el.querySelector(".mute");
    m.onclick = () => { cMuted[p] = !cMuted[p]; m.setAttribute("aria-pressed", cMuted[p]); applyLive(); };
    $("cMixer").appendChild(el);
  }

  // 자동 생성 → 직접 만들기
  $("toCompose").onclick = () => {
    if (!beat) return;
    commit();
    song = beatToSong(beat, snd); view = 0;
    setTab("c"); refresh();
    say(`자동 생성한 ${GENRES[beat.genre].label} 비트를 가져왔어요. 마음대로 고치세요. 이전 곡은 되돌리기로 살릴 수 있어요.`);
  };

  // 단축키: 스페이스 = 재생/정지, Ctrl+Z = 되돌리기, Ctrl+Shift+Z 또는 Ctrl+Y = 다시 하기, ←/→ = 마디 이동
  document.addEventListener("keydown", e => {
    if ($("paneC").hidden) return;
    const t = e.target, tag = t.tagName;
    const typing = tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !["checkbox", "range", "button", "file"].includes(t.type));
    if (typing) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && k === "y") { e.preventDefault(); redo(); }
    else if (e.code === "Space" && tag !== "BUTTON") { e.preventDefault(); cPlay(); }
    else if (!mod && tag !== "INPUT" && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !t.closest(".dg")) {
      e.preventDefault(); setView(view + (e.key === "ArrowLeft" ? -1 : 1));
    }
  });
}

function setTab(t) {
  const c = t === "c";
  $("tabC").setAttribute("aria-selected", c);
  $("tabG").setAttribute("aria-selected", !c);
  $("paneC").hidden = !c;
  $("paneG").hidden = c;
  stop(); cStop();
  try { localStorage.setItem("beatmaker.tab", t); } catch (e) { /* 저장 불가 환경 */ }
  if (!c) drawRoll(-1);
}

buildCompose();
window.addEventListener("pagehide", persist);
try { const saved = localStorage.getItem(STORE_KEY); if (saved) song = normSong(JSON.parse(saved)); } catch (e) { song = blankSong(); }
refresh();
try { if (localStorage.getItem("beatmaker.tab") === "g") setTab("g"); } catch (e) { /* 저장 불가 환경 */ }
if (!barHas(0) && song.bars) say("드럼 칸을 눌러 킥부터 찍어 보세요. 막막하면 '이 마디에 패턴 넣기'로 시작해도 돼요.");
