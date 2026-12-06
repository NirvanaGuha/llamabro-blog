---
title: Stopping an AI model while it loads saved 5 to 10 seconds, but not the "under a second" I had promised
description: On my phone, backing out of a model that was still loading took 0.4 to 1.8 seconds on the main chip and about a second on the AI chip, against 6 to 11 seconds to wait it out. The next load worked.
pubDate: 2026-12-06
type: note
tags: [memory, Android, NPU, Llama Bro]
sources:
  - docs/research/findings.md#f148
  - docs/research/findings.md#f145
  - docs/decisions.md#d67
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. Before you can chat, the app has to load the model: read the file into the phone's memory and get it ready. That takes seconds, and a person who opened the wrong model, or changed their mind, wants a Cancel button that works. This note is about how fast Cancel is.

## What I had promised

When I decided to make a load cancellable, I wrote down that leaving the screen would stop it "in well under a second" while the model file is being read. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d67) adds that this would not hold for every stage.

The loading is done by an open-source program Llama Bro is built on, llama.cpp. It can stop reading the file part-way if it is asked to, but the part of it Llama Bro runs never asks: each time it checks, it answers "carry on". [So a cancelled load used to run to its end](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f145) and was only then thrown away. The decision was a small change to that answer, so that a cancel stops the reading. Some stages, such as getting the model ready to answer and setting up the AI chip, have no way to be asked to stop at all, so a cancel that arrives during one of them waits for it to finish. The test below ran with the change in place.

## The test

I started loading a model with four billion numbers (Qwen3.5 4B, in its `Q4_K_M` compressed form) on my phone and had a small test program cancel it about a second later, as a Cancel button would. I timed how long it took from the cancel until the load had fully stopped. Then I loaded the same model in full, to check that the cancel had left nothing broken behind. I did this twice on the main chip, the CPU, and twice on the phone's AI chip, the NPU. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f148) has the setup.

| Chip | Time to cancel | The full load that followed |
| --- | --: | --: |
| CPU, first run | 418 ms | 11.3 s |
| CPU, second run | 1,816 ms | 9.8 s |
| NPU, first run | 970 ms | 5.9 s |
| NPU, second run | 971 ms | 6.8 s |

Waiting a load out takes 6 to 11 seconds, so cancelling saves 5 to 10 seconds. Every load that followed a cancel worked, so a cancelled load leaves nothing behind.

## What did not match the promise

Only the first CPU run came in well under a second. The second took 1,816 ms, and both NPU runs only just made it, at 970 and 971 ms: "well under a second" was optimistic.

I did not measure why. My guess for the second CPU run is that the file was already held in the phone's memory from the run before, so the reading was over within the second I waited. The cancel then landed in a stage that cannot be stopped. My guess for the NPU is that its steady one second is the chip's own set-up being taken down. I did not test either.

## What this means

Cancelling is worth adding, and it is safe. Show a person a wait of about one to two seconds, not an instant stop.

This is one phone, one model, two runs on each chip, with no chat in between. Where the time goes after a cancel is still unmeasured.
