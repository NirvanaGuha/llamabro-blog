---
title: My phone had memory for a conversation of 67,072 word pieces. Why the app stops at 16,384
description: Left to use all the free memory, the AI chat on my phone would have set aside room for a very long conversation. The app now stops at a set length. Here are the reasons on record, and what a long conversation costs in waiting.
pubDate: 2026-12-06
type: note
tags: [memory, Llama Bro]
sources:
  - docs/research/findings.md#f66
  - docs/decisions.md#d34
  - research/p2/fit-memory/README.md
  - research/p2/fit-memory/results.md
  - sdk/README.md#context-size
  - docs/decisions.md#d57
  - docs/decisions.md#d45
derived:
  - { value: "11", from: "32 * 1000 / 48 / 60" }
  - { value: "15", from: "32 * 1024 / 37 / 60" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. One setting in it decides how long a conversation the model can hold in mind at once. Leave that setting on automatic and the app has to choose a length. This note is about why it does not simply pick the longest one the phone could hold.

## What "as much as fits" turned out to be

A model reads and writes in small pieces, each roughly a word or part of one. These are called tokens. The conversation length is counted in them.

Before the app had an upper limit, it picked the largest length whose memory it judged the phone had free. For the 4-billion-number model I tested, Qwen3.5 4B, on my OnePlus 13, it picked 53,760 tokens when running on the phone's main chip (the CPU). On the graphics chip (the GPU) it picked 67,072. That was with a cautious reading of the free memory; the way the app reads it now, it would have picked more.

That is a lot of conversation. On the graphics chip and the phone's AI chip (the NPU), the memory for all of it is set aside the moment the model loads, so it is spent whether or not anyone ever has a chat that long. On the main chip it is taken as the conversation grows.

## What it costs to fill that space

Memory is not the only price. Before the model can answer, it has to read everything in the conversation so far, and a long conversation takes a long time to read.

For a conversation of 32K tokens (about 32 thousand), my research record gives two rough figures:

- On the AI chip, reading it takes about 40 seconds.
- On the main chip, it takes "about 10 minutes". The main chip read between 37 and 48 tokens a second.

Those two lines of the record do not quite agree. At 37 to 48 tokens a second, 32 thousand tokens take between 11 and 15 minutes, so the main chip's wait is more than ten minutes. The record has no notes on how either figure was timed, so take them as the rough size of the wait on one phone with one model: under a minute on the AI chip, more than ten minutes on the main chip.

## Where the app stops

The automatic choice now stops at 16,384 tokens, and never goes below 4,096. If even 4,096 does not fit, the model loads at 4,096 anyway and the app gets a warning that says how much memory was needed and how much was free. An app can choose instead to have the load fail.

The reasons the record gives for 16,384 are these:

- Popular tools that run models on your own device, and Apple's own on-device model, start at 4,096.
- Current models can spend 1 to 3 thousand tokens on a single turn when they think a problem through or look something up with a tool, so four times the usual starting length leaves room for a real conversation.
- For a 3-billion-number model, the memory for 16,384 tokens stays near 1.8 GB.

The wait for a very long conversation is not among those reasons. I am telling you about it because it is the other cost of having no upper limit, not because it settled the number.

An app that wants longer conversations, for long documents say, can set its own limit.

## The details, for engineers

The story above is complete without this section. In the SDK, `ContextSize.Auto` is the default, and `ContextSize.UpTo(n)` applies the same fit with your own ceiling:

```kotlin
llama.loadModel(ModelSource.file(path))                                          // ContextSize.Auto
llama.loadModel(ModelSource.file(path)) { contextSize = ContextSize.UpTo(65536) } // Auto, with your ceiling
llama.loadModel(ModelSource.file(path)) { contextSize = ContextSize.Fixed(8192) } // exactly this
```

With the cap in place, the CPU, the GPU and the NPU all loaded 16,384 tokens for this model. The budget is the kernel's `MemAvailable`, less Android's low-memory threshold, the prompt cache, an image encoder's file and a reserve (`memoryReserveMib`, 512 MiB by default). The uncapped 53,760 and 67,072 were picked with `ActivityManager.availMem` as the budget, which on this OnePlus build reads gigabytes below `MemAvailable`. When even 4096 tokens do not fit, `MemoryCheck.Warn` (the default) loads at 4096 and fills `loadReport.memoryWarning`; `MemoryCheck.Refuse` fails with `ModelLoadFailed(InsufficientMemory)`. `loadReport.contextSize` and `contextReason` say what was picked and why. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f66) has the memory measurements, and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d34) has the ceiling.
