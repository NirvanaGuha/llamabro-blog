---
title: Closing an AI model without freezing the screen
description: Starting the AI engine and closing a model can both hold up the part of an app that draws the screen. I timed both on one phone, moved start-up out of the way, and checked that switching models never holds two in memory at once.
pubDate: 2026-12-06
type: note
tags: [Android, memory, Llama Bro]
sources:
  - docs/research/findings.md#f48
  - docs/research/findings.md#f40
  - docs/research/findings.md#f58
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. It comes as a library that other developers put inside their own apps. Every Android app has one line of work, called the main thread, that answers your taps and draws the screen. It does one thing at a time, so if anything keeps it busy for long, the screen freezes. So the question for a library like this is what it makes the main thread do.

## What I measured

Two jobs came up: starting the engine and closing a model.

Starting the engine means loading the library's own code and setting up the parts that will run the model. In a fresh process on my OnePlus 13, loading took 7.5 to 8.3 ms and the setup took 4.5 to 5.4 ms, about 13 ms in all. I had set a bar of 2 ms for work that is allowed to stay on the main thread. That is well over it, so none of this runs when the app asks for the library any more. It waits for the first time the app loads a model or asks which chips are available, and then does it once, on a separate line of work in the background.

Closing a model, while a reply is still appearing on the screen, took 1.8 to 2.0 ms on the main thread. Android has a debugging mode, called StrictMode, that flags work on the main thread that should not be there, and it flagged nothing. The model itself is shut down in the background.

## Closing is quick for the app, not for the memory

The call returns at once, but the model is not gone yet. If the app needs to know the memory is back before it carries on, it can call a second function, `closeAndJoin()`, that waits. While a reply was being written, waiting took 225 to 700 ms. Most of that is the model noticing that it was told to stop.

Whether that memory really comes back is [a story of its own](/blog/closing-an-ai-model-on-android-gave-back-none-of-its-memory/). Loading the next model waits for any close that has not finished. So switching from one model to another never has both in memory together. In the test, the figures are in MiB, a unit very close to a megabyte. The first model took 5,545 MiB and the second 4,335 MiB, and the highest the app reached was 5,545 MiB: the size of the bigger one, not the two added together.

Those memory figures are out of date. I have since changed how a model is loaded so that it keeps one copy of its file in memory rather than two, and the same switch now peaks at 3,443 MiB. [The notes have both](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f58). The point that holds is that the peak is one model, not two.

## What this does not show

Everything here was measured on one phone. The start-up timings come from three runs of a one-off test I did not keep, so they say nothing about a slower phone, where 13 ms could be more. The 2 ms bar was my own choice, not an Android rule.

## The details, for engineers

The story above is complete without this section.

- **Start-up:** `loadLibrary` took 8.26, 7.46 and 7.84 ms, and the runtime's own init 4.51, 5.38 and 5.16 ms, run alone three times on the OnePlus 13 (CPH2649, SM8750). `LlamaBro.getInstance` runs no native code now. The first `loadModel` or `devices()`, which is now `suspend`, starts the runtime on `Dispatchers.IO`. A configuration conflict is reported from that call as `LlamaBroException.InvalidRequest`, where `getInstance` used to throw `IllegalStateException`.
- **Why it changed:** [an earlier finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f40) records that `Model.close()` used to block, up to about 1 s while a streaming request noticed the cancel, and that start-up ran on the calling thread, usually the main one.
- **Close:** the test `closeOnMainThreadDoesNotBlock` measures 1.8 to 2.0 ms with StrictMode `detectAll` and no violations. `closeThenLoadNeverHoldsTwoModels` recorded the 5,545 MiB peak (A 5,545, B 4,335 MiB); with `--load-mode none` as the phone default, `LifecycleDeviceTest` gives 3,442 and 2,725 MiB and a switch peak of 3,443 MiB.

The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f48) has the rest.
