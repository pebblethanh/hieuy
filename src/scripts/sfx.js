/* Small sounds for Ôn tập, made in the browser (no files to download): a soft two-note chime
   for a right answer, a low muted one for a wrong answer, a short run when a lesson ends.
   Plus a light buzz on phones for a wrong answer. Off when the learner switches sound off. */
let ctx = null;
let on = true;
export const setSound = (v) => { on = !!v; };

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
/** One note: `f` Hz from `at` seconds, `len` long, gently faded in and out. */
function note(a, f, at, len, { type = "sine", vol = 0.12 } = {}) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.value = f;
  const t = a.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}

const TUNES = {
  right: [[784, 0, 0.16], [1175, 0.09, 0.28]],
  wrong: [[262, 0, 0.18, "triangle", 0.1], [220, 0.12, 0.3, "triangle", 0.1]],
  done: [[523, 0, 0.2], [659, 0.1, 0.2], [784, 0.2, 0.22], [1047, 0.32, 0.5]],
  goal: [[659, 0, 0.18], [784, 0.1, 0.18], [988, 0.2, 0.18], [1319, 0.32, 0.6]],
  tap: [[1400, 0, 0.05, "sine", 0.035]],
};
/** Play a named sound ("right", "wrong", "done", "goal", "tap"). Never throws. */
export function sfx(name) {
  if (!on) return;
  try {
    const a = audio();
    if (!a) return;
    for (const [f, at, len, type, vol] of TUNES[name] || []) note(a, f, at, len, { type, vol });
  } catch { /* no sound is fine */ }
  if (name === "wrong") buzz(40);
}
export function buzz(ms) {
  if (!on) return;
  try { navigator.vibrate?.(ms); } catch { /* ignore */ }
}
