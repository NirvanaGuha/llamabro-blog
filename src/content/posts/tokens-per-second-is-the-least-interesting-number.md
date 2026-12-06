---
title: Tokens per second is the least interesting number in a mobile benchmark
description: Generation speed is easy to measure and easy to brag about. On a phone it can hide a sixfold difference in how long the user actually waits.
pubDate: 2026-12-04
updatedDate: 2026-12-06
type: opinion
tags: [benchmarking, methodology, NPU]
sources:
  - BENCHMARKS.md
  - research/bench/README.md#what-the-numbers-do-not-cover
  - research/bench/README.md#rounds-and-cooling
  - README.md#how-it-started
derived:
  - { value: "45", from: "(17.4 / 12.0 - 1) * 100" }
  - { value: "42.2", from: "2000 / 47.4" }
  - { value: "1.2", from: "2000 / 1701" }
  - { value: "10.7", from: "128 / 12.0" }
  - { value: "7.4", from: "128 / 17.4" }
  - { value: "52.9", from: "2000 / 47.4 + 128 / 12.0" }
  - { value: "8.5", from: "2000 / 1701 + 128 / 17.4" }
asides: []
---

Every local-LLM benchmark leads with tokens per second, meaning how fast the model writes. I understand why: it is one number, bigger is better, and it fits in a post.

It is also the number that moves least when you change the thing that matters most on a phone.

## Same model, same phone, two chips

Here is Qwen3.5 4B on a OnePlus 13, measured with Llama Bro, on the CPU and on the NPU. The prompt was about 2,000 tokens and the reply up to 128, and each figure is the median of three rounds:

| | CPU | NPU |
| --- | --: | --: |
| Writing, tokens per second | 12.0 | 17.4 |
| Reading, tokens per second | 47.4 | 1,701 |

If you only report writing speed, the NPU is 45% faster. Nice, not dramatic.

Now ask what the user experiences: a 2,000-token prompt (a document, or a long chat history) and a 128-token answer. Working the wait out from those speeds:

| | CPU | NPU |
| --- | --: | --: |
| Reading the prompt | 42.2 s | 1.2 s |
| Writing the reply | 10.7 s | 7.4 s |
| **Total wait** | **52.9 s** | **8.5 s** |

```sketch
kind: bars
alt: The whole wait, worked out from the measured speeds, is 52.9 seconds on the CPU and 8.5 seconds on the NPU.
caption: Qwen3.5 4B on a OnePlus 13. Worked out from the measured speeds, not timed.
unit: s
bars:
  - { label: The wait on the CPU, value: 52.9 }
  - { label: The wait on the NPU, value: 8.5, tone: warm }
```

That is a sixfold difference in the wait, from a benchmark whose headline number says 45%. On the CPU, four fifths of the time goes on reading. The figure everyone quotes describes the other fifth.

```sketch
kind: stack
alt: Of the 52.9 seconds on the CPU, 42.2 go on reading the prompt and 10.7 on writing the reply.
caption: Where the CPU's wait goes.
unit: s
parts:
  - { label: Reading the prompt, value: 42.2, tone: warm }
  - { label: Writing the reply, value: 10.7, tone: soft }
```

## Reading speed is the product

People do not experience throughput. They experience the gap between sending a message and seeing something happen, and that gap is prompt processing.

It matters more as apps get more capable. Tool definitions, retrieved documents, conversation history and system prompts are all input. A feature that "just adds some context" is a feature that adds reading time, and on the wrong chip that is the difference between usable and abandoned.

## What a report should carry

At minimum, a benchmark row I would trust has:

- **reading speed and writing speed, separately**, with the prompt length stated
- **load time**, because the first launch is part of the experience
- **which chip it ran on**, since "on this phone" is three different answers
- enough about the setup that someone else could repeat it

There are numbers I think belong there that most reports, mine included, do not have yet: speed over a long reply as the phone warms, peak memory, and energy per token. A phone has no fan. Mine wears a cooler on its back for every run, and each measurement waits until the phone has cooled. That makes the numbers repeatable, and it also makes them the flattering ones.

## The honest version of "fast"

Writing speed is the start of the question. "This model does N tokens per second on this phone" should prompt at least three more: reading how fast, on which chip, and for how long?

That is why the [benchmark reports](/benchmarks/) here put reading and writing side by side for every chip, and why the raw data is published with each one. A benchmark you cannot check is an advert.
