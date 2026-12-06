---
title: Asking the phone's AI chip to speak gave an empty sound file, and no error
description: Llama Bro can read text aloud with an AI model on your phone. On the phone's AI chip, every request came back at once with a sound file that held no sound. Here is how I found the cause, what the first fix cost, and what I found out about my own fix the next day.
pubDate: 2026-12-06
type: breakdown
tags: [NPU, voice, llama.cpp]
sources:
  - docs/research/findings.md#f155
  - docs/research/findings.md#f154
  - docs/research/findings.md#f156
  - docs/decisions.md#d86
  - docs/decisions.md#d90
  - docs/decisions.md#d111
  - docs/decisions.md#d259
  - research/ph/speech-output/results-2026-11-16.md
  - research/ph/speech-output/results-2026-11-16.md#why-the-npu-gives-empty-audio-and-a-fix-2026-11-16-w9
  - research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame
  - research/ph/speech-output/stages-2026-11-17.md#listening
  - research/ph/speech-output/upstream-issue-hexagon.md
  - research/ph/speech-output/upstream-issue-hexagon.md#version-and-setup
  - research/ph/speech-output/upstream-issue-hexagon.md#what-happens
  - sdk/native/patches/README.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing a model can do there is speak: you give it some text, and it hands back a sound file of the text read aloud.

A phone has several chips that can do the model's arithmetic. The one built for AI work is called the NPU, which I will call the AI chip. When I ran the speech there, every request sent to it came back almost at once with a sound file that held no sound. There was no error and no warning. The phone said the job was done.

This post is about finding why. The cause turned out to be one table of numbers that the chip treated in two incompatible ways. My first fix made the phone speak, and the following day I found out it was not doing what I had thought.

## The short version

- Run on the AI chip, a request to speak returned a sound file with nothing in it, in about a tenth of a second, with no error.
- The same model spoke fine on the phone's ordinary processor, and fine with the work split between the two.
- Every step of the model passed its own test on the AI chip. The fault was in how two steps shared one table.
- Keeping that table in its original layout made the chip speak, but slower than the split setup. A day later I found that the fix had quietly moved part of the work off the AI chip.
- I later replaced that fix with a better one, which kept the work on the AI chip and made it the fastest setup on that day's test.

## What I saw

The model that does the speaking is called LFM3-Omni-2B. It is small enough for a phone. I ran it on a OnePlus 13 through the server program that comes with llama.cpp, a free, open-source program that does the work of running the model. Llama Bro is built on it ([the setup](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md#version-and-setup)).

I put everything on the AI chip and asked it to read three texts aloud, of 11, 55 and 151 words. All three came back in about a tenth of a second with no sound in them ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/results-2026-11-16.md)). The file was 44 bytes: just the header a sound file of this kind starts with, followed by nothing ([what happens](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md#what-happens)).

The other setups worked:

- **All on the ordinary processor, the CPU:** it spoke, at 0.88 to 0.99 times real time. Times real time means seconds of speech made for each second of work, so below 1 is slower than speaking, and above 1 is faster.
- **The model on the AI chip, and its speech part on the CPU:** it spoke at 1.66 to 1.73 times real time, with the first sound after 0.11 to 0.19 s ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f154)). The one exception was the shortest text sent in one piece rather than streamed, at 1.37 ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/results-2026-11-16.md)).

So the failure was in the speech part alone, and only on the AI chip.

## Every piece passed its test

A model is made of many small steps. The usual way to find a broken one is to test each step on its own.

I did that. I built a test with the exact sizes the speech part uses, and ran every step on the AI chip. All 18 tests passed. Each step, alone, was correct.

So I went the other way: I told the chip to hand different steps to the CPU, a few at a time, and watched whether it spoke. Most combinations still gave an empty file. Two things made it speak:

- Handing the multiplications to the CPU. These are the heavy arithmetic at the heart of a model: it multiplies its own stored numbers, called weights, by the numbers of the moment.
- Switching off one thing the chip does by itself, which I will explain next.

## Two readings of one table

Before the AI chip multiplies, it rearranges each weight it is about to use, in place, into a layout that suits its hardware. Think of a table of numbers re-sorted so the chip can read it quickly. The rearranging happens the first time a weight is used.

The speech part has one table of sound pieces. Making one 80 millisecond slice of voice uses it in two ways:

1. A multiplication uses the table to work out which sound piece comes next.
2. A lookup then reads the row for the piece that was picked, so the model knows what it just said and can pick the following one.

The multiplication wants the rearranged layout. The lookup wants the original rows. Once the chip rearranged the table, the lookup read rearranged bytes as if they were rows. What it fed back was nonsense, and the first piece the model then chose was the special marker that means the sound has ended. So the speech ended before it began, and the file was empty.

```sketch
kind: flow
alt: The chip rearranges the table for multiplying, the lookup reads the rearranged table as ordinary rows, the model picks the end marker first, and the file comes out empty.
steps:
  - { label: The chip rearranges the table, note: for its multiplication }
  - { label: The lookup reads it as rows, note: and gets nonsense, tone: warm }
  - { label: The first sound picked is the end marker }
  - { label: An empty file }
```

That also explains why switching off the rearranging made it speak, and why handing the multiplications to the CPU did too. In both cases the table stayed in its original layout.

## Why no test caught it

Two reasons.

First, each step was fine alone. The multiplication was correct, and so was the lookup. The fault lived only in the two sharing a table.

Second, a check that looks at one stage of the model at a time would not catch it either, because the two steps were never in the same stage. The model's setup includes a counting step that the AI chip does not support, so the work is cut in two there, with the lookup on one side and the multiplication on the other.

The main text model has the same sharing. It avoids the problem because the original llama.cpp keeps that table in a part of memory the chip never rearranges. The speech part's tables were all in memory the chip does rearrange.

This is a bug in the chip's code in llama.cpp, not a limit of the chip. Any model that shares one weight between a lookup and a multiplication in that kind of memory would hit it. I wrote up the facts for a report to the llama.cpp project, but have not posted it ([the notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md)).

## The first fix

My first fix was to mark any weight that is read by something other than a multiplication as "keep flat", meaning the chip must leave it in its original layout, and to put it back in that layout if the chip had already rearranged it.

It spoke. On the phone, with everything on the AI chip, it ran at 1.33 to 1.39 times real time, with the first sound after 0.13 to 0.19 s ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f155)). As with the split setup, the shortest text sent in one piece was slower, at 1.16 ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/results-2026-11-16.md#why-the-npu-gives-empty-audio-and-a-fix-2026-11-16-w9)). That is correct, but slower than the split setup's 1.66 to 1.73.

A first version that only skipped the rearranging crashed the chip's processor. The chip still chose its fast multiplication routine for a table that was no longer rearranged. The fix had to change both the layout and the choice.

My first explanation for the slower speed was that this small speech part simply runs better on the CPU. That explanation did not hold up.

## The correction, a day later

On 17 November I ran it again with logging that records which chip each step goes to, and it showed what keeping the table flat had really done. This model's weights are stored compressed, in fewer bits per number, to save memory. The AI chip has no way to multiply a compressed weight in its original layout. It only multiplies the rearranged form. So it refused that multiplication, and the CPU did it instead. Of 994 times the chip was asked whether it could do that multiplication, it said no 992 times.

The speech part's work therefore ran on the AI chip, then on the CPU, then back on the AI chip, on every pass. That hop is likely part of why the speed trailed the split setup. The fix had made the phone speak, but not the way I thought it had.

## The better fix

The right fix keeps the multiplication on the AI chip. My notes from the first day suggested teaching the chip's lookup to read the rearranged table. I did not build that. Instead I changed how the speech part's own steps are set up, in two ways ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d86)):

- The lookup reads each row straight from the table, instead of through a version of the whole table reshaped into one long list.
- The counting step that the AI chip does not support is gone. The numbers it produced are handed in ready-made.

Llama Bro carries this as a patch, a small change it makes to llama.cpp's code, and it is still in the set today ([the list of patches](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md)). The keep-flat fix was dropped and kept in the research folder.

The second change mattered most for speed. With both, the speech part's work stayed on the AI chip on every pass, and it took 15.8 milliseconds per slice of voice there, against 19.3 on the CPU ([the timings](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame)). So the small speech part does not run better on the CPU after all.

On that day's test build, three more things were added on top:

- The main processor kept checking for the AI chip's results instead of sleeping until they arrived. While it slept, it ran its own share of the work three to four times slower.
- The model skipped a step that works out a word of text on every slice of voice, a word the speech never uses.
- A faster way of doing one of the model's steps, which llama.cpp can switch on.

Together, speech on the AI chip alone reached 2.36 to 2.38 times real time, against 1.68 for the split setup on the same test, or 1.83 when the split skipped the same unused step ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f156)). This is one 55-word text, one voice and one phone. I listened to each version once. The AI chip's sounded very slightly better than the split's, but with one take each I read that as no loss, not as a gain ([listening](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/stages-2026-11-17.md#listening)).

Two of those extras did not stay as they were. I dropped the skipped text step two days later, because it was the costliest change to carry each time llama.cpp is updated. Without it, the phone still spoke at 2.41 times real time in a later check ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d111)). And whether Llama Bro asks for the constant checking has changed since, as llama.cpp's own way of waiting changed ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259)). The 2.36 to 2.38 is that day's figure, not what the SDK does today.

## What this does not show

Everything here is from one phone, a OnePlus 13, and one model. I did not test other chips or other models. Each speed figure is from one run per text, not a long test. The bug is in the AI chip's code in llama.cpp as it was when I tested it, and it may have changed since.

## The details, for engineers

The story above is complete without this section. These are the exact figures and names.

- **The server and model.** The original llama.cpp `llama-server`, its `/tts` route with `response_format: wav`, voice `female`. The model is LFM3-Omni-2B Q4_K_M, with its Q8_0 mmproj. The NPU is the Hexagon backend. The empty file is a 44-byte WAV and an HTTP 200, and the log shows `n_tokens = 0`.
- **The settings that spoke.** `GGML_HEXAGON_RT_REPACK=0`. Or `MUL_MAT` filtered off the NPU with `GGML_HEXAGON_OPFILTER`. `GGML_HEXAGON_OPFUSION=0` and `GGML_HEXAGON_OPBATCH=1` did not help.
- **The table.** `a.gen.code.embd.weight`, the depthformer's codebook table. It is the weight of the logits `MUL_MAT`, and the source of a `GET_ROWS`, through a reshaped view, that embeds the sampled codes. After the repack, the first frame samples the end-of-audio code.
- **Why a per-graph check missed it.** `ARANGE` is not supported on the NPU, so the `GET_ROWS` and the `MUL_MAT` sit in different graph splits.
- **The language model.** It shares `token_embd` the same way. Upstream keeps it in a host buffer, `HTP0-HOST`, which is never tiled.
- **The keep-flat fix.** A host-only flag bit on the tensor. `can_tile` refuses marked weights, and an already tiled weight is unpacked. Skipping the repack alone crashed the DSP, with `dspqueue_read failed`.
- **The correction.** Hexagon has no flat kernel for quantised weights, so `supports-op` said no 992 times of 994 for the logits matmul. The depthformer's graph split NPU, CPU, NPU on every pass.
- **The repack.** `ggml_hexagon_graph_repack` tiles each matmul's weight in place the first time it runs. Found and tested at b12352 (`5676dfb`), on `htp-v79`.
- **The replacement.** Patch 0005 (now `0005-lfm3a-depthformer-no-cpu-ops.patch`) makes the depthformer read each codebook's row with a 3-D `get_rows` on the weight itself (`inp_codes_cb`), with no flattened view, so the table can stay tiled, and passes the positions in as an input (`inp_pos_cb`) instead of `ARANGE`. From the per-stage timer on the 55-word text, seed 42: graph fix alone 1.34×, depthformer 30.3 ms per frame; plus positions input 1.53-1.55×, depthformer 15.8 ms (19.3 on the CPU in the split); plus `GGML_HEXAGON_OPPOLL=1` 2.04×; plus no text head 2.31×; plus `-fa on` 2.36-2.38×. The split was 1.68×, or 1.83× with the head skipped.
- **Since then.** The text-head patch (0006) was dropped on 2026-11-19; the phone gave 2.41× without it. `LlamaBroConfig.npuPolling` was made on by default on 2026-11-17 and turned off again the same day ([the amendment](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90)). Since b12979, `npuPolling = false` sets nothing, and upstream's default polls for up to 50 ms and then blocks.
- **Not built:** teaching the NPU's `GET_ROWS` to read the tiled table.
