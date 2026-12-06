---
title: Turning off a work-sharing setting made no difference in the typical run, but the only two slow runs had it on
description: The program that runs the AI model on my phone had a setting for sharing out its work, on by default. With it on and off, six runs each, the typical speed was the same. The two slowest runs both had it on, and six runs is too few to say that is why.
pubDate: 2026-12-06
type: note
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f77
  - docs/decisions.md#d38
  - research/p2/openmp/README.md#result
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. It is built on llama.cpp, a free, open-source program that does the work of running the model. When that program runs a model on the phone's main processor, it splits the work into parts and hands them to the processor's cores, the several small processors inside it that can work at the same time. There are two ways to do that sharing-out. Llama Bro had been using one that was switched on by default, called OpenMP, without my having chosen it. I measured the speed with it on and off, and the result is a small lesson in how much to read into a few runs.

## What I measured

I built the program twice from the same code. The only difference was that setting. On a OnePlus 13 I ran Qwen3.5 4B on the main processor, asked it to summarise a passage of about 2.2 thousand pieces of words, and cut its answer off at 128 pieces. A piece is roughly a word or part of one. Each build was started fresh for every run, the two builds took turns, and before each run I checked the phone was not running hot. Six runs each.

A model does two jobs, so there are two speeds. First it reads what you gave it. Then it writes the answer.

| | Reading, pieces a second | Writing the answer, pieces a second |
| --- | --: | --: |
| Setting on, middle run | 41.7 | 10.6 |
| Setting off, middle run | 40.7 | 10.4 |

These are the middle values of six runs, the typical run. The gaps are small enough to be the ordinary wobble from one run to the next.

## The two slow runs

The slowest and fastest runs tell a different story.

- **Setting on:** answers were written at between 6.1 and 11.4 pieces a second. Two runs were slow: 6.1 and 6.9. In one of them, reading was slow too, at 26.9 pieces a second.
- **Setting off:** answers were written at between 9.2 and 11.3 pieces a second. None went below 9.2.

Both slow runs had the setting on. Two runs in six is not enough to say the setting caused them, and my notes give no cause for either.

## What I did

I turned it off, for reasons that do not depend on the slow runs:

- The version of llama.cpp I had been comparing Llama Bro's speed against was built with the setting off, using llama.cpp's own ready-made build settings for Snapdragon phones. Turning it off means both sides of those comparisons are built the same way.
- It removes one file, 0.97 MB, from what every app using Llama Bro has to include.

The slow runs are noted in [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d38), but not as proof. The speed comparisons I had already made on the main processor still hold for the typical run.

## What this does and does not show

The typical speed was the same either way, over six runs each.

The two slow runs are a hint, not a finding. One phone, one model, one length of text, and the raw output of each run was not kept. I would not call the setting a cause on this evidence, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f77) says the same.

## The details, for engineers

The note above is complete without this section.

- **Switch:** `GGML_OPENMP`. The SDK's `CMakeLists.txt` left it at llama.cpp's default, on, so `libggml-base.so` needed `libomp.so`. Upstream's Snapdragon preset turns it off, and that preset built every `llama-server` the phone measurements were compared against. With it off, ggml uses its own thread pool.
- **Runs:** both builds from `build-device-tools.sh`, differing only in `-DGGML_OPENMP`. Prefill medians 41.7 (range 26.9 to 49.0) on against 40.7 (32.5 to 43.6) off. Decode medians 10.6 (6.1 to 11.4) on against 10.4 (9.2 to 11.3) off. Thermal status 2 or lower before each load, arms alternating, a fresh load per arm, 128 greedy tokens, one phone.
- **Now:** `check-aar.sh` fails if `libomp.so` comes back into the AAR.
