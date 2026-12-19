/* Nói thử: the browser's speech recognition, where there is one (Chrome, Edge, Safari).
   Chrome sends the recording to Google to turn it into text, so the learner switches this on
   themselves in Ôn tập, after being told. Nothing is recorded or kept by HieuRoi. */
const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canSpeak = () => typeof window !== "undefined" && !!Rec();

/** Listen once. Calls back with what was heard (up to 5 guesses), or an error name
    ("not-allowed", "no-speech", "network", …). Returns a function that stops listening. */
export function hear({ onResult, onError, onEnd }) {
  const R = Rec();
  if (!R) { onError?.("unsupported"); return () => {}; }
  const r = new R();
  r.lang = "en-US";
  r.interimResults = false;
  r.maxAlternatives = 5;
  let done = false;
  r.onresult = (e) => { done = true; onResult?.([...e.results[0]].map((a) => a.transcript.trim()).filter(Boolean)); };
  r.onerror = (e) => { done = true; onError?.(e.error || "error"); };
  r.onend = () => { if (!done) onError?.("no-speech"); onEnd?.(); };
  try { r.start(); } catch { onError?.("error"); }
  return () => { try { r.abort(); } catch { /* ignore */ } };
}
