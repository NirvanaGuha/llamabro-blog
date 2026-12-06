---
title: A helper model that guesses the next words sped up one kind of answer and needed 2.9 GB more memory
description: On my phone, letting a second, smaller AI model guess ahead made one kind of answer 2.3 times faster, made ordinary writing slower, and took 2.9 GB more memory. A speed feature should come with its memory price, and be offered only to apps that can pay it.
pubDate: 2026-12-06
type: opinion
tags: [speculative decoding, NPU, memory, Llama Bro]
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

The feature is a way of guessing ahead. A model normally writes one small piece of text at a time, called a token, roughly a word or part of one, and each piece takes a full round of the model's work. In this kind of guessing ahead, a second, smaller model, a helper, proposes the next several pieces, and the main model checks all of them in one round. Right guesses are kept, so the answer arrives sooner. The helper I tested is called DFlash. I [wrote about other kinds of guessing before](/blog/letting-a-phone-s-ai-guess-ahead-made-a-code-edit-about-nine-times-faster/), the kinds that need no second model.

## What it bought

I tested it on my OnePlus 13 with a model called Qwen3.5 4B, made of four billion numbers. The answers were 256 pieces long. On the phone's AI chip each setting was run twice; on its general-purpose chip, the CPU, once.

When the answer was in a strict format that programs read, called JSON, as an app asks for when its own code will read the answer, the helper made the phone write about 2.3 times faster than with guessing off. When the answer was ordinary prose, it was slower than not guessing at all. On the CPU it was slower for every kind of answer I tried. The speeds are in two reports: [guessing off against on](/benchmarks/guessing-ahead-speeds-up-fixed-format-answers-by-half-on-the-phone-s-ai-chip-and/), and [four ways of guessing ahead compared](/benchmarks/four-speed-up-tricks-on-a-phone-one-doubles-fixed-format-answers-none-helps-pros/).

So the speed-up is real, narrow, and comes with a way to make things worse.

## What it cost

The helper has to be downloaded and held in memory next to the main model. Its file is 685 MB. But the phone lost far more than that. After loading on the AI chip, the memory the phone had left to give dropped by 6.3 to 6.4 GB with the helper, against 3.3 to 3.5 GB with guessing off. That is about 2.9 GB more. On the CPU the extra was 1.5 GB. On the AI chip, loading took a second or two longer.

I also measured it from the app's side. Llama Bro has an automatic setting that decides how much of a conversation the model can hold at once, and it picks the biggest amount that fits in the memory the phone has free. On the same phone, right after the helper's test, it picked 16,384 pieces without the helper. With the helper, it worked out that it needed 6,060 MiB (a MiB is a unit of memory slightly bigger than a megabyte) to hold just 4,096 pieces, and the phone had 3,984 MiB free. The setting refused to load the model, and I think it was right to. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f90) shows that its estimate was within 4% of a real load on my computer, and that the main model's own memory grows when the helper is on, as well as the helper taking its share. The cost is in two places.

That is the part a speed chart leaves out. The memory was not free for the app. It came out of room that the conversation would otherwise have had.

## What I decided

The helper will be opt-in: an app gets it only by asking for it by name, and it will never be switched on automatically. It waits until Llama Bro can download the helper's file next to the main model, and its memory counts against the budget that the automatic setting works from. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d36) says it fits an app that needs JSON from the AI chip and can spare about 3 GB. I left out two other helper models I tried, because they were slower than guessing off in every case with the files that exist.

## The best objection

Phones have a lot of memory now, so why not turn it on and let the app have 2.9 GB?

Because the phone is not the app's alone. My phone, with its usual apps open, had 3,984 MiB free when I tried, and the helper needed 6,060 MiB. Another phone, with more apps open, or less memory to begin with, will have less. A faster mode that could make an app close in the middle of a chat, or that squeezes the room for a long conversation, has bought a speed number with the thing the reader came for. And where the answer is ordinary writing, the 2.9 GB buys a slower answer.

The objection is right about one thing. On a phone with the room, and for an app that mostly asks for JSON, the trade is good. That is why it will be on offer at all.

## What I did not test

One phone, one model, two rounds on the AI chip and one on the CPU. I did not measure the graphics chip. I did not measure battery. A better-trained helper might behave differently. The one lever on the memory cost that I know of is how many pieces the helper guesses at a time: fewer costs less.
