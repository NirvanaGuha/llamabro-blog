---
title: A speed upgrade changed what the AI says on my phone, and speed was the reason
description: After I updated the program that runs the AI model, the same request gave a different story on the phone's AI chip. The settings that made it read nearly twice as fast are the ones that changed the words.
pubDate: 2026-12-06
type: opinion
tags: [testing, NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f218
  - docs/research/findings.md#f219
  - docs/decisions.md#d258
  - docs/decisions.md#d260
  - research/ph/hexagon2/results-2026-12-04.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. The models are run by a free, open-source program called llama.cpp, and I move Llama Bro to its newest version every so often, as I describe in [an earlier post](/blog/how-i-move-the-app-onto-a-newer-engine-and-check-that-nothing-broke/). This post is about the latest move, and a claim I now hold: a speed upgrade is a change in behaviour, and the tests and the release notes should say so.

## The story that started differently

After the update, two of my phone tests failed. Each one gives the model on the phone's AI chip (called the NPU) a fixed request, and compares the answer, word for word, with an answer recorded from the original llama.cpp on the same chip before the update. I had set the request up to be repeatable, so the same request should give the same answer.

It did not. A short story the test asks for, sixteen pieces of words long, now began "The fog rolled in off the Atlantic". I ran the original llama.cpp myself, straight from the phone's command line, with the same settings and the same requests. It gave exactly the new answers, so the mistake was not in my code. The new version of llama.cpp simply says something different on this chip.

I found the cause by turning its new settings off one at a time. Turning off either of two of them brought the old story back. Both are there for speed.

## What the speed cost, measured

The first is a way of doing the sums with less precision. The chip does its multiplications with 8-bit numbers, a coarser form, instead of 16-bit ones. The second setting does the in-between steps in 16 bits instead of 32. On the OnePlus 13, with a model called Qwen3.5 4B, the first added 43 to 53% to reading speed and the second 21%.

With the update, the chip takes in a long document nearly twice as fast as before, and writes its answer a little faster. The before-and-after figures are in [my benchmark report](/benchmarks/the-same-phone-the-same-models-before-and-after-one-software-update/). Reading speed is the one that matters most, [as I argued before](/blog/tokens-per-second-is-the-least-interesting-number/). It is a big gain, and the work is llama.cpp's.

I measured how far the chip's answers drift from the same model on the phone's main processor (the CPU), which I used as the reference. On eight passages of text, the model's score for how surprised it is by each next word, called perplexity, rose by 0.6 to 0.8%, where lower is better. At each step a model picks its likeliest next word. With the 8-bit sums, the chip picks the same word as the reference about 95% of the time; with 16-bit sums, about 98%. The coarser sums account for all of that drift. The other setting, the in-between steps, added no measurable drift, even though turning it off also brought the old story back.

I also had eight chat questions answered on each path. Every answer on every path was valid, and wherever one differed from the reference, the reference's word had led by a very small margin. So this is not a broken model. It is a model that, in a few places, picks a different word that was almost as good.

## The claim

A change that makes a program faster but changes its output is not a pure speed upgrade. It is a behaviour change that also happens to be faster, and it needs to be treated as one.

That means two things, and I did not manage the second one well.

**A test that pins an output has to be told whether the output may move.** Mine compared an answer word for word, so it failed, which was the right result. The wrong response would have been to keep the test quiet, or to re-record it without looking. I re-recorded both answers from the original llama.cpp on the new version, and I wrote down why in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f218).

**A release note has to say what moved, in both directions.** "Faster" was true of reading. It was not true of everything. A model that speaks aloud on the same chip ran slower with the new settings, because of the second one, the in-between steps. My first measurement had it falling from 1.91 to about 1.55 times real time, where 2 times real time means it makes two seconds of speech for every second it works. That measurement was wrong, because the phone's battery was still hot, and I found out the same evening. With the battery cool, the new settings spoke at 1.76 to 1.83 times real time, and with the in-between steps back at 32 bits, at 2.02 to 2.05. So the cost on speech is about 13%, and I do not yet know why. My own check for speech requires 1.5 times real time. On the hot-battery numbers I lowered it to 1.4, an exception to my rule that such floors only get tighter. Once the cool numbers were in, I put it back to 1.5, and the checks now wait for the battery to cool too.

## The strongest objection

The objection is that the differences are tiny. Perplexity moved by under 1%, every answer was valid, and a person reading two stories would not call either one worse. An update that reads nearly twice as fast is worth a different word in a short story, and a test that cannot tolerate that is too strict.

I agree about the stories, not the conclusion. Whether the difference is tolerable is a decision, and the decision belongs to the person using the app, not to whoever updated the engine. Someone who saves a model's answers and compares them later, or whose app has a test like mine, is affected by even a harmless change. And the same update made speech slower, so "faster" was never one number.

I kept llama.cpp's new settings as they ship, and I chose that after seeing four configurations side by side, with their speed, quality and speech figures. The cost is that an app using Llama Bro cannot choose the more precise 16-bit path through it. That is a limit I have written down in [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d258).

One phone and one model were measured, and the quality numbers come from eight short passages of text and eight chat questions. They show the size of the effect on this chip, not what every chip does.

## The details, for engineers

The story is complete without this section. The new defaults at llama.cpp build b12979 are `GGML_HEXAGON_MM_SELECT=3` (an 8-bit integer matrix multiply, with the activations quantised on the fly) and `GGML_HEXAGON_OPLOWER=1` (32-bit intermediates lowered to 16-bit). Setting `MM_SELECT=2` or `OPLOWER=0` on its own brings the old greedy story back; `FA_SELECT=2` does not. On Qwen3.5 4B the 8-bit matmul gives +43% (Q4_K_M) to +53% (Q4_0) of the prefill gain and the lowering +21%. Against the CPU's logits (llama-perplexity, 8 chunks of 512 tokens), the defaults give perplexity +0.8% (Q4_K_M) and +0.6% (Q4_0) and the same top token 95.9% and 94.6% of the time, against 97.8% and 98.1% for `MM_SELECT=2`; the lowering adds no measurable drift. Upstream documents the trade, and `MM_FWHT=1` halves the KL divergence for 9% of prefill. The speech check's floor went to 1.4 and back to 1.5 ([the amended decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d260)). The full tables are in [the results file](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/hexagon2/results-2026-12-04.md).
