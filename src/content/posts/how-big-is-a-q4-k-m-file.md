---
title: How to guess the size of an AI model's file before you download it
description: An AI model for a phone is a big download, often several gigabytes. One rule of thumb, worked out from six real files, says how big it will be from a number you can see before downloading.
pubDate: 2026-11-21
updatedDate: 2026-12-06
type: note
tags: [quantisation, GGUF, memory, Llama Bro]
sources:
  - docs/research/findings.md#f175
  - sdk/README.md#downloading-from-hugging-face
  - docs/decisions.md#d42
derived:
  - { value: "0.65", from: "5.2 / 8" }
  - { value: "0.5", from: "4 / 8" }
  - { value: "2.6", from: "4 * 5.2 / 8" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. A model is a file you download, and it is big: often several gigabytes. Before you spend the time and the data, you want to know how big it will be, because that is the first thing that decides whether your phone can run it. This post is a rule of thumb for that.

## The rule

An AI model is a very long list of numbers. How many numbers it has is in its name: a "4B" model has four billion.

The rule is this: a model's file is about 0.65 GB for every billion numbers.

So a model with four billion numbers comes out at about 2.6 GB. That is for the kind of file this post is about, which is marked `Q4_K_M` in its name. More on that mark below.

I worked the rule out from the six files of that kind that Llama Bro's ready-made app offers. The guess was within 8.2% of the real size for every one of them.

## Why the name would have you guess too low

Models are compressed to make them small enough for a phone, and the mark in the file's name says how much. The 4 in `Q4_K_M` stands for four bits for each number. A bit is the smallest unit of storage, and eight bits make a byte, so four bits is half a byte. Going by the name alone, then, you would guess 0.5 GB for every billion numbers. Real files are bigger than that.

```sketch
kind: bars
alt: Going by the name, a file would be 0.5 GB for every billion numbers. The six real files average 0.65 GB for every billion.
caption: The first bar is what the name suggests, not a measurement. The second is the average of six real files.
unit: GB per billion
bars:
  - { label: What the name suggests, value: 0.5 }
  - { label: What six real files average, value: 0.65, tone: warm }
```

I have not looked into why real files are bigger than the name suggests.

## Models that can look at pictures need more

Some models can look at a photo as well as read text. Those need a second file, which turns a picture into something the model can read. For the four models here that have one, the second file adds 28.5% on average.

So for a model that can look at pictures, add a bit more than a quarter to the guess. Forget it, and a model that looked as if it would fit does not.

## What I use it for

Hugging Face is the website where AI models are shared, and Llama Bro's app can search it from the phone. The search results say how many numbers each model has. They do not say how big its file is.

With the rule above, the app can tell you for every model in the list whether it is likely to fit in your phone's working memory, which is where a model has to sit while it runs, without looking anything else up. When you tap on a model it fetches the real file sizes, which correct the guess.

## Where the rule stops working

It comes from six models, all compressed the same way. A model unlike those six can be further off.

One trap is worth knowing. Some models have two sizes in their name, such as "35B" and "A3B" in a model called Qwen3.6-35B-A3B. Such a model uses only part of itself at any moment. The small figure, three billion, is the part in use at once, and it tells you how fast the model is. The file holds all of it. Use the large figure for the size.

## The details, for engineers

The rule above is the whole of it. This section has the exact figures behind it.

The numbers a model is made of are called weights, or parameters. Compressing a model by storing each weight in fewer bits is called quantisation, and `Q4_K_M` reads like four bits per weight. I divided each file's size in bits by its model's parameter count. The six average 5.2 bits per weight, from 5.03 to 5.66. There are eight bits in a byte, which is where 0.65 GB for a billion weights comes from:

```text
file bytes ≈ parameters × 5.2 ÷ 8
```

Here is each of the six. The last column is how far the guess is from the real file. A minus means the guess was too small.

| Model | Bits per weight | Guess against the real file |
| --- | --: | --: |
| Qwen3.5 0.8B | 5.662 | -8.2% |
| LFM3 Omni 2B | 5.089 | +2.2% |
| Llama 3.2 3B | 5.028 | +3.4% |
| Gemma 3 4B (QAT) | 5.133 | +1.3% |
| Qwen3.5 4B | 5.214 | -0.3% |
| Qwen3.5 9B | 5.075 | +2.5% |

- **The smallest model has the most bits per weight.** My guess is its embedding table, the part that turns each piece of text into numbers the model can work with. It is a large share of a small model and, I think, stored at more bits than the rest. I have not measured that.
- **The second file** for a model that reads images averages 28.5% of the main file, and ranges from 0.16 to 0.39 of it.
- **Both figures** come from six models of three families, at one quantisation. A model with a very large vocabulary can be off by more. A model like Qwen3.6-35B-A3B is called a mixture-of-experts model: the "A" figure is its active parameters, which set its speed, while all of its parameters set its memory.
- **In your own app**, Llama Bro's SDK, the library a developer builds an app with, goes further than a guess. A model file starts with a header that describes what is inside. `estimateFit` fetches only the header and runs the memory estimate of llama.cpp, the open-source program Llama Bro is built on, before any of the model is downloaded:

```kotlin
val fit = llama.estimateFit(hub.model("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))   // headers only before a download
```
