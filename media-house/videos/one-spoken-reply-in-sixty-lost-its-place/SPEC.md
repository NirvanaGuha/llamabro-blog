# SPEC: One spoken reply in sixty lost its place

Post: `src/content/posts/one-spoken-reply-in-sixty-lost-its-place.md` (line numbers below are lines of that file).
Storyline and look are fixed by `media-house/video-style.md`.

```text
GOAL:    A muted viewer learns that 1 captioned reply in 60 from LFM3-Omni-2B loses its place, and that a
         two-rule guard cuts the worst traced one from 145 s to 34.4 s. They want the write-up.
OUTPUT:  HyperFrames, 1080 x 1920, 30 fps, silent (video-style.md: silent by default)
TIME:    29 s x 30 = 870 frames (ceiling: video.maxSeconds = 40)
LOOK:    ground #0b0b0c; ink #d5d5d9; quiet ink #98989d; hairline #242426; surface #161618.
         One accent per frame: the violet #7b44f6 to orange #f7883f line (key number, winning bar, or logo).
         Amber #fdb969 as a flat dot colour for the 6 runaways.
         Claim face: Source Serif 4 500, 118 px hook / 76 px reason / 80 px last card, tracking -1.5%.
         Labels, units, numbers: Figtree 500 and 600, 30 to 44 px labels, 64 to 132 px numbers. Nothing under 30 px.
         Medium: glass. Panels of 28 px radius (pills fully round), surface fill at 30% opacity, 1 px rim with
         white at 22% along the top fading to 5%, over two soft glows (violet left, orange right) that sit
         behind the lower half only. No CSS blur filters.
         Column: left edge 120 px, 768 px wide down to y = 840, 660 px wide below that (platform safe area).
         All copy between y = 288 and y = 1248.
OBJECTS: 600 dots, one per reply (30 x 20); a bar per run of seed 111, drawn to one scale (768 px = 145 s);
         the llama mark (path from src/components/Mark.astro), 88 px top left, 200 px on the last card.
MOTION:  enter: rise 24 px + fade, 0.4 s (12 frames), power3.out. Bars: 1.0 s (30 frames), power2.out, then hold.
         Count-up: 0.8 s (24 frames), power2.out. Beat changes: 0.3 s cross-fade (9 frames). No bounce.
SHOTS:   see the table.
BANNED:  background wash of the gradient; blur filters; bounce; spins; zoom blur; glitch; breathing loops;
         titles that drift after landing; "like and subscribe"; any number not in the post.
QA:      t = 0 (hook already on screen), 3, 10.5, 12.6, 17, 23, 28.
```

## Beats

| # | Scene | Start | End | On screen | Motion (seconds into the scene) |
|---|---|---|---|---|---|
| 1 | `hook` | 0.0 | 5.0 | Serif claim "One spoken reply in sixty lost its place." present at frame 0. Then a pill "LFM3-Omni-2B · captioned voice mode", then the symptom line "Its text ends. The audio turns to near-silence and noise." | Pill rises at 0.4, symptom at 0.9, then a reading hold |
| 2 | `count` | 4.7 | 11.5 | "600 seeded replies" and the conditions. 600 dots. 10 light up: 6 amber, 4 white. "10" counts up in the gradient, "lost their place". Legend: "6 played on until the context was full" / "4 ended by themselves" | Dots at 0.5, 10 light at 1.5, count 1.5 to 2.3, legend 3.0 and 3.7 |
| 3 | `bars` | 11.2 | 19.7 | "Seed 111, a runaway". Two bars on one scale: "145 s without the guard" (grey, 768 px), "34.4 s with the guard" (gradient, 182 px). Then a glass panel: "Across all 600 replies the guard stops all 10 failures and no clean reply." | Bar 1 grows 0.8 to 1.8, bar 2 2.2 to 3.2, panel at 3.5, then a reading hold |
| 4 | `reason` | 19.4 | 25.4 | Serif: "The model's confidence gave no warning. The audio did." (last sentence in the gradient). Then "After the text ends, the guard stops the speech at" and two glass panels: "3 s of near-silence" / "or more than 5 frames per text token, plus 13" | Second sentence at 0.9, rules at 1.6, 1.9, 2.2 |
| 5 | `card` | 25.1 | 29.0 | Large mark, the post's title, "Suhel Chakraborty", the address | Mark, title, address rise at 0.3, 0.5, 0.9; holds 3 s |

Scenes overlap by 0.3 s: that is the cross-fade.

A full-length `backdrop` scene holds the glows and the small corner mark; the corner mark fades at 25.1 s as the large one arrives.

## Every number, and its line in the post

| On screen | Post line | Post text |
|---|---|---|
| "One spoken reply in sixty" | 2 (title), 46 | "That is about 1.6%, or one reply in sixty" |
| LFM3-Omni-2B, captioned | 24, 30 | "let it answer with captions", "runs LFM3-Omni-2B" |
| text ends, near-silence and noise | 32 | "the audio turns to near-silence with bursts of noise" |
| 600 seeded replies; 10 lost their place | 46 | "In all, 10 of 600 lost their place" |
| Q4_K_M, upstream llama-server, a Mac's CPU | 46 | "On a Mac's CPU, with upstream's `llama-server` and LFM3-Omni-2B at Q4_K_M" |
| 6 played on until the context was full | 3 (description), 32, 48 | "6 of those played on until the context was full"; "6 of the ten were that" |
| 4 ended by themselves | 48 | "The other 4 lost their place and then ended by themselves" |
| Seed 111, a runaway | 34 | "In seed 111, a runaway" |
| 145 s without the guard; 34.4 s with it | 58 | "Seed 111 would have played 145 s of audio. The guard ends it at 34.4 s." |
| all 600, all 10 failures, no clean reply | 58 | "Across all 600 the guard stops all 10 failures and no clean reply." |
| confidence gave no warning; the audio did | 50, 52 | "gave no warning"; "The audio did." |
| 3 s of near-silence | 56 | "It ends the speech at 3 s of near-silence" |
| more than 5 frames per text token, plus 13 | 56 | "more than 5 frames per text token plus 13" |

Bar scale: 768 px for 145 s, so 34.4 s is 34.4 / 145 x 768 = 182.2 px. Both bars share the scale.
The 10 lit dots are the last ten of the grid. They are a count, not seed positions: the post does not list which seeds failed.
