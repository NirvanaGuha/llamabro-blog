---
title: A faster mode that needs 2.9 GB more memory is not free
description: On my phone, one way of speeding up an AI model made one kind of answer 2.3 times faster, made ordinary writing slower, and needed 2.9 GB more memory. Speed features should come with their memory price, and be offered only to apps that can pay it.
pubDate: 2026-12-06
type: opinion
tags: [speculative decoding, NPU, memory, Llama Bro]
draft: true
sources:
  - docs/research/findings.md#f73
  - docs/research/findings.md#f90
  - docs/research/findings.md#f66
  - docs/decisions.md#d36
  - research/pf/draft-models/results.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. This post is about a speed feature I tested, and my claim is simple: a feature that makes a model faster has a price in memory, and the price belongs on the label. The feature should be offered only to apps that can spare it.

The feature is a way of guessing ahead. A model normally writes one small piece of text at a time, called a token, roughly a word or part of one, and each piece takes a full round of the model's work. In guessing ahead, a second, smaller model proposes the next several pieces, and the main model checks all of them in one round. Right guesses are kept, so the answer arrives sooner. The mode I tested is called DFlash. I [wrote about a different kind of guessing before](/blog/drafting-from-the-prompt-a-code-edit-at-156-tokens-a-second-instead-of-17-4/), the kind that needs no second model.

## What it bought

I tested it on my OnePlus 13, on the phone's AI chip, with a model called Qwen3.5 4B. The answers were 256 pieces long. Each setting was run twice.

When the answer was in a strict format that programs read, called JSON, as an app that calls tools would ask for, DFlash wrote 32.6 to 36.0 pieces a second. With guessing off, the same phone wrote 14.6 to 14.9. That is about 2.3 times faster, and a real gain.

When the answer was ordinary prose, DFlash was slower than not guessing at all: 10.0 to 11.6 a second against 14.9 to 15.2. On the phone's general-purpose chip, the CPU, it was slower than off for every kind of answer I tried. Its JSON speed there was 8.2 a second against 10.0.

So the speed-up is real, narrow, and comes with a way to make things worse.

## What it cost

The second model has to be downloaded and held in memory next to the main one. Its file is 685 MB. But the phone lost far more than that. After loading, the memory the phone had left to give dropped by 6.3 to 6.4 GB with DFlash, against 3.3 to 3.5 GB with guessing off. That is about 2.9 GB more. On the CPU the extra was 1.5 GB. Loading took one to two seconds longer.

I also measured it from the app's side. Llama Bro has an automatic setting that decides how much of a conversation the model can hold at once, and it picks the biggest amount that fits in the memory the phone has free. On the same phone, right after the DFlash run, it picked 16,384 pieces when the second model was not in use. With the second model, the setting needed 6,060 MiB (about the same as 6,060 MB) to hold just 4,096 pieces, and the phone had 3,984 MiB free. The setting refused to load the model, and I think it was right to. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f90) shows the projected figure was within 4% of a real load on my computer, and that the main model's own memory grows as well as the second model's. The memory is spent twice.

That is the part a speed chart leaves out. The memory was not free for the app. It came out of room that the conversation would otherwise have had.

## What I decided

DFlash is opt-in. It is never chosen automatically, and the second model's memory counts against the budget that the automatic setting works from. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d36) is that an app asks for it by name, and that this fits an app that needs JSON or tool calls from the AI chip and can spare about 3 GB. I left out two other guessing models I tried, because they were slower than guessing off in every case with the files that exist.

## The best objection

Phones have a lot of memory now, so why not turn it on and let the app have 2.9 GB?

Because the phone is not the app's alone. My phone, with its usual apps open, had 3,984 MiB free when I tried, and the mode needed 6,060 MiB. Another phone, with more apps open, or less memory to begin with, will have less. A faster mode that makes an app close in the middle of a chat, or that squeezes the room for a long conversation, has bought a speed number with the thing the reader came for. And where the answer is ordinary writing, the 2.9 GB buys a slower answer.

The objection is right about one thing. On a phone with the room, and for an app that mostly asks for JSON, the trade is good. That is why it is on offer at all.

## What I did not test

One phone, one model, two rounds on the AI chip and one on the CPU. I did not measure the graphics chip. I did not measure battery. A model with a better-trained second model might behave differently, and the memory cost per step of guessing is the one lever I know of: a smaller number of guessed pieces costs less.

Speed features should be shown with their memory bill, next to the speed. A speed number with no memory number beside it is half a measurement.
