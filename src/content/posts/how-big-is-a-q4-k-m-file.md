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

`Q4_K_M` reads like four bits per weight. I checked it against the six Q4_K_M files in the Llama Bro demo's model list, dividing each file's bits by the model's parameter count. They average 5.2 bits per weight, from 5.03 to 5.66.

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

Here is how close that lands for each of the six:

| Model | Bits per weight | Guess against the real file |
| --- | --: | --: |
| Qwen3.5 0.8B | 5.662 | -8.2% |
| LFM3 Omni 2B | 5.089 | +2.2% |
| Llama 3.2 3B | 5.028 | +3.4% |
| Gemma 3 4B (QAT) | 5.133 | +1.3% |
| Qwen3.5 4B | 5.214 | -0.3% |
| Qwen3.5 9B | 5.075 | +2.5% |

The smallest model has the most bits per weight. My guess is its embedding table, which is a large share of a small model and is kept wide. I have not measured that.

## Models that see cost more

A model that reads images needs a second file for its image reader. For the four models here that have one, it averages 28.5% of the main file, from 0.16 to 0.39 of it. Forget it and a model that looked like it would fit does not.

## What I use it for

Hugging Face's search results carry each repo's parameter count. With these two numbers, the demo app can say whether a model will fit your phone for every row of a search, without asking the Hub for anything more. Once you open a row it reads the real file sizes, which correct the guess.

In your own app, the SDK goes further than a guess. `estimateFit` runs llama.cpp's own memory projection on the file's headers, fetched before anything is downloaded:

```kotlin
val fit = llama.estimateFit(hub.model("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))   // headers only before a download
```

## Where it stops working

Both numbers come from six models of three families, at one quantisation. A model far from those can be off by more: one with a very large vocabulary, for instance. And for a mixture-of-experts model, the name carries only the parameters active at once. Those set its speed. All of its parameters set its memory.
