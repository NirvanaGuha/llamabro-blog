---
title: How the app decides which AI models "fit this phone"
description: Llama Bro's model search has a "Fits this phone" switch. Behind it is one number, a limit on how big a model can be. Here is the number for 8, 12 and 16 GB phones, and the two ways the Hugging Face website can get it wrong.
pubDate: 2026-12-06
type: note
tags: [memory, Hugging Face, Llama Bro]
sources:
  - docs/research/findings.md#f176
  - docs/research/findings.md#f175
  - docs/decisions.md#d101
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio for your phone. Its search finds models on Hugging Face, the website where they are shared, and has a switch called "Fits this phone". It hides the models that would not run. This post is about what that switch does: it is one number, and it is simple enough to work out by hand.

## The number

A model is a very long list of numbers, and a "4B" model has four billion of them. A model has to sit in the phone's memory while it runs, and I let it use half of the phone's total memory. That is a judgement, not something I measured on several phones.

The search results say how many numbers each model has, but not how big its file is. So the app guesses the file from the count, by the rule of thumb in [an earlier post](/blog/how-big-is-a-q4-k-m-file/): each number takes 5.2 bits, where a bit is the smallest unit of storage and eight bits make a byte. A model fits when that guessed file is smaller than half the phone's memory. Turned around, the limit is the memory a model may use, in bytes, times 8, divided by 5.2.

| Phone memory | Memory a model may use | Most numbers a model can have |
|---|---|---|
| 8 GiB | 4 GiB | 6,607,641,993 |
| 12 GiB | 6 GiB | about 9.91 billion |
| 16 GiB | 8 GiB | about 13.2 billion |

The table counts memory in GiB, the unit memory chips come in, which is a little larger than the GB a download is counted in. A phone sold with 8 GB of memory has 8 GiB. The search sends that limit to Hugging Face with the question, so the website does the filtering.

## A model that sees pictures has a lower limit

Some models can look at a photo. They need a second file, the picture reader, which on average adds 28.5% to the size of the model's file, over the four models I measured. So the limit for them is the plain limit divided by 1.285, which is about 5.1 billion on an 8 GiB phone.

Between 5.1 and 6.6 billion, a picture model still shows in the list, marked "Too big". The other choice was to hide it, and that would also have hidden text-only models in that range that run fine.

## The website's count is only as good as the upload

The filter takes a plain number, such as `max:4000000000`. In my test it returned the same top five results as `max:4B`.

But it trusts the count that each upload reports about itself, and some are wrong. Searching "qwen" with a limit of 4B listed a 27B upload, one with about 27 billion numbers, that reports only 460,730,096. Such a model gets past the filter and shows the fit its own count gives, as it would without the filter. Once you open it, the app reads its real file sizes, and those correct the label.

An upload that reports no count at all is outside every range. Of the first 100 uploads for "lora", 2 had no count. With a limit of a trillion, which every real model is under, none of the 100 results was one without a count: those two had dropped out. To see such a model you pick "Any size".

I tested this on one day, 2026-11-20, so the website may have changed since.

## The details, for engineers

The limit is the largest parameter count `P` with `P × 5.2 / 8` below the budget. The code finds it by binary search over the row's own fit function, `Guess.fit`, rather than the closed form, so the limit and the "Too big" label cannot disagree on a text model. `GuessTest.theFitCapIsTheLargestParameterCountThatIsNotTooBig` checks that the limit is not Too big and one more is, on four budgets.

The 5.2 comes from six models and the 28.5% from the four of them that see images, all at one compression (`Q4_K_M`). A model far from them, such as one with a very large vocabulary, can be off by more. Nothing here models the memory a long conversation uses, so a model labelled as running well can still get a shorter conversation than the label suggests.

The half-of-memory budget is [a decision I wrote down](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d101); the limit and the Hub behaviour are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f176).
