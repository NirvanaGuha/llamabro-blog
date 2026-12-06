---
title: Why I reused a finished program's code instead of writing my own
description: To run an AI model inside a phone app, I could have written the plumbing myself or used code that the makers of the free engine underneath already maintain. I used theirs, and here is the measured case for it, and what it costs.
pubDate: 2026-12-06
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/decisions.md#d12
  - docs/research/findings.md#f1
  - docs/research/findings.md#f2
  - research/p0/results/t1-sizes.md
  - research/p0/results/session1.md#verdict-d12-passes-on-every-test-run-so-far
  - research/p0/README.md#method
  - docs/architecture.md#35-trade-offs
  - CONTRIBUTING.md#ground-rules
derived: []
asides: []
---

When you can run someone else's maintained code instead of rewriting it, run it, and pay for the dependency with tests. That is what I did in [Llama Bro](/projects/llama-bro/), my project for running AI models on an Android phone itself, with nothing sent over the internet, and I think the measurements back it.

## The choice

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running a model. llama.cpp also ships a ready-made server program, called llama-server. Other programs send it questions over the network, and it sends back answers.

A phone app does not want a server beside it, so I had two ways to use what llama-server knows.

The first was to write my own layer on top of the bare engine. The engine is the part that reads text and produces text, and nothing more. Everything an app needs around it would be mine to write and keep working: remembering what a conversation has already read so it is not read again, a speed-up that guesses several words ahead and checks them, pictures as input, and turning the model's raw output into tidy answers, tool requests and formats an app can use. The decision record puts the cost in one phrase: maintaining all of it "indefinitely".

The second was to take the code llama-server itself uses for all of that and call it directly from inside the app. That code takes plain data in and gives plain data back, so it needs no network connection. I call it the in-process version, meaning it runs inside the app, not beside it ([the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d12)).

I took the second. Rewriting looks like control, but what I would have bought is a second copy of work other people already do and keep fixing.

## What it gave me

Reuse is only a good idea if the copy behaves like the original. So I checked, on one phone, a OnePlus 13, with one model, Qwen3.5 4B. I sent the same 20 requests to llama-server and to the in-process version, on the phone's ordinary processor and on its AI chip. The answers were identical, letter for letter, every time. On the AI chip, where I also measured speed and memory, those matched too. At its peak the original used 744 MB of memory and the in-process version 742 MB. Across the prompt lengths I tried, the in-process version was between 0.4% slower and 1.8% faster, each figure the middle of three or four runs, and that is inside the spread between repeated runs of the original ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f1)). I wrote the whole check up in [an earlier post](/blog/does-the-app-s-version-of-llama-server-answer-exactly-like-the-real-one/).

The features I did not want to write came with it. Over 13 turns of chat, ten in one conversation, two in a second and one back in the first, the in-process version and the original agreed on how much of each turn was new and how much was already remembered, and gave the same answers ([the test's method](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/README.md#method)). The request with a picture in it matched. The tool requests and answers in a fixed format matched too.

The part I left out is the web layer, the code that listens on the network. Both sides share the engine's own files, so the fair comparison is what each adds on top of them. In the build I measured, llama-server's own file, which holds the web layer together with the server code I reuse, comes to 6.25 MB. My test build of the in-process version, which holds the same server code without the web layer, adds 1.27 MB. Both were measured on the same build, with the same tool removing the debugging information ([the sizes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/results/t1-sizes.md), [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f2)).

```sketch
kind: bars
alt: What each adds on top of the files both share. llama-server's own file, with its web layer, is 6.25 megabytes. The in-process version is 1.27 megabytes.
caption: What each adds on top of the files both share, with debugging information removed the same way. llama.cpp build b12052 for Android.
unit: MB
bars:
  - { label: "llama-server, with its web layer", value: 6.25 }
  - { label: The in-process version, value: 1.27, tone: warm }
```

The saving in the file an app ships is a few megabytes, and I claim no more than that. What it did was remove any size reason to keep a web layer in a phone app.

## What it costs

The code I call is not meant to be called this way. It is not a public, promised part of llama.cpp, and it changes often from one version to the next ([the design notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/architecture.md#35-trade-offs)). The decision record calls my dependence on it small, and it is, but it is not zero.

I pay for it in tests. Every time I move to a newer llama.cpp, my code has to build against it, and a set of checks has to pass that sends the same requests to my version and to llama-server and expects the same answers ([the project's ground rules](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#ground-rules)). That is work I do every upgrade. Rewriting would have cost me that work and more, since I would also have written and maintained the code being checked.

## The strongest objection

A fair objection is that I tested one phone, one model and 20 requests, and that a quiet change in a later release could break the match without my seeing it. That is true. The check is only as wide as its requests, and I describe in the earlier post one mistake it could not see, because both sides shared it.

But the answer to a check that is too narrow is a wider check, which I can afford to run on every upgrade precisely because I kept the original to compare against. A hand-written layer would have nothing to compare with. I would be testing my own opinion of how llama-server ought to behave.

## Where this stops

This is an argument about this case. The code was maintained by the same people who make the engine, it already took plain data rather than a network connection, and I could measure the copy against the original. If one of those were missing, I would think again. It is not a rule that reuse always wins.

The code and the checks are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
