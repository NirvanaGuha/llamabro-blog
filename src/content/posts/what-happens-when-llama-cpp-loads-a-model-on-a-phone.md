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

[Llama Bro](/projects/llama-bro/) runs open AI models on an Android phone. Underneath it is llama.cpp, the open-source engine that does the running. Before a model can answer anything it has to be loaded: its file is brought from storage into memory, and room is set aside for the conversation. On a phone, memory is tight, so this post follows one model through that step and counts where the gigabytes go.

The model is Qwen3.5 4B at Q4_K_M. "4B" means it is made of four billion numbers, called weights. Q4_K_M is how they are compressed, which brings the file down to 2.83 GB. Loaded on a OnePlus 13's CPU, the phone's general-purpose chip (it has two others that can run a model, the GPU and the NPU), with room for a conversation of 4,096 tokens (a token is about a word, or part of one), it took about 5.5 GB of the phone's memory. That is nearly twice the size of the file.

Nothing had gone wrong. That is what llama.cpp's default settings do on this phone, and following the bytes shows why.

## The weights were in memory twice

By default llama.cpp does not read a model file into memory. It maps it. Mapping tells the operating system to treat the file as if it were already in memory, and to fetch each part from storage only when the program first touches it. For a large file this is usually a saving: loading is quick, and parts that are never touched are never fetched.

On a phone's CPU, the next step undoes the saving. llama.cpp's code for the CPU repacks most of the weights into its own buffers, in a layout it can run faster. To do that it reads every part of the mapped file, so the whole file is in memory. It then stays there beside the copy, although nothing reads it again. The same weights are held twice.

I listed everything the app was holding in memory, region by region, to see it. Of the 5.5 GB, about 2.6 GB was the mapped file and 2.9 GB was the repacked copy.

```sketch
kind: stack
alt: Of the 5.5 GB the loaded model took, about 2.6 GB was the mapped file and about 2.9 GB was the repacked copy of the same weights.
caption: Qwen3.5 4B loaded on a OnePlus 13's CPU. The same weights, held twice.
unit: GB
parts:
  - { label: The mapped file, value: 2.6, tone: soft }
  - { label: The repacked copy, value: 2.9, tone: warm }
```

The mapped half is not lost for good. It is an unchanged copy of a file on storage, so the kernel, the core of the operating system, can drop it when memory is short and fetch it again later. But Android has a part called the low-memory killer, which closes apps when the phone runs short. The mapped half still counts towards the figure it weighs when it picks an app to close.

## Reading the file instead of mapping it

llama.cpp has an option for this, `--load-mode none`. The file is not mapped at all. Each block of weights is read from storage straight into the place it will run from, and nothing is left behind. llama.cpp's own loader suggests the option when it sees this combination.

I ran the two ways against each other on the phone, taking turns, five rounds for Qwen3.5 4B and four for a second model, Llama 3.2 3B:

| | Mapped (the default) | Read (`none`) |
| --- | --: | --: |
| Qwen3.5 4B, memory | 5,426 to 5,494 MiB | 3,391 to 3,395 MiB |
| Qwen3.5 4B, load time | 5.9 to 6.6 s | 7.3 to 8.2 s |
| Llama 3.2 3B, memory | 4,363 MiB | 2,754 MiB |
| Llama 3.2 3B, load time | 4.6 to 4.7 s | 5.5 to 5.6 s |

That is 38% less memory for about a second more loading. Once loaded, the model read prompts and wrote replies at the same speed either way, within the run-to-run variation.

There was a third option: keep the mapping, and change llama.cpp's code so that it lets go of the mapped weights once they have been copied. It kept the mapped load's speed, and it still peaked at 5.4 GB while loading. I chose `none` for Llama Bro: memory never goes above its final value, and llama.cpp's code is left as it is.

One limit on these numbers: the phone had read each file before, so it still had the file cached and did not have to fetch it from storage again. Clearing that cache needs root access, administrator rights that a normal phone does not give, so I have not measured a first, cold load.

## The context is the other large number

The context is the model's working memory: everything it can see at once, counted in tokens. The prompt, the conversation so far and the reply being written all have to fit in it.

The model does not reread the whole conversation for every new word. It keeps its working for everything it has already read in a cache, and that cache is the next large number after the weights. It is set aside when the model loads. On the phone's GPU and NPU (its graphics chip, and its chip built for neural networks) all of it is taken at once. On the CPU it is taken as the conversation fills it.

It grows with the size of the context. For a 3B model of the usual kind, the cache for a 16,384-token context is about 1.8 GB. It can be stored in 8 bits, which takes about half the memory, so about twice the tokens fit. In Llama Bro that is one setting:

```kotlin
llama.loadModel(source) { kvCacheType = KvCacheType.Q8_0 }
```

## llama.cpp's memory check does not work on a phone

llama.cpp has a check for all this. Before loading, it works out how much memory the model and its context will need, compares that with what the device has free, and lowers the context until the model fits. On a phone its idea of "what the device has free" is wrong in three ways, one for each chip.

- **On the CPU**, it compares the model with all the memory the phone has, because llama.cpp's CPU code reports all of it as free. On the 15.5 GB OnePlus 13 that allows about 14.5 GB, because it keeps 1 GB back.
- **With a GPU**, it counts only the GPU's memory and assumes the rest of the system is unlimited. On a desktop the graphics card has memory of its own. A phone's chips all share the same memory.
- **The NPU** reports no memory at all, so the check cannot use it.

When the check cannot work, llama.cpp's server, the program inside llama.cpp that Llama Bro runs within the app, writes a warning to its log and loads the largest context the model was trained to use. For Qwen3.5 that is 262K tokens, far more than fitted in this phone's free memory.

One half of the check is sound: its estimate of what the model will need. I compared it with what the phone really lost after loading a model and filling an 8,192-token context, and the estimate came out 110 to 425 MiB above the real figure. It errs on the safe side, and not by much. What is broken is the comparison: which part of the estimate is checked, and against what. So Llama Bro turns the check off, keeps the estimate, and compares it with a budget of its own.

## What Android says is free

The budget needs one number: how much memory is available. Android has an official way for an app to ask, `ActivityManager.MemoryInfo.availMem`.

On this phone, which runs OnePlus's version of Android, it reported 3,377 MiB when the kernel's own figure, `MemAvailable`, was 8,239.

```sketch
kind: bars
alt: Android's availMem reported 3,377 MiB when the kernel's MemAvailable was 8,239 MiB, on the same phone.
caption: Two answers to "how much memory is free", on one OnePlus 13.
unit: MiB
bars:
  - { label: What Android's API reported, value: 3377 }
  - { label: What the kernel reported, value: 8239, tone: warm }
```

The difference was mostly memory that the software driving the GPU and NPU keeps in reserve, and which the kernel can take back when something else needs it. This OnePlus version's figure appears to leave that out. Stock Android's does not. I checked that the kernel really does take it back: I loaded a model on the NPU with a 64K-token context, which used those reserves up, and Android closed nothing.

So Llama Bro reads the kernel's figure, `MemAvailable`, from the file where the kernel publishes it, `/proc/meminfo`. From it, it subtracts four things:

- **Android's low-memory threshold**, the level of free memory below which Android starts closing apps.
- **The prompt cache**, memory set aside so that going back to an earlier chat does not mean reading it all again.
- **An image encoder's file**, if the model can read images. That is a second file such a model needs.
- **A 512 MiB reserve** for what grows during a chat.

The default context is the largest that fits in what is left, up to 16,384 tokens and never below 4,096. Those two limits have reasons. 4,096 is a common default for models run on your own device. 16,384 leaves room for a real conversation while the cache of a 3B model stays near 1.8 GB.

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

The reserve matters because of how this fails. An app usually learns that something has gone wrong through an error it can catch and handle. Here there is no error. When a chat grows into memory Android needs, the low-memory killer closes the whole app, and the person using it sees the app close.

## Sizing a model for a phone

The order Llama Bro works in:

1. Load without mapping, so the weights are counted once.
2. Take the kernel's available memory, not the total and not what the vendor's build reports.
3. Subtract what will grow: the prompt cache, an image encoder, a reserve.
4. Give the context what is left, with a ceiling.

If that leaves less than 4,096 tokens, Llama Bro loads at 4,096 anyway and tells the app how far short it was. It does not refuse, because the budget is cautious: it cannot see the memory Android frees by closing apps in the background, so it doubts some models that do run. When a model is just short, a smaller prompt cache is the safe thing to give up.
