# Review

- **Calls made.** The fact is the post's headline rate (10 of 600, one in sixty) with seed 111 as the contrast: 145 s
  of audio without the guard, 34.4 s with it. The storyline is the one in `media-house/video-style.md`, so no
  alternatives were written. Silent, as the style says.
- **Measured.** `check --json`: 0 errors in lint, runtime, layout, motion and contrast (17 of 17 text samples pass).
  The render is 1080x1920, 30 fps, 870 frames, 29.000 s, 2.4 MB (ffprobe).
- **Looked at.** Stills at 0, 3, 10.5, 12.6, 17, 23 and 28 s (`snapshots/`), and five decoded frames of the MP4.
  Nobody watched it at full speed.
- **Warnings kept.** `film_silent`: the style asks for silence. Two reading holds (`#hook-symptom`, `#bars-result`)
  carry `data-hold`, because the line needs the time to be read. Three `content_overlap` infos are the 0.3 s
  cross-fades between scenes.
- **Weakest shot.** The hook: after the symptom line lands at 0.9 s nothing moves until 4.7 s. A waveform that goes
  from speech to near-silence would show the symptom, but the post has no trace data to draw one from.
- **Not from the style.** The last card shows `github.com/whyisitworking/llama-bro`, the repo the post links to,
  because `config.json` has no site address. It is the `address` variable in `compositions/card.html`.
- The ten lit dots are the last ten of the grid: a count, not the positions of the failing seeds.
