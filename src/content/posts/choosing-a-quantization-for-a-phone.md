---
title: Choosing a quantization for a phone, in four questions
description: A short decision procedure for picking a GGUF quantization level when memory is the constraint and the device has no fan.
pubDate: 2026-11-17
type: note
tags: [quantization, GGUF, memory]
---

Quantization tables are long, and the naming (`Q4_K_M`, `Q5_K_S`, `Q8_0`) does not help. On a phone the choice is narrower than it looks. These are the questions I ask, in order.

## 1. How much room do the weights get?

Work out the memory budget first. Take what the app can realistically use on the target device, subtract the KV cache for your context size and the rest of your app, and what remains is the ceiling for weights.

A quick estimate of file size:

```text
size ≈ parameter_count × bits_per_weight ÷ 8
```

A 3-billion-parameter model at around 4.8 bits per weight comes to about 1.8 GB. The real file is a little different because not every tensor is quantized the same way, but it is close enough to rule options in or out.

## 2. Does a 4-bit K-quant fit?

The 4-bit "K" quantizations, `Q4_K_M` in particular, are the common starting point for good reason: they are a widely used balance between size and quality. If one fits in the budget with margin, start there and measure.

## 3. If it does not fit, change the model before the bits

Going below 4 bits costs quality faster than going from 8 to 4 did, and smaller models tend to feel it more than larger ones. When the 4-bit file is too big, I look at these in order:

1. a shorter context, which frees KV cache memory
2. a smaller model at 4 bits
3. only then, a 3-bit quantization of the original model

## 4. If there is headroom, is it worth spending?

A 5- or 6-bit file is larger and slower to evaluate, because more bytes move through memory for every token. On a memory-bandwidth-limited phone that is a real cost. I only move up when I can point to a quality difference on the task the app actually performs, not on a general leaderboard.

## The short version

Start at `Q4_K_M`. Go smaller by shrinking context or model size first. Go larger only for a measured reason. Then benchmark on the actual device, because the table can only tell you what should fit, and the phone tells you what does.
