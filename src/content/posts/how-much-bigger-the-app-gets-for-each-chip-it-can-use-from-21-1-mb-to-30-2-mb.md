---
title: How much bigger the app gets for each chip it can use, from 21.1 MB to 30.2 MB
description: A phone can run an AI model on its main processor, its graphics chip or its AI chip. Each extra one the app supports makes the app file bigger. Here is what each added, and what I have not yet tried to shrink.
pubDate: 2026-12-06
type: note
tags: [Android, NPU, GPU, Llama Bro]
sources:
  - docs/research/findings.md#f79
  - docs/research/findings.md#f230
  - docs/decisions.md#d38
derived:
  - { value: "4.0", from: "25.1 - 21.1" }
  - { value: "5.1", from: "30.2 - 25.1" }
asides: []
---

[Llama Bro](/projects/llama-bro/) lets an Android app run an AI model on the phone itself. A phone has three chips that can do the work: the main processor (the CPU), the graphics chip (the GPU) and the chip built for AI (the NPU). Every app needs the main processor's part, and each other chip it supports means carrying more code, so the app file grows. If you are building an app, or paying for one, that is the cost of the feature. These are the figures.

## What each chip adds

I built a small sample app three ways and measured the finished app file of each. All three are release builds, shrunk the way a published app is, measured on 2026-11-07.

| Version of the sample app | App file |
| --- | --: |
| Main processor only | 21.1 MB |
| Plus the graphics chip | 25.1 MB |
| Plus the graphics chip and the AI chip | 30.2 MB |

Working it out from those: the graphics chip added about 4.0 MB, and the AI chip added about 5.1 MB on top.

```sketch
kind: stack
alt: The full sample app is 30.2 MB. Of that, 21.1 MB is the app as it is with the main processor only, 4.0 MB is what the graphics chip adds and 5.1 MB is what the AI chip adds.
caption: The full sample app, 30.2 MB, release build, 2026-11-07. The two smaller parts are worked out by subtraction.
unit: MB
parts:
  - { label: Main processor only, value: 21.1, tone: soft }
  - { label: Graphics chip, value: 4.0, tone: cool }
  - { label: AI chip, value: 5.1, tone: warm }
```

Most of the app is the part every version needs. The full record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f79).

## Where the bytes sit

These figures are from the same November builds. Most of the part every version needs is the code that runs the model. Inside it, the biggest single item is seven versions of the code for the main processor, which together take 6.83 MB. The repo's notes say that a single version would be slower on newer processors, but I have not measured by how much.

The AI chip's part is mostly five files, each 0.90 to 0.94 MB, one for each of five generations of that chip. A given phone has one generation, so it needs one of the five. The graphics chip's part is a single piece of code of 3.93 MB.

One size went down. Llama Bro used to carry a ready-made piece of code called OpenMP, 0.97 MB, for splitting the work across the processor. I turned that off after six rounds of tests gave the same median speed either way, and the app no longer ships it. A check in the build fails if it comes back. The [decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d38) has the reasoning.

## What I have not tried yet

Two ways to shrink it are still untried, with the savings the repo's notes estimate:

- **One version of the processor code instead of seven:** about 5.9 MB, at a cost in speed on newer processors.
- **Shipping only the file for the phone's own AI chip:** about 3.7 MB, by having the app store or the build send each phone only what it needs.

## What this does not say

These are sizes of the app file on one date. Later I measured the files an app builder downloads to add Llama Bro to their own app, and four of them came out bigger than they had in November. The main one went from 8.44 MB to 9.8 MB, and the AI chip's from 2.97 MB to 5.8 MB. I did not look into why. I have not measured the sample apps again since, so the app sizes above may have grown too.
