---
title: What actually happens when llama.cpp loads a model on a phone
description: A 2.83 GB model took 5.5 GB once it was loaded. Where the gigabytes go between tapping "load" and the first token, measured on a OnePlus 13, and what Llama Bro changed.
pubDate: 2026-12-01
updatedDate: 2026-12-06
type: breakdown
tags: [llama.cpp, memory, Llama Bro]
sources:
  - docs/research/findings.md#f50
  - docs/research/findings.md#f58
  - docs/decisions.md#d30
  - docs/research/findings.md#f33
  - docs/research/findings.md#f66
  - docs/decisions.md#d33
  - docs/decisions.md#d34
  - docs/decisions.md#d57
  - docs/research/findings.md#f60
  - sdk/README.md#context-size
  - README.md#go-faster
derived: []
asides: []
---

Qwen3.5 4B at Q4_K_M is a 2.83 GB file. Loaded on a OnePlus 13's CPU with a 4,096-token context, it took about 5.5 GB of the phone's memory. Nothing had gone wrong. That is what llama.cpp's defaults do on this phone, and following the bytes shows why.

## The weights were in memory twice

By default llama.cpp does not read a model file into memory. It maps it: the file's pages become part of the process, and the operating system pulls them in from storage as they are touched.

On a phone's CPU, the next step undoes the saving. The CPU backend repacks most of the weights into its own buffers, in a layout it can run faster. To do that it reads every mapped page. Those pages then stay resident beside their copy, although nothing reads them again.

I dumped the process's memory by mapping to see it. Of the 5.5 GB, about 2.6 GB was the mapped file and 2.9 GB was the repacked copy.

```sketch
kind: stack
alt: Of the 5.5 GB the loaded model took, about 2.6 GB was the mapped file and about 2.9 GB was the repacked copy of the same weights.
caption: Qwen3.5 4B loaded on a OnePlus 13's CPU. The same weights, held twice.
unit: GB
parts:
  - { label: The mapped file, value: 2.6, tone: soft }
  - { label: The repacked copy, value: 2.9, tone: warm }
```

The mapped half is clean file cache, and the kernel can drop it. It still counts towards the figure Android's low-memory killer weighs when it picks an app to end.

## Reading the file instead of mapping it

llama.cpp has an option for this, `--load-mode none`. Every tensor is read into its buffer and nothing stays mapped. Its own loader suggests the option when it sees this combination.

I ran the two against each other on the phone, alternating, five rounds for Qwen3.5 4B and four for Llama 3.2 3B:

| | Mapped (the default) | Read (`none`) |
| --- | --: | --: |
| Qwen3.5 4B, memory | 5,426 to 5,494 MiB | 3,391 to 3,395 MiB |
| Qwen3.5 4B, load time | 5.9 to 6.6 s | 7.3 to 8.2 s |
| Llama 3.2 3B, memory | 4,363 MiB | 2,754 MiB |
| Llama 3.2 3B, load time | 4.6 to 4.7 s | 5.5 to 5.6 s |

That is 38% less memory for about a second more loading. Reading and writing speeds were the same within noise.

There was a third option: keep the mapping and patch llama.cpp to unmap the copied weights once loading finishes. It kept the mapped load's speed, and it still peaked at 5.4 GB while loading. I chose `none` for Llama Bro: memory never goes above its final value, and no patch is needed.

One limit: every page cache was warm in these runs. Dropping the cache needs root, so I have not measured a cold load.

## The context is the other large number

After the weights, the context's cache is the next large number. It is reserved when the model loads, in full on the GPU and NPU and as it fills on the CPU.

It grows with the context. For a dense 3B model, the cache for a 16,384-token context is about 1.8 GB. Storing it in 8 bits takes about half the memory, so about twice the tokens fit:

```kotlin
llama.loadModel(source) { kvCacheType = KvCacheType.Q8_0 }
```

## llama.cpp's memory check does not work on a phone

llama.cpp can lower the context until the model fits. On a phone its idea of "fits" is wrong in three ways.

- **On the CPU**, it compares the model with total RAM, because the CPU backend reports all of it as free. On the 15.5 GB OnePlus 13 that allows about 14.5 GB.
- **With a GPU**, it counts only the GPU's memory and assumes the rest of the system is unlimited. A phone's chips share one RAM.
- **The NPU** reports no memory at all, so the check cannot use it.

When the check fails, llama-server logs a warning and loads the model's full training context. For Qwen3.5 that is 262K tokens.

The measurement underneath the check is sound. Its projection came out 110 to 425 MiB above what the phone really lost after loading and filling an 8,192-token context. So Llama Bro turns the check off, keeps the measurement, and compares it with a budget of its own.

## What Android says is free

The budget needs one number: how much memory is available. Android has an API for it, `ActivityManager.MemoryInfo.availMem`.

On this OnePlus build it reported 3,377 MiB when the kernel's own figure, `MemAvailable`, was 8,239.

```sketch
kind: bars
alt: Android's availMem reported 3,377 MiB when the kernel's MemAvailable was 8,239 MiB, on the same phone.
caption: Two answers to "how much memory is free", on one OnePlus 13.
unit: MiB
bars:
  - { label: What Android's API reported, value: 3377 }
  - { label: What the kernel reported, value: 8239, tone: warm }
```

 The difference was mostly pools held by the GPU and NPU drivers, which the kernel can take back. I checked that it does: a 64K-context load on the NPU drained them, and Android killed nothing.

So Llama Bro reads `MemAvailable` from `/proc/meminfo` and subtracts Android's low-memory threshold, the prompt cache, an image encoder's file if there is one, and a 512 MiB reserve for what grows during a chat. The default context is the largest that fits in what is left, up to 16,384 tokens and never below 4,096.

```sketch
kind: equation
alt: The memory the kernel says is available, minus Android's low-memory threshold, minus the prompt cache, minus a 512 MiB reserve, is what the context may use.
caption: An image encoder's file comes off as well, when the model has one.
parts:
  - { shape: box, inside: Available, label: What the kernel says is available }
  - "-"
  - { shape: box, inside: Threshold, label: Android's low-memory threshold, labelAt: bottom, tone: soft }
  - "-"
  - { shape: box, inside: Prompt cache, tone: soft }
  - "-"
  - { shape: box, inside: 512 MiB, label: A reserve for what grows during a chat, labelAt: bottom, tone: soft }
  - "="
  - { shape: box, inside: Context, label: "The largest that fits, up to 16,384 tokens", tone: cool }
```

The reserve matters because of how this fails. When a chat grows into memory Android needs, the low-memory killer ends the whole app, with no exception to catch.

## Sizing a model for a phone

The order Llama Bro works in:

1. Load without mapping, so the weights are counted once.
2. Take the kernel's available memory, not the total and not what the vendor's build reports.
3. Subtract what will grow: the prompt cache, an image encoder, a reserve.
4. Give the context what is left, with a ceiling.

If that leaves less than 4,096 tokens, Llama Bro loads at 4,096 anyway and reports the shortfall. The check cannot see the memory Android frees by closing background apps, so it doubts models that do run. When a model is just short, a smaller prompt cache is the safe trade.
