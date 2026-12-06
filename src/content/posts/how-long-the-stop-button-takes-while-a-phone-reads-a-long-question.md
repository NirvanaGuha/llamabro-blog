---
title: How long the Stop button takes while a phone reads a long question
description: Press Stop while a phone is still reading a long question and the model took up to 2.6 seconds to be free again. Making each reading step smaller cut that to under half a second, and long questions were read just as fast.
pubDate: 2026-12-06
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f9
  - docs/research/findings.md#f10
  - docs/decisions.md#d17
  - research/p0/results/session1.md#p0-session-1-in-process-server-context-h-vs-llama-server-u
  - research/p0/results/session2.md#test-c-phone-defaults-npu-u-mtp-off-2-rounds
  - sdk/llamabro/src/main/kotlin/com/suhel/llamabro/ModelConfig.kt
  - docs/research/findings.md#f78
  - docs/architecture.md#42-streaming-and-cancellation
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio for your phone. Ask a model a very long question, such as a pasted document, and the phone first has to read all of it before it writes a word. Press Stop during that reading and the model is not free for the next question straight away. On my phone that wait was between 1.7 and 2.6 seconds with the usual setting. After I changed one number it was between 0.37 and 0.44 seconds.

## Why Stop is not instant

The phone does not read a long question in one go. It reads it in steps, and each step takes in a fixed number of the small pieces of words that a model works in, called tokens. llama.cpp, the free, open-source program that does the work of running the model, acts on a Stop press only between steps, never in the middle of one.

So the wait is whatever is left of the step already running. In llama.cpp's server a step is 2048 pieces long by default, and on the phone's AI chip that is close to three seconds of reading. That is where the 1.7 to 2.6 seconds came from. llama.cpp's server settings suit a server, not a phone.

## What I changed

I cut the step from 2048 pieces to 512. The wait before the model was free to take a new question fell to between 0.37 and 0.44 seconds.

The phone got hot during the test, so I ran every setting twice, in two rounds, and compare settings only within a round. Here are the waits from the second round, which ran entirely on an already hot phone, so every row was measured under the same conditions:

| Step size | Wait after pressing Stop |
| --- | --: |
| 2048 (the usual setting) | 2.58 seconds |
| 1024 | 1.17 seconds |
| 512 | 0.44 seconds |

That is about six times quicker to let go. In that same round the long questions were read just as fast at 512 as at 2048, and the memory used was the same too: 744 MB at 2048 and 743 MB at 512. A smaller step would be a poor trade if it made long questions slower to read. Here it did not.

## Bigger groups did not help

Inside each step, the phone's AI chip works through the pieces in smaller groups, 512 at a time by default. I also tried making those groups bigger, 1024 and 2048 pieces, with the step left at 2048. Reading was no faster, beyond the noise in the measurements, and groups of 2048 used 136 MB more memory. So I kept the groups at 512 too.

## What is true now

These waits were measured at the start of November 2026, while the app was still being built. The step size is still 512 in Llama Bro's SDK, and the project's design notes still say the model is free only once the step it is on has finished, so a wait of about 0.4 seconds is the current one.

What you see on the screen is quicker than that. In a later check on the same phone, a few days after these tests, Stop was pressed while the phone was reading a long question, and the reply ended 2 to 4 milliseconds (thousandths of a second) later, on each of the phone's three chips. The reading step still finishes out of sight, and that is the wait this note measured. [A separate note](/blog/after-you-stop-a-long-message-the-next-reply-took-102-seconds-on-a-phone-s-main/) covers that later check and what happens to the next reply.

## What this does and does not tell you

This is one phone, a OnePlus 13, with one model, Qwen3.5 4B, running on the phone's AI chip. Each wait is a single press: four at the usual setting, across two test sessions, and two at 512. Another phone or another model could give other waits. I measured the wait only when Stop was pressed while the phone was reading a long question. Stopping while the model is writing its answer is a separate case, and this note does not cover it.

I made 512 the default in Llama Bro's SDK, so an app built with it gets the quicker Stop without doing anything. An app can still set another size. The reasoning and the other phone defaults are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d17).

For llama.cpp users: the step is `n_batch` and the smaller groups are `n_ubatch`. The three rows in the table are `n_batch`/`n_ubatch` 2048/512, 1024/1024 and 512/512, and the bigger groups were 2048/1024 and 2048/2048. The SDK sets both to 512, as `batchSize` and `microBatchSize` in `ModelConfig`.
