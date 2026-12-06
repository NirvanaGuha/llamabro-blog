---
title: After an AI model on the phone's AI chip is closed, about 2 GB of memory stays taken for another second
description: I closed an AI model running on the phone's AI chip and watched the phone's memory. About 2 GB came back only a second later, and with a newer version of the software the app's own memory figure had stopped showing the model at all.
pubDate: 2026-12-06
type: note
tags: [memory, NPU, Llama Bro]
sources:
  - docs/research/findings.md#f124
  - sdk/README.md#loading
derived:
  - { value: "2,111", from: "8149 - 6038" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. A model has to sit in the phone's memory while it runs, and an app that wants to load the next model needs to know how much memory is free. I found two things about measuring that, when the model runs on the phone's AI chip (the NPU, the chip built for this work).

## The app's own memory figure stopped showing the model

Android can tell you how much memory one app is using. The figure is called PSS. I loaded Qwen3.5 4B, a model with four billion numbers in it, on the AI chip, with two versions of llama.cpp, the free, open-source program that does the work of running the model. Llama Bro is built on it, but for this I ran llama.cpp's own server program on its own.

With the older version (build b12052), the app's figure read 607 MiB. With the newer one (build b12352), it read 76 MiB. (A MiB is a unit of memory a little larger than a megabyte.)

The model did not get smaller. The phone's free memory fell by about the same amount both times: 3,189 MiB with the older version and 3,023 MiB with the newer. In the newer version the model's numbers sit in memory that belongs to the AI chip, and Android does not count that against the app.

So for a model on the AI chip, the app's own figure no longer says what the model costs. The phone's overall used memory does. My tests now read that instead.

## Closing the model does not free the memory at once

I closed the model with `closeAndJoin()`, the call that waits until the model is closed. Then I read the phone's used memory every second.

- Before loading the model: 6,145 MiB.
- Right after the call returned: 8,149 MiB.
- One second later: 6,038 MiB, and flat for the next 29 seconds.

```sketch
kind: bars
alt: Used memory was 6,145 MiB before the model loaded, 8,149 MiB right after it was closed, and 6,038 MiB a second later.
caption: Qwen3.5 4B on the phone's AI chip, used memory of the whole phone, in MiB.
unit: MiB
bars:
  - { label: Before loading, value: 6145, tone: soft }
  - { label: Right after close, value: 8149, tone: warm }
  - { label: One second later, value: 6038, tone: soft }
```

That is 2,111 MiB, about 2 GB, still taken for about a second after the call said it was done. The memory then came back by itself, a little below where it began. It is not a leak. It is also a different thing from the time [closing an AI model on Android gave back none of its memory](/blog/closing-an-ai-model-on-android-gave-back-none-of-its-memory/): there the app kept the memory until one extra line made it hand it back, and here nothing needs to be done but wait.

When one test ran straight after another, the earlier model's 2.2 GB was still out when the next one started.

## Why it matters

An app that loads the next model at once would see about 2 GB less free memory than there really is. Llama Bro picks how much of a conversation a model can hold from the memory that is free, and it checks that a model fits before loading it. In that second, both could choose a smaller size than the phone could manage. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f124) has the details.

Whether `closeAndJoin()` should wait for the memory to settle on the AI chip is still open.

## What I did not test

This is one model, Qwen3.5 4B, on the AI chip, and the readings after closing come from the phone's overall used memory, sampled once a second, so I cannot say more exactly when within that second the memory came back. I did not measure the other chips here.
