---
title: How big is a Q4_K_M file? About 5.2 bits per weight
description: The name says four bits. Six files say 5.2, and that one number sizes a model for a phone from its parameter count alone.
pubDate: 2026-11-21
updatedDate: 2026-12-06
type: note
tags: [quantisation, GGUF, memory, Llama Bro]
sources:
  - docs/research/findings.md#f175
  - sdk/README.md#downloading-from-hugging-face
  - docs/decisions.md#d42
derived: []
asides: []
---

An AI model is a very large set of numbers, called weights or parameters. A "4B" model has four billion of them. To fit on a phone, a model is compressed by storing each weight in fewer bits, which is called quantisation. Model files say how they were compressed in their name, and the one this post is about is `Q4_K_M`.

`Q4_K_M` reads like four bits per weight. If that were true, you could work out the size of any model's file from its parameter count, and know whether it fits before downloading it. A model has to be loaded into the phone's memory to run, and fitting means it does. It is not quite true. I checked it against the six Q4_K_M files in the model list of the demo app of [Llama Bro](/projects/llama-bro/), my project for running open models on an Android phone, dividing each file's size in bits by the model's parameter count. They average 5.2 bits per weight, from 5.03 to 5.66. I have not looked into why it is 5.2 and not 4.

```sketch
kind: bars
alt: The name Q4_K_M suggests 4 bits per weight. The six files average 5.2 bits per weight.
caption: The first bar is what the name suggests, not a measurement. The second is the six Q4_K_M files in the Llama Bro demo's model list.
unit: bits per weight
bars:
  - { label: What the name says, value: 4 }
  - { label: What six files average, value: 5.2, tone: warm }
```

So a quick size for any Q4_K_M file is:

```text
file bytes ≈ parameters × 5.2 ÷ 8
```

Here is how close that lands for each of the six. The last column is how far the guess is from the real file: a minus means the guess was too small.

| Model | Bits per weight | Guess against the real file |
| --- | --: | --: |
| Qwen3.5 0.8B | 5.662 | -8.2% |
| LFM3 Omni 2B | 5.089 | +2.2% |
| Llama 3.2 3B | 5.028 | +3.4% |
| Gemma 3 4B (QAT) | 5.133 | +1.3% |
| Qwen3.5 4B | 5.214 | -0.3% |
| Qwen3.5 9B | 5.075 | +2.5% |

The smallest model has the most bits per weight. My guess is its embedding table, the part that turns each token (the piece of text a model reads and writes) into numbers the model can work with. It is a large share of a small model and, I think, stored at more bits than the rest. I have not measured that.

## Models that see cost more

A model that can look at images needs a second file, the part that turns a picture into something the model can read. For the four models here that have one, it averages 28.5% of the main file, from 0.16 to 0.39 of it. Forget it and a model that looked like it would fit does not.

## What I use it for

Hugging Face is the site where open models are published, and the Llama Bro demo app searches it from the phone. Its search results carry each model's parameter count but not its file sizes. With these two numbers, 5.2 bits per weight and 28.5% for an image reader, the app can say whether a model will fit your phone for every row of a search, without asking Hugging Face for anything more. Once you open a row it reads the real file sizes, which correct the guess.

If you are building your own app with the Llama Bro SDK, the library that puts all this in an app, it goes further than a guess. A model file starts with a header that describes what is inside it. `estimateFit` fetches only that header and runs the memory estimate of llama.cpp (the engine Llama Bro is built on) against it, before any of the model itself is downloaded:

```kotlin
val fit = llama.estimateFit(hub.model("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))   // headers only before a download
```

## Where it stops working

Both numbers come from six models of three families, at one quantisation. A model far from those can be off by more: one with a very large vocabulary (the list of tokens it knows), for instance. Mixture-of-experts models are a second trap. Such a model uses only some of its weights for each token, and its name also carries the number in use at once: the "A3B", three billion, in Qwen3.6-35B-A3B. That number sets its speed. Its memory is set by all of its weights, which is the larger number.
