---
title: Why a 2.83 GB AI model took 5.5 GB of a phone's memory
description: To run an AI model, a phone has to bring it from storage into memory. One model took nearly twice its own size. Where the gigabytes went, measured on a OnePlus 13, and what Llama Bro does so the app is not closed in the middle of a chat.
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
  - sdk/README.md#loading
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Before a model can answer anything, the phone has to get it ready. You might expect that to take about as much memory as the model's file is big. For one model I measured, it took nearly twice that.

This post follows one model through that step and counts where the memory went. It matters because of what happens when an app uses too much: Android closes it, without warning, in the middle of whatever you were doing.

## The short version

- An AI model is a large file. One I tested is 2.83 GB. Once it was ready to use, it was taking about 5.5 GB of the phone's memory.
- The reason: the model was in memory twice. Once as the file, and once as a rearranged copy that the phone's main chip can run faster.
- Getting the model ready a different way keeps only one copy. That used 38% less memory, and took about a second longer.
- A conversation needs memory too, and the longer the conversation you allow, the more it needs.
- To decide how long a conversation to allow, an app has to know how much memory is free. On this phone, the official way to ask Android gave less than half the real figure.
- So Llama Bro works out its own memory budget, and sizes the conversation to fit inside it.

## Storage, memory, and why it matters

A phone has two kinds of space, and they are easy to mix up.

Storage is where things are kept: photos, apps, downloads. It is large, and things stay there when the phone is off.

Memory is the working space that running apps share. It is much smaller. The phone I tested on, a OnePlus 13, has 15.5 GB of it, for everything that is running at once.

An AI model is, underneath, a very long list of numbers, billions of them. It lives in storage as one large file. To use it, the phone has to bring it into memory. Engineers call that loading the model. The model in this post is called Qwen3.5 4B, and its file is 2.83 GB.

When apps between them ask for more memory than the phone has, Android picks an app and closes it. So an app that runs AI models has to be careful about how much it takes.

## The model was in memory twice

I loaded the 2.83 GB model and measured what the app was using. It was about 5.5 GB.

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. The cause was in how llama.cpp loads a file by default. It does two things, and each makes sense by itself.

First, it does not copy the file into memory. It leaves the file in storage and has the phone fetch a part of it only when that part is asked for, a bit like leaving a book on the shelf and fetching a page when someone wants to read it. For a large file this is usually a saving, because parts that are never asked for are never fetched.

Second, on the phone's main chip, the CPU, it puts most of the model's numbers into a different order, one that chip can work through faster. To reorder something you have to read all of it. So every part of the file gets fetched into memory after all, and then a reordered copy is made beside it.

Now the model is in memory twice. The original stays there, although nothing will read it again.

I listed everything the app was holding in memory to check. Of the 5.5 GB, about 2.6 GB was the file and 2.9 GB was the rearranged copy.

```sketch
kind: stack
alt: Of the 5.5 GB the loaded model took, about 2.6 GB was the file itself and about 2.9 GB was a rearranged copy of the same model.
caption: One model, Qwen3.5 4B, loaded on a OnePlus 13. The same model, held twice.
unit: GB
parts:
  - { label: The file itself, value: 2.6, tone: soft }
  - { label: A rearranged copy, value: 2.9, tone: warm }
```

The first copy is not lost for good. It is the same as the file in storage, so the phone can drop it from memory when space is short and bring it back later. But it still counts against the app when Android decides which app to close.

## Keeping one copy

llama.cpp has a setting for this. With it, the file is not made to appear in memory at all. Each part of the model is read from storage straight into the place it will run from, and nothing is left behind. There is one copy.

I ran the two ways against each other on the phone, taking turns, with two models. The second is called Llama 3.2 3B. Memory here is in MiB, a unit very close to a megabyte. About a thousand of them make a gigabyte, so 5,494 MiB is roughly five and a half gigabytes. The rows to look at are the two marked "memory used".

| | Two copies (the default) | One copy |
| --- | --: | --: |
| Qwen3.5 4B, memory used | 5,426 to 5,494 MiB | 3,391 to 3,395 MiB |
| Qwen3.5 4B, time to get ready | 5.9 to 6.6 s | 7.3 to 8.2 s |
| Llama 3.2 3B, memory used | 4,363 MiB | 2,754 MiB |
| Llama 3.2 3B, time to get ready | 4.6 to 4.7 s | 5.5 to 5.6 s |

For the first model, that is roughly five and a half gigabytes down to roughly three and a half. It is 38% less memory, for about a second more waiting when the model is first opened. Once it was ready, the model worked at the same speed either way.

There was a third way: keep llama.cpp's default, and change its code so that it lets go of the first copy once the second has been made. That was as quick as the default. But while it was getting the model ready it still reached 5.4 GB for a moment. I chose the one-copy setting for Llama Bro. Memory never rises above where it ends up, and llama.cpp's code is left as it is.

One limit on these numbers. The phone had opened each of these files before, and a phone keeps recently used files handy, so it did not have to fetch them from storage again. I could not clear that out on this phone, so I have not measured the very first time a model is opened.

## A conversation needs memory too

The model file is the largest thing in memory. The conversation is the second.

A model does not reread the whole conversation every time it writes a word. As it reads, it keeps its own working notes, so that it can carry on from where it was. The room for those notes is set aside when the model is loaded, and how much is needed depends on how long a conversation you allow.

Length is counted in tokens, the small pieces a model works in. A token is roughly a word, or part of one. For a typical model with three billion numbers, a little smaller than this one, allowing a conversation of 16,384 tokens, which is dozens of pages, takes about 1.8 GB for the notes.

There is a setting that stores the notes in a more compact form. That takes about half the memory, so a conversation about twice as long fits in the same space.

## How much memory is free? Two wrong answers

So the question for an app is: given the memory that is free right now, how long a conversation can I allow? That needs one number, the memory that is free. On this phone, two places that should have known got it wrong.

### llama.cpp's own check

llama.cpp has a check for exactly this. It works out how much memory the model and its conversation will need, compares that with what is free, and shortens the conversation until it fits.

On a phone its idea of "what is free" is wrong. A phone has three chips that can run a model, and the check goes wrong on each. On the main chip, it assumes almost all of the phone's memory is there for the taking, although other apps are already using much of it. On this 15.5 GB phone it allows about 14.5 GB. On the other two chips it either counts the wrong thing or gets no figure at all.

When the check cannot work, llama.cpp allows the longest conversation the model was built for. For this model that is 262K tokens, hundreds of pages, and far more than fitted in this phone's free memory.

One half of the check is sound: its estimate of how much the model will need. I compared the estimate with what the phone really lost after loading a model and filling a conversation of 8,192 tokens. The estimate was 110 to 425 MiB above the real figure. It guessed a little too high and never too low, which is the safe way to be wrong. So Llama Bro keeps the estimate, and replaces the other half with a memory budget of its own.

### Android's own answer

The budget still needs that one number. Android has an official way for an app to ask how much memory is available. On this phone it said 3,377 MiB. The real figure was 8,239 MiB. That one comes from the innermost part of the phone's software, the part that actually hands memory out to apps.

```sketch
kind: bars
alt: The official way to ask reported 3,377 MiB available when the real figure was 8,239 MiB, on the same phone.
caption: Two answers to "how much memory is free", on one OnePlus 13.
unit: MiB
bars:
  - { label: What the app was told, value: 3377 }
  - { label: What was really available, value: 8239, tone: warm }
```

Most of the gap was memory that the graphics chip and the AI chip keep set aside for themselves, and hand back when something else needs it. This phone runs OnePlus's own version of Android, and its figure appears to leave that reserve out. Plain Android's does not.

I checked that the reserve really is given back. I loaded a model on the AI chip with a very long conversation allowed, 64K tokens, which used the reserve up. If the reserve could not be handed back, the phone would have run short and closed something. Android closed nothing.

## The budget Llama Bro uses

So Llama Bro takes the real figure, and subtracts four things from it.

- **Android's safety line.** Android starts closing apps when free memory falls below a set level. Llama Bro stays above it.
- **Memory for earlier chats.** Llama Bro keeps the model's notes from earlier chats, so that reopening one is quick.
- **A second file, for models that can look at images.** Such a model needs one, and it takes memory too.
- **A reserve of 512 MiB** for what grows while a chat goes on.

What is left is for the conversation. Llama Bro allows the longest conversation that fits in it, up to 16,384 tokens and never below 4,096.

```sketch
kind: equation
alt: The memory that is really available, minus Android's safety line, minus memory for earlier chats, minus a 512 MiB reserve, is what the conversation may use.
caption: For a model that can look at images, its second file comes off as well.
parts:
  - { shape: box, inside: Available, label: The real figure }
  - "-"
  - { shape: box, inside: Safety line, label: Where Android starts closing apps, labelAt: bottom, tone: soft }
  - "-"
  - { shape: box, inside: Earlier chats, tone: soft }
  - "-"
  - { shape: box, inside: 512 MiB, label: A reserve for what grows during a chat, labelAt: bottom, tone: soft }
  - "="
  - { shape: box, inside: Conversation, label: "The longest that fits, up to 16,384 tokens", tone: cool }
```

Those two limits have reasons. 4,096 tokens is the usual setting in other programs that run AI models on your own computer. 16,384 leaves room for a real conversation, while the notes for a typical model with three billion numbers stay near 1.8 GB.

The reserve is there because of how this goes wrong. Most things that go wrong in an app produce an error, which the app can notice and deal with. Running out of memory on Android does not. When a chat grows into memory that Android needs, Android closes the whole app, in the middle of whatever the person was doing.

If the budget leaves room for less than 4,096 tokens, Llama Bro loads the model anyway with 4,096, and reports how far short it was, so the app built on Llama Bro can warn you. It does not refuse, because the budget is cautious. It cannot see the memory Android would free by closing other apps in the background, so it doubts some models that do in fact run.

## The details, for engineers

The story above is complete without this section. These are the exact names and conditions, for anyone who wants to check the work or do the same.

- **The model.** Qwen3.5 4B at Q4_K_M, which names how the file is compressed ([a post about that](/blog/how-big-is-a-q4-k-m-file/)). It was loaded on the CPU with a 4,096-token context. Context is the engineers' word for how much conversation a model can hold.
- **"Appear as if in memory"** is memory-mapping the file. It is llama.cpp's default.
- **The one-copy setting** is llama.cpp's `--load-mode none`. Its own loader suggests the option when it sees this combination.
- **The comparison.** Five rounds for Qwen3.5 4B and four for Llama 3.2 3B, alternating the two ways. Reading and writing speeds were the same within the run-to-run variation.
- **The cache I could not clear** is the page cache. Dropping it needs root access, which a normal phone does not give. Every load here was a warm one.
- **The notes a model keeps** are its context cache. It is reserved in full on the GPU and NPU when the model loads, and as it fills on the CPU. The 1.8 GB figure is for a dense 3B model. Storing it compactly means 8 bits, and in Llama Bro that is one setting:

```kotlin
llama.loadModel(source) { kvCacheType = KvCacheType.Q8_0 }
```

- **llama.cpp's check.** On the CPU it compares against total memory, because the CPU code reports all of it as free, and it keeps 1 GB back. With a GPU it counts only the GPU's memory and assumes the rest of the system is unlimited, which holds on a desktop, where a graphics card has memory of its own, and not on a phone, where the chips share one memory. The NPU reports no memory at all, so the check cannot use it. When it cannot work, llama.cpp's server writes a warning to its log and loads the model's full training context.
- **Android's official figure** is `ActivityManager.MemoryInfo.availMem`. The real one is the kernel's `MemAvailable`, read from `/proc/meminfo`. The reserve is pools held by the GPU and NPU drivers.
- **Android's safety line** is its low-memory threshold. What closes apps is its low-memory killer, and it gives the app no exception to catch.
- **Memory for earlier chats** is the prompt cache. **The second file** is the image encoder. When a model is only just short, a smaller prompt cache is the safe thing to give up.

The order Llama Bro works in, then:

1. Load without mapping, so the model is counted once.
2. Take the kernel's available memory, not the total and not what the phone maker's version of Android reports.
3. Subtract what will grow: the prompt cache, an image encoder, a reserve.
4. Give the context what is left, with a ceiling.
