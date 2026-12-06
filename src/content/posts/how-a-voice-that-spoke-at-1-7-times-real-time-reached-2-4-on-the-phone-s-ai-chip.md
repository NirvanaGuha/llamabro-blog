---
title: Three fixes made my phone's AI voice about 40% faster
description: Llama Bro can make an AI model speak out loud on a phone. Timing each tiny slice of speech found three hidden delays on the phone's AI chip, and removing them took speech from 1.7 times playback speed to between 2.3 and 2.4. It cost more heat, not more battery.
pubDate: 2026-12-06
type: breakdown
tags: [voice, NPU, benchmarking]
sources:
  - docs/research/findings.md#f156
  - docs/research/findings.md#f165
  - docs/decisions.md#d86
  - docs/decisions.md#d90
  - docs/decisions.md#d65
  - research/ph/speech-output/stages-2026-11-17.md#where-a-speech-frames-time-goes-and-what-makes-the-npu-fast-2026-11-17
  - research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame
  - research/ph/speech-output/stages-2026-11-17.md#power-and-heat-over-sustained-speech-adb-over-wi-fi-on-battery
  - research/ph/speech-output/stages-2026-11-17.md#why-polling-helps-and-the-alternatives-2026-11-17-adb-over-wi-fi
derived:
  - { value: "40", from: "((2.31 + 2.40) / 2 - 1.68) / 1.68 * 100" }
  - { value: "38", from: "(2.31 - 1.68) / 1.68 * 100" }
  - { value: "43", from: "(2.40 - 1.68) / 1.68 * 100" }
  - { value: "12", from: "19.8 / 1.68" }
  - { value: "8", from: "19.8 / 2.40" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing a model can do there is speak: you give it some text and the phone says it aloud. This post is about how fast the phone can do that, and why the first version that used the phone's AI chip was slower than it should have been.

Speed here is measured against playback. A speed of 1 means that making one second of speech takes one second. If it is below 1, the phone cannot keep up with its own voice. The split setup I started from managed 1.68. With three fixes, the AI chip on its own managed 2.31 in the build I used for timing and 2.40 with the phone's real tools, on the same phone. That is 38% to 43% faster, about 40%.

## The short version

- A phone has a main processor and a separate chip built for AI, called the NPU. Moving all of the speech onto the AI chip should have been the fast way. At first it was slower than splitting the work.
- Timing each tiny slice of speech found three causes: one step the AI chip could not do, so the work kept hopping to the main processor and back; the main processor falling asleep between jobs and then running 3 to 4 times slower; and a piece of work done for every slice and then thrown away.
- Fixing all three made the AI chip alone about 40% faster than the split, and the 19.8 seconds of speech took a little over 8 seconds to make instead of about 12.
- The fastest setting costs heat, not battery: the AI chip ran at 90 °C instead of 79 °C. One phone, one sentence, one voice.

## What was measured

The model is LFM3-Omni-2B, a small one from a company called Liquid AI that can both listen and speak. I gave it one 55-word text and a fixed random seed (a number that makes the model give the same answer every time), so every run produced the same 19.8 seconds of speech. All of this is on a OnePlus 13. Between runs I let the phone cool, so that a hot phone slowing itself down would not spoil a result.

The model makes speech in slices of 80 milliseconds. For each slice it does a few jobs in a row. The biggest decides the next piece of the sound. A second stage, which the model calls the depthformer, adds detail to it. A third turns the result into real audio. To find where the time went, I added a stopwatch around each job, per slice.

I tried the obvious thing first: put everything on the AI chip. It ran at 1.34 times playback speed. The split, where the AI chip does the main job and the phone's main processor does the rest, was already at 1.68. The "faster" setup was slower.

```sketch
kind: bars
alt: Speech speed against playback, from 1.34 for the first all-AI-chip attempt, to 2.37 after three fixes and one small extra, compared with 1.68 for the split setup.
caption: Speed of the same 55-word speech on a OnePlus 13, as times playback speed. Each bar adds a fix to the one above it.
unit: x
bars:
  - { label: Split setup, value: 1.68, tone: soft }
  - { label: AI chip alone at first, value: 1.34 }
  - { label: Plus no hop to the main processor, value: 1.55 }
  - { label: Plus main processor kept awake, value: 2.04 }
  - { label: Plus no thrown-away work, value: 2.31 }
  - { label: Plus a small extra switch, value: 2.37, tone: warm }
```

## Cause one: a step the AI chip cannot do

In the depthformer, one small step writes out a list of position numbers. The AI chip has no way to do that step. So in every pass, the work went to the AI chip, stopped, went over to the main processor for this one step, and came back. That is a round trip, and the speech needed several of them for every slice.

The fix was to stop asking the chip to make the list. I hand it the list ready-made, as an input. I also changed how another table of numbers is read, so that every step that uses it can stay on the chip. The result is that nothing in the speech work runs on the main processor any more.

The depthformer's time per slice fell from 30.3 to 15.8 milliseconds. That is faster than the main processor does it alone, at 19.3. An earlier attempt at the same problem could not get there: part of its work still had to run on the main processor, so the hop stayed.

## Cause two: the main processor falls asleep

This one I did not expect. With all the heavy work on the AI chip, the main processor spends most of its time waiting for the chip to answer. Phones save power by letting a processor that is not busy rest. And what the main processor still has to do around each wait then ran 3 to 4 times slower. Choosing the next sound, setting up the next job and the audio step all got slower, even though they had not changed.

The fix is a setting in llama.cpp, the free, open-source program that does the work of running the model, which Llama Bro is built on. It is called polling. Instead of sleeping until the chip answers, the main processor keeps asking it, over and over, and so never goes idle. That took the speed from 1.55 to 2.04 times playback.

I tried gentler versions: check, nap for a very short time, check again. They did much less, between 1.80 and 1.87 times, against 2.34 for plain polling in that test. Even a nap of 50 microseconds, a fraction of the time an eye takes to blink, left the following work slow. So what helps is that the processor never goes idle, not that it wakes sooner. Why exactly, I did not prove. My best guess is the deep sleep states a processor drops into. A clock-speed explanation did not hold up when I measured the clock directly.

## Cause three: work done and thrown away

At the end of the model's main job, there is a step that picks the next word of text. It is a big step. While the phone is speaking, though, only the sound matters: the text it picks is ignored. Every slice of speech did that work and discarded it.

Skipping it saved 4.1 milliseconds per slice, and the audio did not change at all, to the last byte. Later, when I moved the project to a newer version of llama.cpp, the same skip saved 4.5 milliseconds per slice, and again the audio came out identical.

## Putting them together

With all three, speech ran at 2.31 times playback, and 2.36 to 2.38 with one more small switch, which makes the AI chip's sums slightly different, so the sound is no longer identical byte for byte to the version without it. The AI chip's sound was never identical to the split's either, because the two chips do their sums differently. I listened to all three and could not hear a loss. That was one text, one voice and one take of each, so read it as no loss, not as an improvement.

For that 19.8-second clip, that is a little over 8 seconds of waiting instead of about 12.

Here is where the time goes now, for each 80-millisecond slice, which takes about 33.5 milliseconds to make.

```sketch
kind: stack
alt: "Each 80-millisecond slice of speech now takes about 33.5 milliseconds to make, split into 20.3 for the main job, 10 for the depthformer and 3.1 for the audio step."
caption: Time per slice of speech on the AI chip with all fixes, in milliseconds.
unit: ms
parts:
  - { label: Main job, value: 20.3, tone: warm }
  - { label: Depthformer, value: 10, tone: cool }
  - { label: Audio step, value: 3.1, tone: soft }
```

## What it costs

Polling is the part with a price. While the main processor keeps asking, it never rests. Over 210 seconds of speech on battery, the polling setup drew 4.44 watts, against 3.50 without. But it finished sooner, so the energy for each second of speech came out the same: 1.74 joules above the phone's idle draw, against 1.73. The split setup, with the thrown-away work also skipped, used 2.28 joules for each second of speech, so the AI chip with polling used about 24% less.

What it does cost is heat. The AI chip reached 90 °C with polling and 79 °C without. Neither run slowed itself down because of the heat. Those are single runs on one phone, and differences under about 10% are inside the noise. Polling also made normal text chat 4% to 7% faster, which is the one piece of this that is useful today.

## What I have not shipped

I want to be plain about this. These were measurements of speech output that an app cannot use yet. For chat, the only thing the SDK currently ships, polling gave a small speed-up and a hotter chip, and I had not measured its energy for chat. So I put polling back to off, as llama.cpp has it, and moved my speech changes to llama.cpp to a side branch, to be picked up when the voice feature is built into the app ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90)).

Everything also ran from a program started from a shell, which gets every processor core and no limits. An app on the phone is scheduled differently, in the foreground and the background, and I have not measured that. Android has its own hints for keeping a core awake that an app can use, and I would try those next.

## The details, for engineers

The story above is complete without this section. These are the exact figures and names.

- **Setup.** LFM3-Omni-2B, Q4_K_M, `/tts` on the OnePlus 13, 55 words, seed 42, about 248 frames of 80 ms, one llama-server per configuration, phone cooled to thermal status 0 first. The full table is in [the stage timings](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame).
- **Cause one.** The depthformer's positions come from `ARANGE`, which the Hexagon backend does not support. The speech graph went NPU to CPU to NPU in every pass. Passing the positions in as an input, with the graph change that reads each codebook's row from the 3-D table (no flattened view), removed every CPU op. Depthformer 30.3 to 15.8 ms per frame, against 19.3 ms on the CPU. Patch 0005.
- **Cause two.** `GGML_HEXAGON_OPPOLL=1`. Without it, the text sample went from 0.7 to 2.6 ms, graph allocation from 0.8 to 2.9 ms and the codec's host side from 3.4 to 6.7 ms. With 50 to 1,000 µs naps between checks the speed was 1.80 to 1.87 times, blocking 1.75, spinning 2.34, about 6 waits per frame. The cores averaged 2,396 MHz with polling and 2,186 MHz without, too small to explain it.
- **Cause three.** The text head is 2048 by 128,000. Patch 0006 skips it, and the text sample, in speech-only frames. 4.1 ms per frame at b12352 and 4.5 ms at b12479 ([the re-check](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f165)), where it rides on an embeddings-only output instead.
- **The final configuration.** 2.36 to 2.38 times with flash attention on, which changes the arithmetic, so the audio is 19.92 s against 19.84 s. On the phone with the real device tools (patches 0001 to 0006, polling, no flash attention) it measured 2.40 times.
- **Power.** One run each, 151-word text, about 210 s of audio: polling 4.44 W, 2.31 times; no polling 3.50 W, 1.77 times; split with no text head 4.35 W, 1.72 times. The split reached thermal status 1.
- **Records.** [The finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f156) and [the decision that carried it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d86), later amended so that polling is off by default and patches 0005 to 0007 live on branch `voice/speech-npu` ([the amendment](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90)).

The code and the research notes are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
