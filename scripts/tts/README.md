# Natural audio with Kokoro

The play buttons use recorded clips made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M),
a free, open-source voice (Apache 2.0, fine to use on a public site). A sentence without a clip
still plays, with the device's own voice, so nothing breaks while clips are missing.

- Clips: `public/audio/c/<key>.mp3`, one per phrase, example and similar phrase.
- List of clips: `public/audio/manifest.json`. The site reads it to know which sentences have a clip.
- A clip's name is a hash of the voice and the sentence (`src/lib/audio.js`, `generate.py`).
  Editing a sentence gives it a new name, so its old recording is never played for new words.

## Record on GitHub (easiest, free)

1. GitHub → **Actions** → **Record audio** → **Run workflow**. Choose a voice or keep `af_heart`.
2. It reads the live dictionary (`/phrases.json`), records only sentences without a clip, and pushes
   them to a new branch `audio/<number>`. About 50 clips a minute; a run records for at most
   100 minutes, then pushes what it has.
3. If the run's summary says sentences are still left, run it again. Each run reuses the clips on
   `audio/*` branches that aren't merged yet, so nothing is recorded twice, and the newest branch
   holds them all: merge only the last one.
4. Open the link in the run's summary and merge the pull request. Vercel redeploys with the clips.

Run it again after adding or editing phrases in Supabase.

## Record on your computer

Needs Python 3.10–3.12, `ffmpeg` and `espeak-ng`.

```bash
pip install -r scripts/tts/requirements.txt
python scripts/tts/generate.py --prune
```

Then commit `public/audio` and push.

## Voices

American: `af_heart` (default), `af_bella`, `am_michael`, `am_fenrir`. British: `bf_emma`,
`bm_george`. Changing the voice records everything again, and `--prune` removes the old clips.

Other options: `--speed 0.95` (default), `--limit 20` (try a few first), `--max-minutes 100` (stop
recording after that long and save what is done), `--engine test` (beeps,
for testing without the voice model), `--keys` (print each sentence's clip name).
