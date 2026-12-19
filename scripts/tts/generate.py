#!/usr/bin/env python3
"""Record every phrase, example and "similar phrase" with Kokoro, a free open-source voice.

    python scripts/tts/generate.py                      # phrases from the live site
    python scripts/tts/generate.py --phrases tests/fixtures/phrases.json

Writes public/audio/c/<key>.mp3 and public/audio/manifest.json. Only sentences without a clip are
recorded, so a re-run after a content change is quick. --prune deletes clips no longer used.
The site plays a clip when the manifest lists it and falls back to the device's voice otherwise.

File names must match src/lib/audio.js (clipKey). tests/audio.test.js checks that they do.
Needs: Python 3.10-3.12, ffmpeg, espeak-ng, and `pip install kokoro` (see scripts/tts/README.md).
"""
import argparse, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.request

DEFAULT_SOURCE = "https://hieuroi.vercel.app/phrases.json"
SAMPLE_RATE = 24000


def spoken(text):
    """Same as spoken() in src/lib/audio.js."""
    s = unicodedata.normalize("NFC", str(text)).replace("…", "")
    s = re.sub(r"\s—\s", ". ", s)
    return re.sub(r"\s+", " ", s).strip()


def fnv64(s):
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{h:016x}"


def clip_key(voice, text):
    return fnv64(f"{voice}\n{spoken(text)}")


def load_phrases(source):
    if re.match(r"^https?://", source):
        req = urllib.request.Request(source, headers={"User-Agent": "hieuy-audio"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.load(r)
    else:
        with open(source, encoding="utf-8") as f:
            data = json.load(f)
    return data["entries"] if isinstance(data, dict) else data


def head_text(e):
    """Same as sayText() in src/lib/collections.js: a set reads its words, a pattern with [slots]
    has nothing to read."""
    items = e.get("items") or []
    if items:
        return ", ".join(x.get("w", "") for x in items)
    return None if re.search(r"\[[^\]]+\]", e.get("en") or "") else e.get("en")


def sentences(entries):
    """Every sentence a play button can read: the phrase (or a set's words), its examples, its
    similar phrases, each word of a set with its example, and the right form of a mistake (never
    the wrong one)."""
    seen, out = set(), []
    for e in entries:
        items = e.get("items") or []
        texts = [head_text(e)] + [x[0] for x in e.get("ex") or [] if x] + list(e.get("sim") or [])
        texts += [x.get("w") for x in items] + [(x.get("ex") or [None])[0] for x in items]
        texts += [m[1] for m in e.get("mistakes") or [] if len(m) == 3]
        for t in texts:
            if t and re.search(r"\[[^\]]+\]", t):
                continue
            t = spoken(t or "")
            if t and t not in seen:
                seen.add(t)
                out.append(t)
    return out


class Kokoro:
    def __init__(self, voice, speed):
        from kokoro import KPipeline  # imported here so --engine test works without it
        import numpy as np
        self.np, self.voice, self.speed = np, voice, speed
        # The first letter of a voice name is its accent: a = American, b = British.
        self.pipe = KPipeline(lang_code=voice[0], repo_id="hexgrad/Kokoro-82M")

    def __call__(self, text):
        parts = [r.audio.numpy() for r in self.pipe(text, voice=self.voice, speed=self.speed) if r.audio is not None]
        if not parts:
            raise RuntimeError(f"no audio for {text!r}")
        return self.np.concatenate(parts).astype("float32")


class Tone:
    """A short beep per sentence, for testing the pipeline without downloading the voice model."""
    def __init__(self, *_):
        import numpy as np
        self.np = np

    def __call__(self, text):
        n = int(SAMPLE_RATE * min(2.0, 0.3 + 0.03 * len(text)))
        t = self.np.arange(n) / SAMPLE_RATE
        return (0.2 * self.np.sin(2 * self.np.pi * 440 * t)).astype("float32")


def encode_mp3(samples, path):
    """Mono MP3, trimmed of silence at both ends, with a short fade so it never clicks."""
    tmp = path + ".part"
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "-",
         "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                "apad=pad_dur=0.08,afade=t=in:d=0.01",
         "-codec:a", "libmp3lame", "-b:a", "48k", "-f", "mp3", tmp],
        input=samples.tobytes(), check=True)
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--phrases", default=os.environ.get("PHRASES_URL", DEFAULT_SOURCE), help="URL or file of phrases.json")
    ap.add_argument("--out", default="public/audio")
    ap.add_argument("--voice", default=os.environ.get("TTS_VOICE", "af_heart"),
                    help="Kokoro voice, e.g. af_heart, af_bella, am_michael (US); bf_emma, bm_george (UK)")
    ap.add_argument("--speed", type=float, default=0.95)
    ap.add_argument("--engine", choices=["kokoro", "test"], default="kokoro")
    ap.add_argument("--limit", type=int, default=0, help="record at most this many new clips (0 = all)")
    ap.add_argument("--max-minutes", type=float, default=0,
                    help="stop recording after this many minutes and save what is done (0 = no limit)")
    ap.add_argument("--prune", action="store_true", help="delete clips no sentence uses any more")
    ap.add_argument("--keys", action="store_true", help="print key<TAB>sentence for each sentence and stop")
    a = ap.parse_args()

    texts = sentences(load_phrases(a.phrases))
    if a.keys:
        for t in texts:
            print(f"{clip_key(a.voice, t)}\t{t}")
        return

    clips = os.path.join(a.out, "c")
    os.makedirs(clips, exist_ok=True)
    want = {clip_key(a.voice, t): t for t in texts}
    todo = [(k, t) for k, t in want.items() if not os.path.exists(os.path.join(clips, k + ".mp3"))]
    if a.limit:
        todo = todo[: a.limit]
    print(f"{len(texts)} sentences, {len(want) - len(todo)} already recorded, {len(todo)} to record (voice {a.voice})")

    if todo:
        engine = (Kokoro if a.engine == "kokoro" else Tone)(a.voice, a.speed)
        failed = 0
        stop_at = time.monotonic() + a.max_minutes * 60 if a.max_minutes else None
        for i, (k, t) in enumerate(todo, 1):
            if stop_at and time.monotonic() > stop_at:
                left = len(todo) - i + 1
                print(f"time limit reached: {left} sentences left for the next run")
                break
            try:
                encode_mp3(engine(t), os.path.join(clips, k + ".mp3"))
            except Exception as err:  # one bad sentence must not stop the rest
                failed += 1
                print(f"  ! {t!r}: {err}", file=sys.stderr)
            if i % 50 == 0 or i == len(todo):
                print(f"  {i}/{len(todo)}")
        if failed:
            print(f"{failed} sentences failed; they keep using the device voice", file=sys.stderr)

    removed = 0
    if a.prune:
        for f in os.listdir(clips):
            if f.endswith(".mp3") and f[:-4] not in want:
                os.remove(os.path.join(clips, f))
                removed += 1
        if removed:
            print(f"removed {removed} unused clips")

    have = sorted(k for k in want if os.path.exists(os.path.join(clips, k + ".mp3")))
    manifest = {"v": 1, "voice": a.voice, "clips": have}
    path = os.path.join(a.out, "manifest.json")
    old = None
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = f.read()
    new = json.dumps(manifest, separators=(",", ":")) + "\n"
    if new != old:
        fd, tmp = tempfile.mkstemp(dir=a.out)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(new)
        os.replace(tmp, path)
    print(f"manifest: {len(have)} of {len(want)} sentences have a clip")
    if os.environ.get("GITHUB_OUTPUT"):  # lets the workflow say whether another run is needed
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"left={len(want) - len(have)}\n")


if __name__ == "__main__":
    main()
