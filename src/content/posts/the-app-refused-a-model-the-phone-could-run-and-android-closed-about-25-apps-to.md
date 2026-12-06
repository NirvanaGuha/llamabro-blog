---
title: The app refused a model the phone could run, and Android closed about 25 apps to make room
description: Llama Bro's demo app told me a phone did not have enough free memory for an AI model. The phone then ran the model without trouble. Why a phone has two answers to "how much memory is free", and why the app now warns instead of refusing.
pubDate: 2026-12-06
type: breakdown
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f128
  - docs/decisions.md#d57
  - docs/decisions.md#d33
  - docs/decisions.md#d45
  - docs/research/findings.md#f115
  - docs/research/findings.md#f124
  - sdk/README.md#context-size
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Before it loads a model, the demo app checks that the phone has enough free memory, because an app that takes too much gets closed by Android in the middle of whatever you were doing.

On my OnePlus 13, with everyday apps open, that check said no to a model. The model was Qwen3.5 4B, one of the models in the demo, and it has four billion of the numbers a model is made of. Later I loaded it anyway, outside the app's check, and measured the phone's memory before and after. It loaded, it answered, and the phone carried on.

This post is about why the check was wrong, and what I changed because of it. It is one phone, one model and one moment, so read the numbers as what happened there.

## The short version

- A phone can report its free memory in two ways, and on mine they differed by more than 2 GB.
- The smaller count leaves out memory that Android hands back by closing apps you are not using, such as a browser sitting in the background.
- The app used the smaller count, so it refused a model the phone could run. When the model loaded, Android quietly closed about 25 background apps to make room, and the program running the model kept going.
- I changed the app to warn instead of refuse. What I have not solved is how to count the memory that background apps would give back.

## Two answers to one question

Memory is the phone's working space. A model has to be copied into it before it can answer anything, and it stays there while you chat.

Android keeps a lot of apps in memory that you are not using, so they open quickly when you come back. It calls these cached apps. The moment an app in front needs space, Android closes cached apps to make it. You do not notice, because nothing you were looking at has gone.

So "how much memory is free" has two honest answers. I measured both at the same moment, with the phone as I normally use it.

- The count the app uses, which the Linux part of Android keeps, said 5.7 GB. Why the app uses this count, and not the one Android officially offers apps, is in [an earlier post](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/).
- Android's own "Free RAM" said 7.8 GB, and 3.2 GB of that was held by cached apps.

```sketch
kind: bars
alt: "Two counts of free memory on the same phone at the same moment: 5.7 gigabytes by the count the app used, and 7.8 gigabytes by Android's own, of which 3.2 gigabytes was held by cached apps."
caption: A OnePlus 13 with everyday apps open.
unit: GB
bars:
  - { label: The count the app used, value: 5.7, tone: soft }
  - { label: Android's own count, value: 7.8, tone: warm }
  - { label: "Of Android's count, held by cached apps", value: 3.2, tone: cool }
```

The app's check could not see the extra memory in the second count. It reads the first, and an app has no direct way to read how big the other apps in memory are.

## What the app's check was doing

The check takes the free memory by the first count and subtracts what it wants to keep back. There are four things it subtracts.

- The level of free memory at which Android starts closing apps.
- 0.67 GB for the part of this model that reads pictures, which has its own file.
- 1 GB for the model's notes on earlier chats, kept so that reopening one is quick. It only fills as chats go on, but the check counted all of it from the start.
- A reserve of 512 MiB for whatever else grows during a chat.

What is left has to hold the model and the longest conversation it will be allowed. If it could not hold even the shortest conversation the app allows, the app said no ([the earlier decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d33)). Refusing has a reason: when an app takes more memory than Android can give it, Android closes the whole app, with no error the app can catch ([the record of that risk](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d45)).

At the moment I measured, those subtractions left about 2 GB, so the check would have said no. When the model loaded, it and its picture-reading file took about 3.45 GB.

By the app's arithmetic, the model could not fit. It loaded and ran.

## What happened when I loaded it anyway

I ran the model outside the app's check, with llama.cpp's own server. llama.cpp is the free, open-source program that does the work of running the model, and Llama Bro is built on it. The AI chip took the model, and I gave it room for a conversation of 4,096 tokens, which is the shortest the app normally allows. A token is the small piece a model works in, roughly a word or part of one.

It loaded and it answered. Free memory by the first count fell to 2.2 GB. Android closed about 25 cached apps to make room. Chrome, Files and Wellbeing were among them. The process running the model was not on the list ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f128)).

Android does the same for whichever app you open in front. The check had been treating memory that Android hands over freely as memory that was not there.

I think this applies to every phone with apps in the background, which is every phone. I measured one.

I saw a second case of the same shape on another day, in the demo's chat. Switching to a model the demo calls Writer, a few minutes after downloading it, gave "Writer needs more memory than this phone has free right now", with 7.3 GB available. Nine minutes later the same model loaded in a new chat, and the same switch passed when I ran it again. I did not reproduce it on demand. I put it down to the memory of that moment: the 3.3 GB file I had just downloaded was still held in memory. I did not prove that ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f115)). The fix there was to the message, which now offers "Try again" first. The cause may not be the same as the first case, and the first is the one this post is about.

## What I changed

I made the check warn by default instead of refusing. When the check says there is no room even for the shortest conversation, Llama Bro now loads the model anyway at that smallest size, and passes the numbers to the app. The demo shows a short note and offers a shorter conversation ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d57)). The arithmetic itself I left alone.

I chose this because the check was refusing on a figure it cannot measure, and a model that loads should not be refused for that.

This has a cost. A model that really does not fit now fails while it loads, or later, when Android runs short and closes the app. The first outcome is an error you can see. The second is the app closing in the middle of a chat. An app built on Llama Bro that cannot accept that can ask for the old behaviour. Llama Bro's estimate of whether a model will fit, which an app can ask for before a download, is unchanged and still says no for a model the check doubts.

## What is still open

Two things.

- **Counting what cached apps would free.** The fix I would like is for the check to add that memory in. The trouble is that an app cannot read how big the other apps are, so there is no number to add. I do not have a way to estimate it yet.
- **Counting the notes on earlier chats as they fill.** The 1 GB for them is counted from the start, though it fills slowly. Counting it as it fills would leave more room when a model loads. I have not changed this.

One more thing I noticed, which is smaller. After a model on the AI chip is closed, its memory comes back about a second later, not at once, so an app that loads the next model straight away sees about 2 GB less than it should for that second, and can allow a shorter conversation than it needed to ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f124)).

## The details, for engineers

The story above is complete without this section. These are the exact names and numbers.

- **The two counts.** `MemAvailable` from `/proc/meminfo` is the first count. Android's "Free RAM" is the second, as `dumpsys meminfo` shows it. I took both before and after the load, with the list of processes that went away.
- **The budget.** `MemAvailable` less Android's low-memory threshold, the projector's file (0.67 GB), the whole prompt cache (1 GB) and the 512 MiB reserve. The reserve is `ModelConfig.memoryReserveMib`, and the app can change it ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d45)). The result was about 2 GB at the moment I measured.
- **What I ran.** Upstream llama-server, build b12352, with Qwen3.5 4B and its F16 projector on the NPU at a context of 4096 tokens. The model took about 3.45 GB, and `MemAvailable` fell to 2.2 GB.
- **The new default.** `ModelConfig.memoryCheck` chooses. `MemoryCheck.Warn` is the default. When even 4096 tokens do not fit, it loads at the smallest context, or at a smaller `UpTo` ceiling, without the budget, and `LoadReport.memoryWarning` carries the check's numbers. `MemoryCheck.Refuse` keeps the old failure, `InsufficientMemory`. `Fixed` has no check, as before. `estimateFit` still reports `fits = false` before a download.
- **The risk.** It is the one the earlier decision named: a model that does not fit now fails in the load itself, or through Android's low-memory killer, which ends the app without an exception.
- **Where this is written down for app developers.** The SDK guide's section on [context size](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#context-size).
- **What I did not test.** One phone, one model, one moment, with the apps I happened to have open. I did not count how often the refusal would have fired across a day.

If you want the longer story of where a model's memory goes, [the earlier post](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/) follows one model through the load.
