---
title: The speed number everyone quotes for AI on a phone is the least useful one
description: People judge how fast an AI model runs on a phone by how fast it writes. On the same phone, that number says one chip is 45% faster than another. The time you actually wait differs sixfold.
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

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A model on a phone is slower than one in a data centre, so everyone who does this measures speed. This post is about which speed to measure.

The number nearly everyone reports is how fast the model writes its answer. It is given in tokens per second. A token is the small piece a model works in, roughly a word or part of one, so the number is close to "words per second". I understand why it leads: it is one number, bigger is better, and it fits in a headline. I report it too.

My claim is that it is the least useful of the speed numbers. It says very little about how long you wait.

## Same model, same phone, two chips

A model does two things when you ask it something. First it reads: it takes in everything it has been given, which is your question plus any document or earlier conversation that goes with it. Then it writes its answer. Nothing appears on screen until the reading is done. The two have very different speeds, and only the writing speed is the famous one.

A phone also has up to three chips that can run a model. The CPU is the general-purpose one that runs most apps. The GPU is built for graphics. The NPU is built for AI, and not every phone has one.

Here is one model, called Qwen3.5 4B, on one phone, a OnePlus 13, measured with Llama Bro. I ran it on two of the phone's chips, the CPU and the NPU. What it was given to read was about 2,000 tokens, which is a few pages of text. Its answer was up to 128 tokens, a short paragraph. Each figure is the middle one of three tries:

| | CPU | NPU |
| --- | --: | --: |
| Writing, tokens per second | 12.0 | 17.4 |
| Reading, tokens per second | 47.4 | 1,701 |

If you only report writing speed, the NPU is 45% faster. Nice, not dramatic.

Now ask what a person experiences. The model has those 2,000 tokens to read, say a document or a long chat, and then a 128-token answer to write. The wait is simple division: on the CPU, 2,000 tokens to read at 47.4 a second is 42.2 seconds. Working it out for both chips:

| | CPU | NPU |
| --- | --: | --: |
| Reading | 42.2 s | 1.2 s |
| Writing the answer | 10.7 s | 7.4 s |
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

That is a sixfold difference in the wait, from a speed test whose headline number says 45%. On the CPU, four fifths of the time goes on reading. The figure everyone quotes describes the other fifth.

```sketch
kind: stack
alt: Of the 52.9 seconds on the CPU, 42.2 go on reading and 10.7 on writing the answer.
caption: Where the CPU's wait goes.
unit: s
parts:
  - { label: Reading, value: 42.2, tone: warm }
  - { label: Writing the answer, value: 10.7, tone: soft }
```

## Reading speed is the product

People do not experience a rate of tokens. They experience the gap between sending a message and seeing something happen, and that gap is the model reading.

It matters more as apps get more capable, because a capable app gives the model more to read. The app's own instructions to the model, any documents it hands over and the whole conversation so far all have to be read, A model keeps what it has already read of a chat, so only what is new has to be read. But all of that is read before the first word of an answer appears. A feature that "just adds some context" is a feature that adds reading time, and on the wrong chip that is the difference between usable and abandoned.

## What a report should carry

A speed test like this is called a benchmark. At minimum, a benchmark result I would trust has:

- **reading speed and writing speed, separately**, with a note of how much there was to read
- **how long the model takes to be ready** after you open it. A model has to be brought from the phone's storage into its working memory before it can answer, and that wait is part of the experience too
- **which chip it ran on**, since "on this phone" is three different answers
- enough about the setup that someone else could repeat it

There are numbers I think belong there that most reports, mine included, do not have yet: how much the phone slows down as it heats up during a long answer, how much of the phone's working memory the model takes, and how much battery it uses. A phone has no fan, and it slows itself down as it gets hot. Mine wears a cooler on its back for every run, and each measurement waits until the phone has cooled. That makes the numbers repeatable. It also makes them better than what you would see in ordinary use, on a phone that has warmed up.

## The honest version of "fast"

Writing speed is the start of the question. "This model does N tokens per second on this phone" should raise at least three more: reading how fast, on which chip, and for how long?

That is why the [benchmark reports](/benchmarks/) here put reading and writing side by side for every chip, and why the measurements themselves are published with each one. A benchmark you cannot check is an advert.
