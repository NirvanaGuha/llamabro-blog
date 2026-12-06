---
title: Starting an AI model on a phone's graphics chip takes about a minute the first time, then 16 seconds
description: The first time I started an AI model on my phone's graphics chip, it took over a minute. The next two starts took 15 to 17 seconds. Why the first one is slow, where the work it does is saved, and when the slow start comes back.
pubDate: 2026-12-06
type: note
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f65
  - docs/research/findings.md#f63
  - docs/research/findings.md#f71
  - docs/research/findings.md#f75
  - research/p2/opencl-speed/results.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio does on a computer. A phone has more than one chip that can run a model, and one of them is the graphics chip, the GPU. Before a model can answer anything, it has to be loaded: read from its file and made ready on the chip. On the graphics chip, the first load took more than a minute, and the ones after it took about a quarter of that. This note says how long, why, and when the long wait comes back.

## The wait

I loaded Qwen3.5 4B, a model of four billion numbers, on the graphics chip of a OnePlus 13, in a test app freshly installed on it. The first load took 65.6 seconds. Then I loaded it twice more, each time in a new start of the app. Those two loads took 16.7 and 15.2 seconds.

```sketch
kind: bars
alt: The first load on the graphics chip took 65.6 seconds. The next two took 16.7 and 15.2 seconds.
caption: Qwen3.5 4B on a OnePlus 13's graphics chip, in a freshly installed test app. Each later load was a new start of the app.
unit: seconds
bars:
  - { label: First load, value: 65.6, tone: warm }
  - { label: Second load, value: 16.7, tone: soft }
  - { label: Third load, value: 15.2, tone: soft }
```

An earlier test, with a command-line program rather than an app, showed the same thing: 58.9 seconds the first time, and 17.9 to 18.9 seconds after that. One phone, one model, so read it as what happened to me, not as a rule.

## Why the first one is slow

The program that runs the model is llama.cpp, a free, open-source program that Llama Bro is built on. To use the graphics chip, it brings a set of small programs that the chip runs. The first time, llama.cpp has to compile them: turn them into the chip's own code. That is where the minute goes, and llama.cpp saves the result as files so the next load can skip the work.

My first notes on this, from the command-line test, only called compiling the most likely cause. My later record, written after I found the saved files on the phone, states it as the cause.

The files go in the app's cache folder, the one Android sets aside for data an app can rebuild:

```text
cache/llama.cpp/cl-cache/*.clbin
```

They add up to 7.7 MB. Two things follow:

- **It happens once for each install.** Later loads find the files already there.
- **It happens again if Android clears the app's cache.** After that, the next load is a first load again.

Llama.cpp can be told to keep the files somewhere else, with a setting called `GGML_OPENCL_KERNEL_CACHE_DIR`. I left it where it is, because the cache folder is meant for exactly this kind of data.

## One thing the speed does not show

Fast is not the same as right. When I measured these loads, Qwen3.5 4B gave wrong answers on this phone's graphics chip: a row of eights for every question. I found the cause later, and Llama Bro now switches off the one calculation that went wrong. I wrote about that in [the graphics chip answering every question with a row of eights](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/).

## The details, for engineers

The story above is complete without this. The record is [F65](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f65).

- **What is cached.** ggml-opencl compiles its kernels and writes the binaries itself, in `ggml-opencl/cl-program-cache.cpp`, under the temp directory. In an Android app that directory is the app's cache directory. The earlier speed test's record called this the most likely cause; F65 states it, with the cache found on the phone (`run-as … find cache`).
- **Where.** `cache/llama.cpp/cl-cache/*.clbin`, 7.7 MB in all.
- **Moving it.** `GGML_OPENCL_KERNEL_CACHE_DIR`. The default stays.
- **The three loads** used the SDK's `DevicePolicy.Only(Gpu)` in a device test, each in a new process, on 2026-11-05.
- **The command-line run** used upstream llama-server with `-dev GPUOpenCL -ngl 99`, a 668-token prompt and three rounds, on a phone warming from heat status 1 to 3.
- **The wrong answers.** These loads predate the fix for the Q4_K cooperative-K DP4A kernel; the SDK now sets `GGML_OPENCL_COOPK_DP4A=0`.
