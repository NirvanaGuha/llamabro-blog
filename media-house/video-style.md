# Video style

Every video the media house makes looks like the Llama Bro app: near-black, monochrome, one line of violet-to-orange,
and glass. The video producer reads this before it writes a frame.

## Format

- **Vertical, 1080×1920, 30 fps.** 20 to 40 seconds (the ceiling is `video.maxSeconds` in `config.json`).
- **Silent by default**, with every word on screen. Most people watch muted, and a silent clip needs no licensed music.
- One clip per post. It carries the post's single most surprising fact, not a summary of the post.
- Keep every word and number inside the vertical safe area HyperFrames checks.

## Look

| Token | Value |
|---|---|
| Canvas | `#0b0b0c` |
| Surface | `#161618` |
| Text | `#d5d5d9` |
| Quiet text | `#98989d` |
| Hairline | `#242426` |
| Violet | `#7b44f6` |
| Orange | `#f7883f` |
| Amber glow | `#fdb969` |

- **Type.** Source Serif 4 (weight 500) for the claim and for long lines. Figtree (500 and 600) for labels, units and
  names. Numbers are Figtree 600. The font files are in `node_modules/@fontsource/figtree/files/` and
  `node_modules/@fontsource/source-serif-4/files/` (the `latin` `.woff2` files): copy the weights you use into the
  video's `assets/fonts/` and declare them with `@font-face`.
- **Colour.** Monochrome. Apart from the small logo, the violet-to-orange gradient appears once per frame at most: the
  winning bar or the key number. Behind everything, one soft glow of violet and orange at low opacity (under 20%) in
  the lower half is the only background colour: it is what the glass shows. Never a full-frame gradient.
- **Glass.** Labels and chips sit on glass: a pill or a 28 px-radius panel, a surface fill at 15 to 35% opacity, a 1 px
  rim that is brightest along the top (white at 22%), over a soft violet and orange glow so the glass has colour to show.
  Draw it with gradients and borders; do not blur footage with CSS filters.
- **The logo.** The llama outline from `src/components/Mark.astro` (one SVG path), filled with the gradient. It appears
  small in a corner throughout and larger on the last card. Never redrawn, never animated apart.

## Structure

1. **0 to 2 s: the hook, already on screen at frame 0.** The surprising number or the symptom, in serif, large.
   Not a title card, not the logo, not black.
2. **The evidence, one beat every 2 to 4 seconds.** Bars that grow to their measured values, a number that counts up,
   a line of the model's wrong output typed out. Label everything: what was measured, on what phone, in what unit.
3. **The reason, in one line.**
4. **The last card, 3 seconds.** The post's title, the site's host name (from `npm run -s mh:publish -- url <slug>`),
   the logo. No "like and subscribe".

## Motion

- Things arrive by rising 24 px and fading in over 0.4 s, with an ease that settles (`power3.out`). Nothing bounces
  except glass under a "press", which swells to 1.05 and returns.
- Bars and numbers grow over 0.8 to 1.2 s and then hold at least a second, long enough to read.
- Cuts between beats are a quick cross-fade (scenes overlapping by 0.3 s) or a push upward. No spins, no zoom blur,
  no glitch.
- The platform's own buttons cover the lower third of a vertical clip, so content sits in the upper two thirds. Fill
  that space: large type, and one idea per beat.

## Truth

- Every number on screen is in the post, and so in the post's cited sources. Bars are drawn to scale; if two values are
  too far apart to share a scale, say so on screen ("not to scale") or use two charts.
- Name the device and the model wherever a measurement is shown.
- A picture of a count (ten dots lit in six hundred) shows how many, not which: say so in `SPEC.md` if the post does
  not give positions.
- The scaffold loads its animation library from a CDN, so rendering needs a network connection.
- No screenshots of other people's apps, no stock footage, no generated faces or voices.
