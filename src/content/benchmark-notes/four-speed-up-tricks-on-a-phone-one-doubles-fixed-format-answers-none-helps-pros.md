---
sources:
  - docs/research/findings.md#f73
  - docs/decisions.md#d36
  - research/pf/draft-models/results.md
  - research/pf/draft-models/README.md#method
derived:
  - { value: "4", from: "885 / 222" }
  - { value: "270", from: "3737 - 3468" }
asides: []
---

## How to read this report

A model writes its reply one piece of a word at a time (a token). Guessing ahead is a way to go faster: something cheaper guesses the next few pieces, and the model checks them all in one step. Right guesses save time and wrong ones waste it. [The report on the built-in guesser](/benchmarks/guessing-ahead-speeds-up-fixed-format-answers-by-half-on-the-phone-s-ai-chip-and/) explains this in full, with three rounds per setting.

This report puts that built-in guesser (MTP) next to three others, DFlash, EAGLE-3 and DSpark, which each need a separate helper file of 685, 259 and 696 MB. Same model, Qwen3.5 4B, on one OnePlus 13 running [Llama Bro](/projects/llama-bro/), my project for running open models on Android. Each way ran on the phone's AI chip (the NPU) and its main chip (the CPU), writing ordinary prose and writing JSON, the fixed format apps use to pass data around. Speeds are in pieces a second, so bigger is faster. This was a separate run from the other report, so its figures for the built-in guesser differ slightly.

## What the numbers say

**DFlash wins, and only for JSON on the AI chip.** It writes JSON at 32.6 to 36.0 pieces a second, against 14.6 to 14.9 with guessing off and 21.9 to 22.3 with the built-in guesser: 2.3 times as fast as off and 1.5 times as fast as the built-in one. 225 of its 435 guesses were right.

**For prose, none of them helps.** DFlash writes prose at 10.0 to 11.6, against 14.9 to 15.2 with guessing off.

**EAGLE-3 and DSpark lose everywhere.** On the AI chip EAGLE-3 is slower than off for every kind of answer (9.6 to 11.8), and it cuts reading speed from 885 to 222 pieces a second, so a long question takes about 4 times as long to read. DSpark is slower still (6.2 to 9.4). The only helper files for these two come from the community, not from the methods' authors; a better-trained one could be tested the same way.

**On the main chip, every helper file is slower than off.** DFlash writes JSON at 8.2 against 10.0, and prose about four times slower.

**The price is memory.** With DFlash loaded on the AI chip, the phone's free memory drops by 6.3 to 6.4 GB, against 3.3 to 3.5 with guessing off: about 2.9 GB more, much more than the helper file itself. That is room an app could otherwise use for a longer conversation. The built-in guesser costs about 270 MB.

## What this means

- **DFlash suits apps that mostly ask for data, on the AI chip, with about 3 GB to spare.** A chat app gains nothing. So in Llama Bro, DFlash is something an app has to ask for and is never switched on by itself, and EAGLE-3 and DSpark are left out.
- **Every guesser changed the wording slightly.** On the AI chip, all of them, the built-in one included, wrote a slightly different reply from guessing off at the same two places, and DFlash's replies matched the built-in guesser's exactly. So the change comes from the checking step, not from the helper.

## Limits of this report

One phone, one model, one prompt for each kind of answer. A second round on the AI chip, in reverse order, is recorded only for guessing off, the built-in guesser and DFlash; the main chip ran once. So a gap of a few tenths of a piece a second means nothing. Every JSON reply was cut off at the 256-piece limit, so these are short answers. The graphics chip was not measured.
