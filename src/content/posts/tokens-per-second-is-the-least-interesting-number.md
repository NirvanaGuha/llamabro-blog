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

When people test how fast an AI model runs on their own device, they report one number above all: tokens per second. A token is the piece of text a model works in, about a word or part of one, and the number says how fast the model writes its reply. I understand why it leads: it is one number, bigger is better, and it fits in a post. I measure it too, with [Llama Bro](/projects/llama-bro/), my project for running open models on Android.

It is also the number that moves least when you change the thing that matters most on a phone.

## Same model, same phone, two chips

A model does two things with tokens. First it reads: it takes in the prompt, which is everything it is given, your question and any document or earlier conversation with it. Then it writes its reply. The two have very different speeds, and only the second is the famous one.

A phone also has up to three chips that can run a model: the CPU, the general-purpose one; the GPU, built for graphics; and the NPU, built for neural networks, which not every phone has.

Here is one model, Qwen3.5 4B (four billion weights, the numbers a model is made of), on one phone, a OnePlus 13, measured with Llama Bro. It ran on the CPU and on the NPU. The prompt was about 2,000 tokens, which is a few pages of text, and the reply up to 128, a short paragraph. Each figure is the middle one of three rounds:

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

People do not experience a rate of tokens. They experience the gap between sending a message and seeing something happen, and that gap is the model reading the prompt.

It matters more as apps get more capable, because a capable app sends the model more to read. The instructions that tell it how to behave, the descriptions of the tools it may use, the documents an app looks up for it and the conversation so far are all input, and whatever the model has not already read is read before the first word of a reply. A feature that "just adds some context" is a feature that adds reading time, and on the wrong chip that is the difference between usable and abandoned.

## What a report should carry

At minimum, a benchmark row I would trust has:

- **reading speed and writing speed, separately**, with the prompt length stated
- **load time**, because the first launch is part of the experience
- **which chip it ran on**, since "on this phone" is three different answers
- enough about the setup that someone else could repeat it

There are numbers I think belong there that most reports, mine included, do not have yet: speed over a long reply as the phone warms, the most memory used, and the energy each token costs. A phone has no fan, and it slows itself down as it gets hot. Mine wears a cooler on its back for every run, and each measurement waits until the phone has cooled. That makes the numbers repeatable, and it also makes them the flattering ones.

## The honest version of "fast"

Writing speed is the start of the question. "This model does N tokens per second on this phone" should prompt at least three more: reading how fast, on which chip, and for how long?

That is why the [benchmark reports](/benchmarks/) here put reading and writing side by side for every chip, and why the raw data is published with each one. A benchmark you cannot check is an advert.
