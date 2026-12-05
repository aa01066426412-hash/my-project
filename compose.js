/* ============================================================ 직접 만들기 (여러 트랙)
   index.html의 음악 이론·신디사이저·저장 코드를 그대로 쓰고, 여기서는 편집 화면과 재생·내보내기를 담당한다.

   곡 데이터(song)
   - prog[마디]: 그 마디의 코드 {root: 0~11, type} 또는 null. 코드 트랙들이 이 코드를 연주한다.
   - tracks: 트랙 목록. 종류는 세 가지
     · drums  : steps[레인] = 16분음표 칸마다 0(없음) / 1(약하게) / 2(강하게), kit = 드럼 킷
     · chords : 코드 진행을 연주. inst = 악기, style = 연주 방식, oct = 옥타브 이동, on[마디] = 그 마디에서 연주할지
     · notes  : 피아노롤. inst = 악기, notes = {s: 시작 칸, l: 길이(칸), p: MIDI 음높이}
     모든 트랙에 vol(음량), mute(음소거)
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

// 악기 목록. 앞 글자가 악기 계열: b = 베이스, c = 코드, m = 멜로디
const FAM = {
  b: { name: "베이스 악기", lo: 28, hi: 52, len: 4, vel: 100, send: 0, color: "--bass", mono: true },
  c: { name: "건반·패드 악기", lo: 48, hi: 79, len: 4, vel: 80, send: 0.9, color: "--chords" },
  m: { name: "멜로디 악기", lo: 57, hi: 86, len: 2, vel: 84, send: 1.0, color: "--melody" },
};
const INST = {};
for (const [f, part, labels] of [["b", "bass", BASS_LABELS], ["c", "chords", CHORD_LABELS], ["m", "melody", MELODY_LABELS]])
  for (const [k, label] of Object.entries(labels))
    INST[`${f}.${k}`] = { fam: f, kind: k, label, gain: VOICE_GAIN[part][k], gm: GM_PROGRAM[part][k] };
const ADD_PRESETS = {
  drums: { type: "drums", name: "드럼" },
  chords: { type: "chords", name: "코드", inst: "c.ep" },
  bass: { type: "notes", name: "베이스", inst: "b.sub" },
  melody: { type: "notes", name: "멜로디", inst: "m.lead" },
};
const MAX_TRACKS = 16;
const RH = 18;              // 피아노롤 한 줄 높이(px), CSS의 --rh와 같아야 한다
const LIVE_SCALE = 0.65;    // 실시간 재생 음량 (저장할 때는 따로 최고 음량을 맞춘다)
const STORE_KEY = "beatmaker.song.v1";

const mod12 = n => ((n % 12) + 12) % 12;
const noteName = p => NOTE_NAMES[mod12(p)] + (Math.floor(p / 12) - 1);
const clampN = (v, lo, hi, d) => v !== null && v !== "" && v !== undefined && Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ============================================================ 곡 데이터 */
let tid = 0;
const newId = () => "t" + (++tid);
function mkTrack(type, bars, opt = {}) {
  const base = { id: newId(), vol: 1, mute: false };
  if (type === "drums")
    return { ...base, type, name: opt.name || "드럼", kit: opt.kit || "acoustic",
             steps: Object.fromEntries(LANES.map(l => [l.id, new Array(bars * 16).fill(0)])) };
  if (type === "chords")
    return { ...base, type, name: opt.name || "코드", inst: opt.inst || "c.ep", style: opt.style || "hold", oct: 0, on: new Array(bars).fill(true) };
  return { ...base, type: "notes", name: opt.name || "멜로디", inst: opt.inst || "m.lead", notes: opt.notes || [] };
}
function blankSong(bars = 4) {
  tid = 0;
  return {
    v: 2, bpm: 90, bars, key: 9, scale: "minor", swing: 0, reverb: 20, prog: new Array(bars).fill(null),
    tracks: [mkTrack("drums", bars), mkTrack("chords", bars), mkTrack("notes", bars, ADD_PRESETS.bass), mkTrack("notes", bars, ADD_PRESETS.melody)],
  };
}

// 예전 형식(파트 4개 고정)의 곡을 트랙 목록으로 바꾼다
function tracksFromV1(o) {
  const snd = o.snd || {}, notes = o.notes || {};
  return [
    { type: "drums", name: "드럼", kit: snd.kit, steps: o.drums },
    { type: "chords", name: "코드", inst: "c." + snd.chords, style: o.chordStyle },
    { type: "notes", name: "베이스", inst: "b." + snd.bass, notes: notes.bass },
    { type: "notes", name: "멜로디", inst: "m." + snd.melody, notes: notes.melody },
  ];
}
function normTrack(t, bars) {
  if (!t || typeof t !== "object") return null;
  const n = bars * 16, name = typeof t.name === "string" ? t.name.slice(0, 24) : "";
  const base = { id: typeof t.id === "string" ? t.id : "", vol: Number.isFinite(+t.vol) && t.vol !== null ? Math.max(0, Math.min(1.5, +t.vol)) : 1, mute: t.mute === true };
  if (t.type === "drums") return { ...base, type: "drums", name: name || "드럼", kit: KIT_LABELS[t.kit] ? t.kit : "acoustic",
    steps: Object.fromEntries(LANES.map(l => {
      const a = t.steps && Array.isArray(t.steps[l.id]) ? t.steps[l.id] : [];
      return [l.id, Array.from({ length: n }, (_, i) => clampN(a[i], 0, 2, 0))];
    })) };
  if (t.type === "chords") return { ...base, type: "chords", name: name || "코드", inst: INST[t.inst] ? t.inst : "c.ep",
    style: CHORD_STYLES[t.style] ? t.style : "hold", oct: clampN(t.oct, -1, 1, 0),
    on: Array.from({ length: bars }, (_, i) => !(Array.isArray(t.on) && t.on[i] === false)) };
  if (t.type === "notes") return { ...base, type: "notes", name: name || "멜로디", inst: INST[t.inst] ? t.inst : "m.lead",
    notes: (Array.isArray(t.notes) ? t.notes : []).slice(0, 5000)
      .map(x => ({ s: clampN(x && x.s, 0, n - 1, -1), l: clampN(x && x.l, 1, 64, 1), p: clampN(x && x.p, 12, 108, -1) }))
      .filter(x => x.s >= 0 && x.p >= 0) };
  return null;
}
// 저장된 곡·불러온 파일을 검사해서 올바른 곡으로 만든다 (모르는 값은 기본값으로)
function normSong(o) {
  if (!o || typeof o !== "object") return blankSong();
  const bars = clampN(o.bars, 1, 64, 4);
  const s = {
    v: 2, bpm: clampN(o.bpm, 40, 220, 90), bars, key: clampN(o.key, 0, 11, 9), scale: SCALES[o.scale] ? o.scale : "minor",
    swing: Math.max(0, Math.min(0.6, Number(o.swing) || 0)),
    reverb: clampN(o.reverb !== undefined ? o.reverb : o.snd && o.snd.reverb, 0, 100, 20),
    prog: Array.from({ length: bars }, (_, i) => {
      const c = Array.isArray(o.prog) ? o.prog[i] : null;
      return c && CHORD_TYPES[c.type] ? { root: clampN(c.root, 0, 11, 0), type: c.type } : null;
    }),
    tracks: [],
  };
  const src = Array.isArray(o.tracks) ? o.tracks : tracksFromV1(o);
  s.tracks = src.slice(0, MAX_TRACKS).map(t => normTrack(t, bars)).filter(Boolean);
  // 트랙 번호: 올바르고 겹치지 않는 번호는 유지하고 나머지는 새로 준다
  const seen = new Set();
  tid = 0;
  for (const t of s.tracks) {
    if (/^t\d+$/.test(t.id) && !seen.has(t.id)) { seen.add(t.id); tid = Math.max(tid, +t.id.slice(1)); }
    else t.id = "";
  }
  for (const t of s.tracks) if (!t.id) t.id = newId();
  return s;
}
function resizeSong(s, bars) {
  const n = bars * 16;
  for (const t of s.tracks) {
    if (t.type === "drums") for (const l of LANES) {
      const a = t.steps[l.id].slice(0, n);
      while (a.length < n) a.push(0);
      t.steps[l.id] = a;
    } else if (t.type === "chords") t.on = Array.from({ length: bars }, (_, i) => i < t.on.length ? t.on[i] : true);
    else t.notes = t.notes.filter(x => x.s < n);
  }
  s.prog = Array.from({ length: bars }, (_, i) => s.prog[i] || null);
  s.bars = bars;
}
const trackById = id => song.tracks.find(t => t.id === id);
const famOf = t => t.type === "drums" ? null : INST[t.inst].fam;
const trackColor = t => t.type === "drums" ? "--kick" : t.type === "chords" ? "--chords" : FAM[famOf(t)].color;
const solo = new Set();   // '이 트랙만 듣기' (저장하지 않음)
const trackGain = t => t.mute || (solo.size && !solo.has(t.id)) ? 0 : t.vol;

/* 곡 → 소리 목록(박 단위). 실시간 재생, WAV, MIDI가 모두 이 결과를 쓴다
   {t: 트랙 id, drum, start, pitch, dur, vel, cut(단음 악기에서 다음 음이 나오면 끊을 위치), fromF(808 글라이드 시작 주파수)} */
function songEvents(s) {
  const ev = [], at = st => stepTime(st, s.swing), end = s.bars * 16, strum = 0.03 * s.bpm / 60;
  for (const t of s.tracks) {
    if (t.type === "drums") {
      for (const l of LANES) t.steps[l.id].forEach((v, i) => {
        if (v) ev.push({ t: t.id, drum: true, start: at(i), pitch: l.pitch, dur: 0.2, vel: v === 2 ? l.v : Math.round(l.v * 0.45) });
      });
    } else if (t.type === "chords") {
      s.prog.forEach((c, bar) => {
        if (!c || !t.on[bar]) return;
        const ps = chordNotes(0, c.root, c.type).map(p => p + 12 * t.oct), b0 = bar * 16;
        const hit = (st, len, v, up = 0, spread = 0) =>
          ps.forEach((p, i) => ev.push({ t: t.id, start: at(b0 + st) + i * spread, dur: len * 0.25 * 0.97, pitch: p + up, vel: v }));
        switch (t.style) {
          case "half": hit(0, 8, 64); hit(8, 8, 58); break;
          case "quarter": [0, 4, 8, 12].forEach((st, k) => hit(st, 3, k % 2 ? 54 : 64)); break;
          case "strum": hit(0, 16, 62, 0, strum); break;
          case "stab": [2, 5, 10, 13].forEach(st => hit(st, 1, 78, 12)); break;
          default: hit(0, 16, 64);
        }
      });
    } else {
      const f = FAM[famOf(t)];
      const list = t.notes.filter(n => n.s < end).sort((a, b) => a.s - b.s || a.p - b.p)
        .map(n => ({ t: t.id, start: at(n.s), dur: Math.min(n.l, end - n.s) * 0.25 * 0.95, pitch: n.p, vel: f.vel }));
      if (f.mono) list.forEach((e, i) => {   // 베이스는 한 번에 한 음: 다음 음이 나오면 앞 음을 끊는다
        const prev = list[i - 1], next = list[i + 1];
        if (next && next.start > e.start) e.cut = next.start - e.start;
        if (t.inst === "b.808glide" && prev && prev.pitch !== e.pitch && e.start - (prev.start + prev.dur) < 0.3) e.fromF = midiToFreq(prev.pitch);
      });
      ev.push(...list);
    }
  }
  return ev.sort((a, b) => a.start - b.start);
}

/* 자동 생성한 비트 → 곡 (가져와서 고치기) */
function beatToSong(bt, sd) {
  const bars = Math.min(64, bt.bars), n = bars * 16, cfg = GENRES[bt.genre];
  tid = 0;
  const drums = mkTrack("drums", bars, { kit: sd.kit });
  const chords = mkTrack("chords", bars, { inst: "c." + sd.chords, style: { strum: "strum", hold: "hold", pad: "hold", stab: "stab" }[cfg.chordStyle] || "hold" });
  const bass = mkTrack("notes", bars, { name: "베이스", inst: "b." + sd.bass, notes: [] });
  const mel = mkTrack("notes", bars, { name: "멜로디", inst: "m." + sd.melody, notes: [] });
  const laneOf = { [KICK]: "kick", [SNARE]: "snare", [CLAP]: "clap", [RIM]: "rim", [HAT]: "hat", [OPEN_HAT]: "ohat",
                   [CRASH]: "crash", [SHAKER]: "shaker", 50: "tomH", 48: "tomH", 45: "tomL", 43: "tomL" };
  for (const x of bt.notes) {
    const i = Math.round(x.start * 4);
    if (i < 0 || i >= n) continue;
    if (x.track === "drums") {
      const id = laneOf[x.pitch], lane = LANES.find(l => l.id === id);
      if (lane) drums.steps[id][i] = Math.max(drums.steps[id][i], x.vel >= lane.v * 0.7 ? 2 : 1);
    } else if (x.track === "bass" || x.track === "melody") {
      (x.track === "bass" ? bass : mel).notes.push({ s: i, l: Math.max(1, Math.round(x.dur * 4)), p: x.pitch });
    }
  }
  return {
    v: 2, bpm: bt.bpm, bars, key: bt.key, scale: "minor", swing: cfg.swing, reverb: sd.reverb,
    prog: Array.from({ length: bars }, (_, b) => { const [off, t] = bt.progression[b % bt.progression.length]; return { root: mod12(bt.key + off), type: t }; }),
    tracks: [drums, chords, bass, mel],
  };
}

/* ============================================================ 내보내기 (WAV / MIDI) */
function addInto(buf, start, src, gain, n) {
  const end = Math.min(buf.length, start + n), fade = Math.min(256, n), cutting = n < src.length;
  for (let i = Math.max(0, start); i < end; i++) {
    const j = i - start;
    buf[i] += src[j] * gain * (cutting && j > n - fade ? (n - j) / fade : 1);   // 끊을 때 '틱' 소리가 나지 않게 짧게 줄인다
  }
}
function renderSong(s) {
  const spb = 60 / s.bpm, len = Math.floor(SR * (s.bars * 4 * spb + 3));
  const out = new Float32Array(len), wetD = new Float32Array(len), wetT = new Float32Array(len), cache = new Map();
  const tmap = Object.fromEntries(s.tracks.map(t => [t.id, t]));
  for (const e of songEvents(s)) {
    const t = tmap[e.t], g = trackGain(t);
    if (!g) continue;
    let src, gain, send;
    if (e.drum) {
      src = (KIT_CACHE[t.kit] || (KIT_CACHE[t.kit] = drumKit(t.kit, 1)))[e.pitch];
      gain = DRUM_GAIN[e.pitch] * e.vel / 127; send = REVERB_SEND.drums;
    } else {
      const I = INST[t.inst], d = Math.max(0.05, Math.round(e.dur * spb * 100) / 100), k = `${I.kind}|${e.pitch}|${d}|${e.fromF || 0}`;
      if (!cache.has(k)) cache.set(k, voice(I.kind, e.pitch, d, 127, e.fromF || 0));
      src = cache.get(k); gain = I.gain * e.vel / 127; send = FAM[I.fam].send;
    }
    const start = Math.floor(e.start * spb * SR), n = e.cut ? Math.max(1, Math.min(src.length, Math.floor(e.cut * spb * SR))) : src.length;
    addInto(out, start, src, gain * g, n);
    if (send) addInto(e.drum ? wetD : wetT, start, src, gain * g * send, n);
  }
  const amount = s.reverb / 100 * 1.4;
  if (amount > 0) {
    highpass(wetD, 300);   // 킥의 낮은 소리는 울리지 않게
    for (let i = 0; i < len; i++) wetT[i] += wetD[i];
    const wet = reverb(wetT);
    for (let i = 0; i < len; i++) out[i] += wet[i] * amount;
  }
  let peak = 1e-9;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  const scale = 0.9 / peak;
  for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i] * scale * 1.1) * 0.976;
  return out;
}
function songToMidi(s, title) {
  const tempo = Math.round(60000000 / s.bpm), ev = songEvents(s);
  const tracks = [chunk("MTrk", [...textMeta(0x03, title), 0, 0xff, 0x51, 3, tempo >> 16 & 255, tempo >> 8 & 255, tempo & 255,
                                 0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xff, 0x2f, 0])];
  let nextCh = 0;
  for (const t of s.tracks) {
    if (!trackGain(t)) continue;
    const ns = ev.filter(e => e.t === t.id);
    if (!ns.length) continue;
    let ch = 9, program = null;
    if (t.type !== "drums") {
      if (nextCh === 9) nextCh++;
      ch = Math.min(15, nextCh++);
      program = INST[t.inst].gm;
    }
    const list = [];
    for (const n of ns) {
      const on = Math.max(0, Math.round(n.start * TPB)), dur = n.cut ? Math.min(n.dur, n.cut) : n.dur;
      const off = Math.max(on + 1, Math.round((n.start + dur) * TPB));
      list.push([on, 1, [0x90 | ch, n.pitch, n.vel]], [off, 0, [0x80 | ch, n.pitch, 0]]);
    }
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let bytes = textMeta(0x03, t.name), last = 0;
    if (program !== null) bytes.push(0, 0xc0 | ch, program);
    for (const [tick, , msg] of list) { bytes.push(...vlq(tick - last), ...msg); last = tick; }
    bytes.push(0, 0xff, 0x2f, 0);
    tracks.push(chunk("MTrk", bytes));
  }
  const header = chunk("MThd", [0, 1, 0, tracks.length, TPB >> 8, TPB & 255]);
  return new Blob([new Uint8Array(header.concat(...tracks))], { type: "audio/midi" });
}

/* ============================================================ 실시간 재생 */
const live = { ctx: null, pre: null, conv: null, hp: null, revGain: null, nodes: {}, playing: false, timer: 0, raf: 0,
               step: 0, t: 0, marks: [], byStep: [], tmap: {}, srcs: new Set(), voices: new Map(), drumBufs: {}, hBar: -1, hCol: -1 };

function ensureAudio() {
  if (live.ctx) { if (live.ctx.state === "suspended") live.ctx.resume(); return live.ctx; }
  audioCtx = audioCtx || new AudioContext({ sampleRate: SR });
  const ctx = live.ctx = audioCtx;
  const shaper = ctx.createWaveShaper(), curve = new Float32Array(1024);   // 저장할 때와 같은 부드러운 리미터
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 2.2) * 0.976;
  shaper.curve = curve;
  live.pre = ctx.createGain();
  live.pre.gain.value = 0.5 * LIVE_SCALE;
  live.pre.connect(shaper); shaper.connect(ctx.destination);
  // 리버브: 오프라인 리버브에 '딱' 소리 하나를 넣어 얻은 울림을 컨볼버로 쓴다
  const imp = new Float32Array(SR * 3); imp[0] = 1;
  const ir = reverb(imp), irb = ctx.createBuffer(1, ir.length, SR);
  irb.copyToChannel(ir, 0);
  live.conv = ctx.createConvolver();
  live.conv.normalize = false; live.conv.buffer = irb;
  live.revGain = ctx.createGain();
  live.conv.connect(live.revGain); live.revGain.connect(live.pre);
  live.hp = ctx.createBiquadFilter();
  live.hp.type = "highpass"; live.hp.frequency.value = 300; live.hp.connect(live.conv);
  applyLive();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
// 트랙마다 음량 노드와 리버브 보내기 노드를 맞춘다 (트랙을 더하고 빼면 따라간다)
function applyLive() {
  if (!live.ctx) return;
  const ctx = live.ctx, now = ctx.currentTime, ids = new Set(song.tracks.map(t => t.id));
  for (const [id, n] of Object.entries(live.nodes)) if (!ids.has(id)) { n.g.gain.setTargetAtTime(0, now, 0.01); setTimeout(() => n.g.disconnect(), 300); delete live.nodes[id]; }
  for (const t of song.tracks) {
    let n = live.nodes[t.id];
    if (!n) {
      const g = ctx.createGain(), sg = ctx.createGain();
      g.gain.value = 0; g.connect(live.pre); g.connect(sg);
      n = live.nodes[t.id] = { g, sg, dest: null };
    }
    const dest = t.type === "drums" ? live.hp : live.conv;
    if (n.dest !== dest) { if (n.dest) n.sg.disconnect(); n.sg.connect(dest); n.dest = dest; }
    n.sg.gain.value = t.type === "drums" ? REVERB_SEND.drums : FAM[famOf(t)].send;
    n.g.gain.setTargetAtTime(trackGain(t), now, 0.015);
  }
  live.revGain.gain.setTargetAtTime(song.reverb / 100 * 1.4, now, 0.02);
}

function toBuffer(arr) { const b = live.ctx.createBuffer(1, arr.length, SR); b.copyToChannel(arr, 0); return b; }
function drumBuf(kit, p) {
  const k = kit + "|" + p;
  if (!live.drumBufs[k]) live.drumBufs[k] = toBuffer((KIT_CACHE[kit] || (KIT_CACHE[kit] = drumKit(kit, 1)))[p]);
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
  const by = Array.from({ length: song.bars * 16 }, () => []);
  for (const e of songEvents(song)) by[Math.min(by.length - 1, Math.floor(e.start * 4 + 1e-6))].push(e);
  live.byStep = by;
  live.tmap = Object.fromEntries(song.tracks.map(t => [t.id, t]));
}
function fire(e, when) {
  const t = live.tmap[e.t] || trackById(e.t), n = live.nodes[e.t];
  if (!t || !n) return;
  const ctx = live.ctx, spb = 60 / song.bpm;
  let buf, gain;
  if (e.drum) { buf = drumBuf(t.kit, e.pitch); gain = DRUM_GAIN[e.pitch] * e.vel / 127; }
  else { const I = INST[t.inst]; buf = voiceBuf(I.kind, e.pitch, e.dur * spb, e.fromF); gain = I.gain * e.vel / 127; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = gain;
  src.connect(g); g.connect(n.g);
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
// 편집할 때 들려주는 소리 (그 트랙의 악기와 음량으로. 음소거한 트랙은 들리지 않는다)
function preview(e) {
  try {
    ensureAudio();
    if (!trackById(e.t)) return;
    if (!live.nodes[e.t]) applyLive();
    fire({ vel: 100, ...e, cut: 0 }, live.ctx.currentTime + 0.01);
  } catch (err) { /* 소리를 못 내는 환경 */ }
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
    const t = live.tmap[e.t];
    if (e.drum) drumBuf(t.kit, e.pitch);
    else voiceBuf(INST[t.inst].kind, e.pitch, e.dur * 60 / song.bpm, e.fromF);
  }
}
function cPlay() {
  if (live.playing) return cStop();
  stop();   // 자동 생성 탭의 재생은 멈춘다
  ensureAudio();
  rebuildLive();
  applyLive();
  warmVoices();
  live.playing = true;
  live.step = loopRange()[0];
  live.t = live.ctx.currentTime + 0.08;
  live.marks = [];
  schedule();
  live.timer = setInterval(schedule, 25);
  $("cPlay").textContent = "■ 정지";
  document.body.classList.add("playing");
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
  document.body.classList.remove("playing");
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
    document.querySelectorAll("#cOv .ov-bar").forEach((b, i) => b.classList.toggle("playing", i === bar));
    live.hBar = bar;
  }
  const c = bar === view ? col : -1;
  if (c !== live.hCol) {
    document.querySelectorAll("#cTracks .c.now").forEach(e => e.classList.remove("now"));
    if (c >= 0) document.querySelectorAll(`#cTracks .c[data-k="${c}"]`).forEach(e => e.classList.add("now"));
    live.hCol = c;
  }
  document.querySelectorAll("#cTracks .ph").forEach(ph => {
    ph.hidden = c < 0;
    if (c >= 0) ph.style.left = ((c + frac) / 16 * 100) + "%";
  });
}

/* ============================================================ 상태, 되돌리기, 자동 저장 */
let song = blankSong(), view = 0, clip = null, brush = 2, cLoop = "all", scaleOnly = true;
let hist = [], redoStack = [], saveTimer = 0, paint = null, drag = null;
const collapsed = new Set(), lenOf = {};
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
function persist() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(song)); } catch (e) { /* 저장 불가 환경 */ }
}
function touched() {
  rebuildLive();
  applyLive();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 300);
}

/* ============================================================ 화면 그리기 */
function refresh() {
  view = Math.max(0, Math.min(view, song.bars - 1));
  for (const id of [...solo]) if (!trackById(id)) solo.delete(id);
  syncSettings(); renderOv(); renderChords(); renderTracks(); renderTargets();
  updUndo(); touched();
}
function syncSettings() {
  $("cBpm").value = song.bpm; $("cBars").value = song.bars; $("cKey").value = song.key; $("cScale").value = song.scale;
  $("cSwing").value = Math.round(song.swing * 100); $("cSwingOut").textContent = Math.round(song.swing * 100) + "%";
  $("cReverb").value = song.reverb; $("cReverbOut").textContent = song.reverb + "%";
  $("cTrackCount").textContent = `${song.tracks.length} / ${MAX_TRACKS}개`;
  document.querySelectorAll("[data-add]").forEach(b => { b.disabled = song.tracks.length >= MAX_TRACKS; });
}
function renderTargets() {
  const sel = $("cTarget"), keep = sel.value;
  sel.innerHTML = `<option value="all">전체 (코드 진행 + 모든 트랙)</option><option value="prog">코드 진행만</option>` +
    song.tracks.map(t => `<option value="${t.id}">${esc(t.name)}만</option>`).join("");
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : "all";
}

// 곡 전체 보기: 가로 = 마디, 세로 = 트랙
function miniCell(t, b) {
  const a = b * 16;
  if (t.type === "chords") {
    const c = song.prog[b];
    return c && t.on[b] ? `<span class="chd">${chordLabel(0, c.root, c.type)}</span>` : "";
  }
  let r = "";
  if (t.type === "drums") {
    const row = id => id === "kick" ? 2 : ["hat", "ohat", "shaker", "crash"].includes(id) ? 0 : 1;
    for (const l of LANES) {
      const arr = t.steps[l.id];
      for (let k = 0; k < 16; k++) if (arr[a + k])
        r += `<rect x="${k + 0.12}" y="${row(l.id) * 3.4 + 0.3}" width="0.76" height="2.8" opacity="${arr[a + k] === 2 ? 1 : 0.45}"/>`;
    }
  } else {
    const f = FAM[famOf(t)];
    let lo = f.lo, hi = f.hi;
    for (const n of t.notes) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); }
    for (const n of t.notes) {
      if (n.s + n.l <= a || n.s >= a + 16) continue;
      const s0 = Math.max(n.s, a), e0 = Math.min(n.s + n.l, a + 16);
      r += `<rect x="${s0 - a + 0.08}" y="${((hi - n.p) / (hi - lo + 1) * 9).toFixed(2)}" width="${(e0 - s0 - 0.16).toFixed(2)}" height="1.2" rx="0.3"/>`;
    }
  }
  return r ? `<svg viewBox="0 0 16 10" preserveAspectRatio="none" fill="var(${trackColor(t)})" aria-hidden="true">${r}</svg>` : "";
}
function renderOv() {
  const ov = $("cOv"), N = song.bars;
  if (!song.tracks.length) {
    ov.style.gridTemplateColumns = "1fr";
    ov.innerHTML = `<div class="ov-empty">트랙이 없어요. 아래 '트랙 추가'에서 드럼, 코드, 베이스, 멜로디 트랙을 더하세요.</div>`;
    $("cBarNo").textContent = `${view + 1} / ${N}마디`;
    return;
  }
  let h = `<div class="ov-l ov-h">트랙</div>` + song.prog.map((c, i) =>
    `<button class="ov-bar" data-b="${i}" aria-current="${i === view}"><b>${i + 1}마디</b><span>${c ? chordLabel(0, c.root, c.type) : "–"}</span></button>`).join("");
  for (const t of song.tracks) {
    h += `<div class="ov-l" data-t="${t.id}"><i style="background:var(${trackColor(t)})"></i><span class="nm" title="${esc(t.name)}">${esc(t.name)}</span>
      <button class="ms" data-act="mute" data-t="${t.id}" aria-pressed="${t.mute}" title="음소거">M</button>
      <button class="ms" data-act="solo" data-t="${t.id}" aria-pressed="${solo.has(t.id)}" title="이 트랙만 듣기">S</button></div>`;
    const dim = trackGain(t) ? "" : " dim";
    for (let b = 0; b < N; b++)
      h += `<button class="ov-c${b === view ? " cur" : ""}${dim}" data-t="${t.id}" data-b="${b}" aria-label="${esc(t.name)} ${b + 1}마디 편집">${miniCell(t, b)}</button>`;
  }
  ov.style.gridTemplateColumns = `var(--lw) repeat(${N}, minmax(62px, 1fr))`;
  ov.innerHTML = h;
  $("cBarNo").textContent = `${view + 1} / ${N}마디`;
  live.hBar = -2;
}
function updOvCell(t, b = view) {
  const el = document.querySelector(`#cOv .ov-c[data-t="${t.id}"][data-b="${b}"]`);
  if (el) el.innerHTML = miniCell(t, b);
}
function updOvChords() {
  document.querySelectorAll("#cOv .ov-bar").forEach((el, i) => {
    const c = song.prog[i];
    el.querySelector("span").textContent = c ? chordLabel(0, c.root, c.type) : "–";
  });
  for (const t of song.tracks) if (t.type === "chords") for (let b = 0; b < song.bars; b++) updOvCell(t, b);
}
function setView(i) {
  view = Math.max(0, Math.min(song.bars - 1, i));
  document.querySelectorAll("#cOv .ov-bar").forEach((b, k) => b.setAttribute("aria-current", k === view));
  document.querySelectorAll("#cOv .ov-c").forEach(c => c.classList.toggle("cur", +c.dataset.b === view));
  const cur = document.querySelector(`#cOv .ov-bar[data-b="${view}"]`);
  if (cur) cur.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("cBarNo").textContent = `${view + 1} / ${song.bars}마디`;
  renderChords();
  for (const t of song.tracks) renderBody(t);
}

/* 코드 진행 */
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
  const t = song.tracks.find(x => x.type === "chords");
  if (c && t) for (const p of chordNotes(0, c.root, c.type)) preview({ t: t.id, pitch: p + 12 * t.oct, dur: 1.6, vel: 64 });
}
function setChord(c) {
  commit();
  song.prog[view] = c;
  previewChord(c);
  touched();
  updOvChords();
  if (c && $("cAdvance").checked && view < song.bars - 1) setView(view + 1);
  else { renderChords(); for (const t of song.tracks) if (t.type !== "drums") renderBody(t); }
}

/* 트랙 편집기 */
const opts = (labels, cur) => Object.entries(labels).map(([v, l]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("");
function instOpts(cur, fams) {
  return fams.map(f => `<optgroup label="${FAM[f].name}">` +
    Object.entries(INST).filter(([, I]) => I.fam === f).map(([k, I]) => `<option value="${k}"${k === cur ? " selected" : ""}>${I.label}</option>`).join("") +
    `</optgroup>`).join("");
}
function trackHtml(t, i) {
  const closed = collapsed.has(t.id);
  let ctl = "";
  if (t.type === "drums") {
    ctl = `<select data-act="kit" aria-label="드럼 킷">${opts(KIT_LABELS, t.kit)}</select>
      <div class="seg" role="group" aria-label="찍는 세기"><button data-act="brush" data-v="2" aria-pressed="${brush === 2}">강하게</button><button data-act="brush" data-v="1" aria-pressed="${brush === 1}">약하게</button></div>
      <select data-act="preset" aria-label="이 마디에 패턴 넣기"><option value="">이 마디에 패턴 넣기…</option>${Object.entries(DRUM_PRESETS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join("")}</select>`;
  } else if (t.type === "chords") {
    ctl = `<select data-act="inst" aria-label="악기">${instOpts(t.inst, ["c", "m", "b"])}</select>
      <select data-act="style" aria-label="연주 방식">${opts(CHORD_STYLES, t.style)}</select>
      <select data-act="oct" aria-label="옥타브">${opts({ "-1": "한 옥타브 아래", "0": "기본 높이", "1": "한 옥타브 위" }, String(t.oct))}</select>`;
  } else {
    const fam = famOf(t), len = lenOf[t.id] || FAM[fam].len;
    ctl = `<select data-act="inst" aria-label="악기">${instOpts(t.inst, ["b", "c", "m"])}</select>
      <label class="inline">새 음 <select data-act="len" aria-label="새 음 길이">${NOTE_LENS.map(([v, l]) => `<option value="${v}"${v === len ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      ${fam === "b" ? `<select data-act="fill" aria-label="코드 따라 자동 채우기"><option value="">코드 따라 자동 채우기…</option><option value="kick">킥 리듬 따라가기</option><option value="long">마디마다 길게</option><option value="off">8분 엇박</option><option value="eighth">8분 연타</option></select>` : ""}`;
  }
  return `<section class="panel trk" id="trk-${t.id}" data-t="${t.id}" style="--tc:var(${trackColor(t)})">
    <div class="part-head">
      <button class="fold" data-act="fold" aria-expanded="${!closed}" title="접기/펴기">${closed ? "▸" : "▾"}</button>
      <i class="dot" style="background:var(${trackColor(t)})"></i>
      <input class="tname" data-act="name" value="${esc(t.name)}" maxlength="24" aria-label="트랙 이름">
      <span class="spacer"></span>
      <input type="range" class="vol" data-act="vol" min="0" max="150" value="${Math.round(t.vol * 100)}" aria-label="${esc(t.name)} 음량" title="음량">
      <button class="btn sm" data-act="up" ${i === 0 ? "disabled" : ""} title="위로">↑</button>
      <button class="btn sm" data-act="down" ${i === song.tracks.length - 1 ? "disabled" : ""} title="아래로">↓</button>
      <button class="btn sm" data-act="dup" ${song.tracks.length >= MAX_TRACKS ? "disabled" : ""}>복제</button>
      <button class="btn sm" data-act="del">삭제</button>
    </div>
    <div class="tctl"${closed ? " hidden" : ""}>${ctl}</div>
    <div class="tbody" id="body-${t.id}"${closed ? " hidden" : ""}></div>
  </section>`;
}
function renderTracks() {
  $("cTracks").innerHTML = song.tracks.map(trackHtml).join("");
  for (const t of song.tracks) renderBody(t);
}
function renderBody(t) {
  const el = $("body-" + t.id);
  if (!el || el.hidden) return;
  if (t.type === "drums") renderDrums(t, el);
  else if (t.type === "chords") renderChordTrack(t, el);
  else {
    if (!$("grid-" + t.id)) el.innerHTML = `<div class="pr" style="--nc:var(${trackColor(t)})"><div class="pr-keys" id="keys-${t.id}"></div><div class="pr-grid" id="grid-${t.id}" data-t="${t.id}"></div></div>`;
    renderRoll(t);
  }
  live.hCol = -2;
}
function renderDrums(t, el) {
  const a = view * 16;
  let h = `<div class="steps"><span></span>${Array.from({ length: 16 }, (_, k) => `<span>${k % 4 === 0 ? k / 4 + 1 : "·"}</span>`).join("")}</div><div class="dg" data-t="${t.id}">`;
  for (const l of LANES) {
    h += `<button class="ln" data-l="${l.id}" title="${l.name} 소리 듣기">${l.name}</button>`;
    for (let k = 0; k < 16; k++) {
      const v = t.steps[l.id][a + k];
      h += `<button class="c${Math.floor(k / 4) % 2 ? " b" : ""}${v === 2 ? " on" : v === 1 ? " soft" : ""}" data-l="${l.id}" data-k="${k}"
        style="--lc:var(${l.color})" aria-label="${l.name} ${k + 1}번째 칸" aria-pressed="${v > 0}"></button>`;
    }
  }
  el.innerHTML = h + "</div>";
}
function setCell(t, lane, k, v) {
  t.steps[lane][view * 16 + k] = v;
  const el = document.querySelector(`#body-${t.id} .c[data-l="${lane}"][data-k="${k}"]`);
  if (el) { el.classList.toggle("on", v === 2); el.classList.toggle("soft", v === 1); el.setAttribute("aria-pressed", v > 0); }
}
function renderChordTrack(t, el) {
  el.innerHTML = `<div class="row" style="margin-top:0">연주할 마디</div><div class="ontog" style="margin-top:6px">` +
    t.on.map((on, b) => { const c = song.prog[b];
      return `<button data-act="on" data-b="${b}" aria-pressed="${on}" class="${b === view ? "cur" : ""}" title="${b + 1}마디 ${on ? "연주함" : "쉼"}">${b + 1}<br>${c ? chordLabel(0, c.root, c.type) : "–"}</button>`; }).join("") +
    `</div><p class="hint">코드는 위 '코드 진행'에서 골라요. 마디 번호를 누르면 이 트랙이 그 마디에서 연주할지 쉴지 바뀌어요.</p>`;
}

const inScale = p => SCALES[song.scale].iv.includes(mod12(p - song.key));
const rowsOf = {};
function renderRoll(t) {
  const f = FAM[famOf(t)], a = view * 16, ns = t.notes;
  let lo = f.lo, hi = f.hi;
  for (const n of ns) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); }
  const used = new Set(ns.map(n => n.p)), rows = [];
  for (let p = hi; p >= lo; p--) if (!scaleOnly || inScale(p) || used.has(p)) rows.push(p);
  rowsOf[t.id] = rows;
  const c = song.prog[view], ct = new Set(c ? chordNotes(0, c.root, c.type).map(mod12) : []);
  $("keys-" + t.id).innerHTML = rows.map(p =>
    `<div class="${mod12(p - song.key) === 0 ? "rt" : ""}${ct.has(mod12(p)) ? " ct" : ""}">${noteName(p)}</div>`).join("");
  let h = rows.map(p => `<div class="r${inScale(p) ? "" : " off"}${mod12(p - song.key) === 0 ? " rt" : ""}"></div>`).join("");
  ns.forEach((n, i) => {
    if (n.s + n.l <= a || n.s >= a + 16) return;
    const row = rows.indexOf(n.p);
    if (row < 0) return;
    const s0 = Math.max(n.s, a), e0 = Math.min(n.s + n.l, a + 16);
    h += `<div class="note${n.s < a ? " cont" : ""}" data-i="${i}" style="top:${row * RH + 1}px;left:${(s0 - a) / 16 * 100}%;width:calc(${(e0 - s0) / 16 * 100}% - 2px)">${noteName(n.p)}</div>`;
  });
  $("grid-" + t.id).innerHTML = h + `<div class="ph" hidden></div>`;
  live.hCol = -2;
}
function rollPos(t, e) {
  const rc = $("grid-" + t.id).getBoundingClientRect(), rows = rowsOf[t.id];
  const col = Math.floor((e.clientX - rc.left) / rc.width * 16), row = Math.floor((e.clientY - rc.top) / RH);
  return { step: view * 16 + Math.max(0, Math.min(15, col)), pitch: rows[Math.max(0, Math.min(rows.length - 1, row))] };
}
const noteDur = n => Math.min(n.l, 8) * 0.25;
const notesVel = t => FAM[famOf(t)].vel;

/* ============================================================ 마디 도구 */
function grabBar(i) {
  const a = i * 16, z = a + 16, d = { prog: song.prog[i] ? { ...song.prog[i] } : null, tracks: {} };
  for (const t of song.tracks) {
    if (t.type === "drums") d.tracks[t.id] = Object.fromEntries(LANES.map(l => [l.id, t.steps[l.id].slice(a, z)]));
    else if (t.type === "chords") d.tracks[t.id] = t.on[i];
    else d.tracks[t.id] = t.notes.filter(n => n.s >= a && n.s < z).map(n => ({ ...n, s: n.s - a }));
  }
  return d;
}
function putBar(i, d, target) {
  const a = i * 16, z = a + 16, end = song.bars * 16;
  if (target === "all" || target === "prog") song.prog[i] = d ? (d.prog ? { ...d.prog } : null) : null;
  for (const t of song.tracks) {
    if (target !== "all" && target !== t.id) continue;
    if (d && !(t.id in d.tracks)) continue;   // 복사한 뒤에 새로 만든 트랙은 그대로 둔다
    const x = d ? d.tracks[t.id] : null;
    if (t.type === "drums") for (const l of LANES) for (let k = 0; k < 16; k++) t.steps[l.id][a + k] = x ? x[l.id][k] : 0;
    else if (t.type === "chords") t.on[i] = d ? x : false;
    else {
      t.notes = t.notes.filter(n => n.s < a || n.s >= z);
      if (x) t.notes.push(...x.map(n => ({ ...n, s: n.s + a, l: Math.min(n.l, end - n.s - a) })));
    }
  }
}
const targetName = () => $("cTarget").selectedOptions[0].textContent;

/* ============================================================ 이벤트 연결 */
function addTrack(kind) {
  if (song.tracks.length >= MAX_TRACKS) return say(`트랙은 ${MAX_TRACKS}개까지 만들 수 있어요.`);
  commit();
  const p = ADD_PRESETS[kind], same = song.tracks.filter(t => t.name.startsWith(p.name)).length;
  const t = mkTrack(p.type, song.bars, { ...p, name: same ? `${p.name} ${same + 1}` : p.name });
  song.tracks.push(t);
  refresh();
  $("trk-" + t.id).scrollIntoView({ behavior: "smooth", block: "center" });
  say(`'${t.name}' 트랙을 더했어요. 악기는 트랙 이름 옆에서 바꿀 수 있어요.`);
}
function trackAct(t, act, el) {
  const i = song.tracks.indexOf(t);
  if (act === "fold") {
    collapsed.has(t.id) ? collapsed.delete(t.id) : collapsed.add(t.id);
    const body = $("body-" + t.id), open = !collapsed.has(t.id);
    body.hidden = !open; body.previousElementSibling.hidden = !open; el.textContent = open ? "▾" : "▸"; el.setAttribute("aria-expanded", open);
    if (open) renderBody(t);
  } else if (act === "up" || act === "down") {
    const j = act === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= song.tracks.length) return;
    commit();
    [song.tracks[i], song.tracks[j]] = [song.tracks[j], song.tracks[i]];
    refresh();
  } else if (act === "dup") {
    if (song.tracks.length >= MAX_TRACKS) return;
    commit();
    const c = JSON.parse(JSON.stringify(t));
    c.id = newId(); c.name = (t.name + " 복사").slice(0, 24);
    song.tracks.splice(i + 1, 0, c);
    refresh(); say(`'${t.name}' 트랙을 복제했어요.`);
  } else if (act === "del") {
    commit();
    song.tracks.splice(i, 1);
    solo.delete(t.id);
    refresh(); say(`'${t.name}' 트랙을 지웠어요. 되돌리기로 살릴 수 있어요.`);
  } else if (act === "brush") {
    brush = +el.dataset.v;
    document.querySelectorAll('[data-act="brush"]').forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === brush));
  } else if (act === "on") {
    commit();
    const b = +el.dataset.b;
    t.on[b] = !t.on[b];
    el.setAttribute("aria-pressed", t.on[b]);
    touched(); updOvCell(t, b);
  }
}
function trackChange(t, act, el) {
  if (act === "vol") { t.vol = el.value / 100; applyLive(); clearTimeout(saveTimer); saveTimer = setTimeout(persist, 300); return; }
  if (act === "len") { lenOf[t.id] = +el.value; return; }
  if (act === "preset") return drumPreset(t, el);
  if (act === "fill") return bassFill(t, el);
  commit();
  if (act === "name") { t.name = el.value.trim().slice(0, 24) || t.name; el.value = t.name; renderOv(); renderTargets(); }
  else if (act === "kit") t.kit = el.value;
  else if (act === "style") t.style = el.value;
  else if (act === "oct") t.oct = +el.value;
  else if (act === "inst") {
    const before = famOf(t);
    t.inst = el.value;
    if (famOf(t) !== before) {   // 악기 계열이 바뀌면 음역과 도구가 달라지므로 편집기를 새로 그린다
      $("trk-" + t.id).outerHTML = trackHtml(t, song.tracks.indexOf(t));
      renderBody(t);
    }
    renderOv();
  }
  settle(); touched();
  if (act === "style" || act === "oct") updOvCell(t);
}
function drumPreset(t, el) {
  const p = DRUM_PRESETS[el.value];
  el.value = "";
  if (!p) return;
  commit();
  const a = view * 16;
  if (p.full) for (const l of LANES) for (let k = 0; k < 16; k++) t.steps[l.id][a + k] = 0;
  for (const l of LANES) if (p[l.id]) for (let k = 0; k < 16; k++)
    t.steps[l.id][a + k] = p[l.id][k] === "x" ? 2 : p[l.id][k] === "o" ? 1 : 0;
  renderBody(t); touched(); updOvCell(t);
  say(`${view + 1}마디에 '${p.name}' 패턴을 넣었어요. 칸을 눌러 마음대로 고치세요.`);
}
function bassFill(t, el) {
  const mode = el.value;
  el.value = "";
  if (!mode) return;
  commit();
  const dr = song.tracks.find(x => x.type === "drums"), out = [];
  for (let b = 0; b < song.bars; b++) {
    const c = song.prog[b], a = b * 16;
    let p = 36 + (c ? c.root : song.key);
    if (p > 43) p -= 12;
    if (mode === "kick") {
      const ks = [];
      if (dr) for (let k = 0; k < 16; k++) if (dr.steps.kick[a + k]) ks.push(k);
      if (!ks.length) ks.push(0);
      ks.forEach((k, i) => out.push({ s: a + k, l: Math.max(1, Math.min(8, (i + 1 < ks.length ? ks[i + 1] : 16) - k)), p }));
    } else if (mode === "long") out.push({ s: a, l: 16, p });
    else if (mode === "off") [2, 6, 10, 14].forEach(k => out.push({ s: a + k, l: 2, p }));
    else for (let k = 0; k < 16; k += 2) out.push({ s: a + k, l: 2, p: k === 6 || k === 14 ? p + 12 : p });
  }
  t.notes = out;
  renderBody(t); renderOv(); touched();
  say(`코드의 근음으로 '${t.name}'을 채웠어요. 음을 끌어서 고치거나, 마음에 안 들면 되돌리기를 누르세요.`);
}

function buildCompose() {
  NOTE_NAMES.forEach((n, i) => { $("cKey").add(new Option(n, i)); $("cRoot").add(new Option(n, i)); });
  for (const [k, s] of Object.entries(SCALES)) $("cScale").add(new Option(s.name, k));
  for (const [k, l] of Object.entries(CHORD_TYPE_LABELS)) $("cType").add(new Option(l, k));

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
  const rehighlight = () => { renderChords(); for (const t of song.tracks) if (t.type === "notes") renderBody(t); };
  $("cKey").onchange = () => { commit(); song.key = +$("cKey").value; touched(); rehighlight(); };
  $("cScale").onchange = () => { commit(); song.scale = $("cScale").value; touched(); rehighlight(); };
  $("cSwing").oninput = () => { $("cSwingOut").textContent = $("cSwing").value + "%"; };
  $("cSwing").onchange = () => { commit(); song.swing = $("cSwing").value / 100; touched(); };
  const transpose = d => {
    commit();
    song.key = mod12(song.key + d);
    song.prog = song.prog.map(c => c && { ...c, root: mod12(c.root + d) });
    for (const t of song.tracks) if (t.type === "notes") t.notes.forEach(n => { n.p = Math.max(12, Math.min(108, n.p + d)); });
    refresh();
    say(`키를 ${NOTE_NAMES[song.key]}(으)로 옮겼어요. 코드와 음도 같이 옮겨졌어요.`);
  };
  $("cTrDown").onclick = () => transpose(-1);
  $("cTrUp").onclick = () => transpose(1);
  $("cScaleOnly").onchange = () => { scaleOnly = $("cScaleOnly").checked; for (const t of song.tracks) if (t.type === "notes") renderBody(t); };
  $("cReverb").oninput = () => { $("cReverbOut").textContent = $("cReverb").value + "%"; };
  $("cReverb").onchange = () => { commit(); song.reverb = +$("cReverb").value; touched(); };

  // 파일
  const title = () => `mybeat_${song.bpm}bpm`;
  $("cWav").onclick = () => {
    say("WAV를 만드는 중…");
    setTimeout(() => saveFile(toWav(renderSong(song)), title() + ".wav", $("cStatus")), 20);
  };
  $("cMid").onclick = () => saveFile(songToMidi(song, title()), title() + ".mid", $("cStatus"));
  $("cSave").onclick = () => saveFile(new Blob([JSON.stringify(song)], { type: "application/json" }), title() + ".json", $("cStatus"));
  $("cOpen").onchange = async () => {
    const f = $("cOpen").files[0];
    $("cOpen").value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !(data.tracks || data.drums)) throw new Error("not a project");
      commit(); cStop();
      song = normSong(data); view = 0;
      refresh(); say(`불러왔어요: ${f.name}`);
    } catch (e) { say("이 파일은 Beatmaker 프로젝트 파일(.json)이 아니에요."); }
  };
  $("cNew").onclick = () => {
    commit(); cStop();
    const bars = song.bars, bpm = song.bpm;
    song = blankSong(bars); song.bpm = bpm;
    view = 0; refresh();
    say("새 곡을 시작했어요. 이전 곡은 되돌리기로 살릴 수 있어요.");
  };

  // 곡 전체 보기
  $("cOv").addEventListener("click", e => {
    const ms = e.target.closest(".ms");
    if (ms) {
      const t = trackById(ms.dataset.t);
      if (ms.dataset.act === "mute") { t.mute = !t.mute; ms.setAttribute("aria-pressed", t.mute); clearTimeout(saveTimer); saveTimer = setTimeout(persist, 300); }
      else { solo.has(t.id) ? solo.delete(t.id) : solo.add(t.id); ms.setAttribute("aria-pressed", solo.has(t.id)); }
      applyLive();
      for (const x of song.tracks) document.querySelectorAll(`#cOv .ov-c[data-t="${x.id}"]`).forEach(c => c.classList.toggle("dim", !trackGain(x)));
      return;
    }
    const bar = e.target.closest(".ov-bar");
    if (bar) return setView(+bar.dataset.b);
    const cell = e.target.closest(".ov-c");
    if (cell) {
      setView(+cell.dataset.b);
      const id = cell.dataset.t, sec = $("trk-" + id);
      if (collapsed.has(id)) trackAct(trackById(id), "fold", sec.querySelector(".fold"));
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // 마디 도구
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

  // 코드 진행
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

  // 트랙 추가
  document.querySelectorAll("[data-add]").forEach(b => { b.onclick = () => addTrack(b.dataset.add); });

  // 트랙 편집기 (하나의 상자에서 모든 트랙의 조작을 받는다)
  const T = $("cTracks"), trackOf = el => trackById(el.closest(".trk").dataset.t);
  T.addEventListener("click", e => {
    const b = e.target.closest("button[data-act]");
    if (b) return trackAct(trackOf(b), b.dataset.act, b);
    const c = e.target.closest(".dg .c");   // 키보드(스페이스/엔터)로 칸을 누를 때
    if (c && e.detail === 0) {
      const t = trackOf(c), k = +c.dataset.k;
      commit();
      setCell(t, c.dataset.l, k, t.steps[c.dataset.l][view * 16 + k] ? 0 : brush);
      settle(); touched(); updOvCell(t);
    }
  });
  T.addEventListener("change", e => {
    const el = e.target.closest("[data-act]");
    if (el && el.dataset.act !== "vol") trackChange(trackOf(el), el.dataset.act, el);
  });
  T.addEventListener("input", e => {
    const el = e.target.closest('[data-act="vol"]');
    if (el) trackChange(trackOf(el), "vol", el);
  });
  T.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    const ln = e.target.closest(".dg .ln");
    if (ln) { const l = LANES.find(x => x.id === ln.dataset.l); return preview({ t: trackOf(ln).id, drum: true, pitch: l.pitch, vel: l.v }); }
    const c = e.target.closest(".dg .c");
    if (c) {
      e.preventDefault();
      const t = trackOf(c), lane = c.dataset.l, k = +c.dataset.k, cur = t.steps[lane][view * 16 + k];
      commit();
      paint = { t, v: cur === brush ? 0 : brush };
      setCell(t, lane, k, paint.v);
      const l = LANES.find(x => x.id === lane);
      if (paint.v) preview({ t: t.id, drum: true, pitch: l.pitch, vel: paint.v === 2 ? l.v : l.v * 0.45 });
      return;
    }
    const g = e.target.closest(".pr-grid");
    if (!g) return;
    e.preventDefault();
    g.setPointerCapture(e.pointerId);
    const t = trackOf(g), pos = rollPos(t, e), el = e.target.closest(".note");
    commit();
    if (el) {
      const n = t.notes[+el.dataset.i], rc = el.getBoundingClientRect();
      const edge = e.clientX > rc.right - 10 && n.s + n.l <= view * 16 + 16;
      drag = { t, n, mode: edge ? "len" : "move", moved: false, off: pos.step - n.s, x0: e.clientX, y0: e.clientY };
    } else {
      const len = lenOf[t.id] || FAM[famOf(t)].len;
      const n = { s: pos.step, l: Math.max(1, Math.min(len, song.bars * 16 - pos.step)), p: pos.pitch };
      t.notes.push(n);
      drag = { t, n, mode: "new", moved: false, x0: e.clientX, y0: e.clientY };
      preview({ t: t.id, pitch: n.p, dur: noteDur(n), vel: notesVel(t) });
      renderRoll(t);
    }
  });
  T.addEventListener("pointermove", e => {
    if (paint) {
      const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest && el.closest(`#body-${paint.t.id} .c`);
      if (c && paint.t.steps[c.dataset.l][view * 16 + +c.dataset.k] !== paint.v) setCell(paint.t, c.dataset.l, +c.dataset.k, paint.v);
      return;
    }
    if (!drag) return;
    const t = drag.t, pos = rollPos(t, e), n = drag.n, end = song.bars * 16;
    if (drag.mode === "new" || drag.mode === "len") {
      if (drag.mode === "new" && pos.step === n.s && !drag.moved) return;
      const l = Math.max(1, Math.min(end - n.s, pos.step - n.s + 1));
      if (l !== n.l) { n.l = l; drag.moved = true; renderRoll(t); }
    } else {
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4 && Math.abs(e.clientY - drag.y0) < 4) return;
      const a = view * 16, s = Math.max(a, Math.min(a + 15, pos.step - drag.off));
      drag.moved = true;
      if (s !== n.s || pos.pitch !== n.p) {
        const newPitch = pos.pitch !== n.p;
        n.s = s; n.p = pos.pitch; n.l = Math.min(n.l, end - s);
        if (newPitch) preview({ t: t.id, pitch: n.p, dur: noteDur(n), vel: notesVel(t) });
        renderRoll(t);
      }
    }
  });
  const up = () => {
    if (paint) { const t = paint.t; paint = null; settle(); touched(); updOvCell(t); }
    if (!drag) return;
    const t = drag.t;
    if (drag.mode === "move" && !drag.moved) t.notes.splice(t.notes.indexOf(drag.n), 1);   // 한 번 누르면 지우기
    drag = null;
    settle(); touched(); renderRoll(t);
    for (let b = 0; b < song.bars; b++) updOvCell(t, b);   // 긴 음은 다음 마디로 이어질 수 있다
  };
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  T.addEventListener("contextmenu", e => {
    const el = e.target.closest(".pr-grid .note");
    if (!el) return;
    e.preventDefault();
    const t = trackOf(el);
    commit();
    t.notes.splice(+el.dataset.i, 1);
    touched(); renderRoll(t);
    for (let b = 0; b < song.bars; b++) updOvCell(t, b);
  });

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
if (!song.tracks.some(t => t.type === "drums" && LANES.some(l => t.steps[l.id].some(Boolean))))
  say("드럼 칸을 눌러 킥부터 찍어 보세요. 막막하면 '이 마디에 패턴 넣기'로 시작해도 돼요.");
