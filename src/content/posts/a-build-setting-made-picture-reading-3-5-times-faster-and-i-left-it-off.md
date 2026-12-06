---
title: A build setting made picture reading 3.5 times faster, and I left it off
description: One setting made my phone's main chip read a picture 3.5 times faster. It did nothing for ordinary text, and it changed what the AI wrote. I chose a smaller fix instead.
pubDate: 2026-12-06
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f126
  - docs/research/findings.md#f123
  - docs/research/findings.md#f127
  - research/b12352/README.md#result
derived:
  - { value: "3.5", from: "18.1 / 5.2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing a model can do there is look at a picture and answer questions about it. On a phone's main chip, the CPU, that was slow. A single setting made it 3.5 times faster. I did not turn that setting on, and this post is about why.

My claim: a speed-up in one task is not worth changing the answers in every task. If a setting makes the whole program behave slightly differently, the cost lands everywhere, and the gain lands in one place.

## The slow part

Llama Bro does its work with llama.cpp, a free, open-source program that runs the model. To use it, I turn its source code into a program the phone can run. The tool that does this is a compiler, and it accepts settings, called flags, that change how it builds the result.

With the build as I had it, the phone's CPU took 18.1 seconds to read one 640 by 480 picture. The model in this test was Qwen3.5 0.8B. When the phone has its AI chip, the NPU, that chip reads the picture instead, and it takes 0.35 seconds. The slow path only runs on phones without an NPU, or when an app asks for the CPU on purpose. So it is a smaller problem than it first looks, but on those phones 18 seconds is a long wait.

Then I found a flag, `-ffp-model=fast`, that brought the same picture down to 5.2 seconds. The answer was unchanged.

```sketch
kind: bars
alt: The phone's CPU takes 18.1 seconds to read the picture with the default build and 5.2 seconds with the flag.
caption: Qwen3.5 0.8B reading a 640 by 480 picture on the phone's CPU. Two runs each.
unit: s
bars:
  - { label: Default build, value: 18.1, tone: soft }
  - { label: With the flag, value: 5.2, tone: warm }
```

## What the flag does

The flag lets the compiler add up decimal numbers in whatever order it finds fastest. Adding numbers in a different order can give a very slightly different total, because each step rounds. So the flag can shift, very slightly, any sum of decimal numbers that llama.cpp does on the CPU, not just the ones in the picture reader.

That is why I tested the part I cared about next: plain text, which is what most people use. I took one model, Qwen3.5 4B, and ran it on the CPU both ways, three rounds, alternating, with the phone kept cool.

- Reading 2,071 tokens (the small pieces a model works in, roughly a word or part of one): 63.2 a second with the default build, 61.2 with the flag.
- Writing 128 tokens: 14.7 a second with the default, 14.3 with the flag.

The flag is not faster for text. The small differences are no bigger than the phone's own drift as it warms and cools between rounds; in the third round the flag was slightly ahead. The reason, as far as my notes go, is that the heavy arithmetic in this model runs on whole numbers, which the flag does not touch.

The answers did change. I asked five questions with the model's random choices turned off, so each question should give the same answer every time. With the flag, three of the five answers came out differently. One was worded differently from the 15th word on. One gave a block of code where the default gave a sentence. One put a colon inside bold text instead of outside it.

## The objection

All of those answers were still correct. A colon in a different place is not a bug, and a person would never notice. If the flag makes picture reading 3.5 times faster, why not take it?

Because I would be paying in every task for something that helps in one. Anyone running a model on the CPU would get answers that differ from llama.cpp's standard Android build, for no speed in return. The differences are small, but they would be there on every phone without an NPU, in every app built on Llama Bro. One phone and five questions is a small test. But the gain on text was nothing beyond drifting speed, so a bigger test would have to find a gain to change my mind.

## What I did instead

The 18.1 seconds had a narrower cause. The part of the model that reads pictures is stored in a number format called BF16. llama.cpp has a fast way to do BF16 arithmetic on several kinds of chip, but not on the kind phones use, so the phone ran a slow, plain loop. The problem had already been reported to llama.cpp, and an open fix was waiting: a change of 19 lines that handles eight BF16 numbers at a time.

I carry that change as a patch in Llama Bro, which is a small edit to llama.cpp's code that I apply myself until the original includes it. I measured it in a separate test, with a cooler on the phone's back, so its numbers are not the ones above: there the picture took 16.5 seconds without the patch and 3.1 seconds with it, with no flag, and the CPU's text answers came out identical, letter for letter. I tell that story in [Reading a picture took 16 seconds on the phone's main chip](/blog/reading-a-picture-took-16-seconds-on-the-phone-s-main-chip-nineteen-lines-of-cod/). The patch's record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f127). The flag's own record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f126).

The fix itself is the work of llama.cpp's contributors. I read it line by line and measured it on the phone.

## What I would say to someone tempted by the flag

Measure what else it touches before you measure what it speeds up. A gain in the place you were looking is easy to see. A change in every other place is only found if you go and look.

I also did not close the question. There is a better lever still for the picture reader, a copy of the picture reader stored in a different 16-bit number format, called F16, which read the picture in 1.8 to 2.5 seconds without changing how the arithmetic is done. Using it means changing which file Llama Bro downloads by default, and that is a separate decision I have not made.
