---
title: Only one of ten apps that run a chatbot on your own device tries to stop it repeating itself
description: I read the documents of ten apps that run an AI chatbot on your own computer or phone. One switches on a guard against the chatbot repeating itself, and four put no limit on how long a reply can run. A phone app should end a stuck reply on its own.
pubDate: 2026-12-06
type: opinion
tags: [Llama Bro, defaults, sampling]
sources:
  - docs/research/findings.md#f136
  - docs/research/findings.md#f113
  - docs/decisions.md#d60
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
derived: []
asides: []
---

A phone app that runs an AI chatbot should end a stuck reply by itself, without waiting for the person to press Stop. Of ten well-known apps that run a chatbot on your own device, four let a reply run with no limit from the start, and only one switches on a guard against repeating. I think that is the wrong default for a phone.

I build [Llama Bro](/projects/llama-bro/), which runs AI chatbots on an Android phone with nothing sent over the internet. Before deciding how its settings should start out, I read how ten other apps of this kind behave. They were Jan, GPT4All, Ollama, LM Studio, Open WebUI, KoboldCpp, PocketPal, ChatterUI, Google AI Edge Gallery, and llama-server, the free program Llama Bro itself uses to run its models. I read their documentation, and for a few of them their source code, on 14 November 2026. This was reading, not testing.

## What the ten do

Two settings matter here.

The first is a limit on how long a reply may be. Without one, a chatbot that never reaches a natural end keeps writing. Jan, Ollama, llama-server and PocketPal have no limit by default. GPT4All stops a reply at 4,096 tokens, which are the small pieces of words a model writes in, roughly a word or part of one each. Google AI Edge Gallery stops at 1,024 or 4,096 depending on the model. For the other four, my notes do not record whether a reply has a limit.

The second is a repeat guard: a setting that makes a model less likely to say again what it has just said. In what I read, only GPT4All has one switched on from the start, a repeat penalty of 1.18. For the rest, the documents and code I read showed none on by default.

## Why it matters more on a phone

A small model, the kind that fits on a phone, can get stuck. On a OnePlus 13, the smallest model Llama Bro suggests, Qwen3.5 0.8B, got stuck on three tries out of four at one simple question, writing the same thing again and again until Stop was pressed. [I told that story in an earlier post](/blog/a-small-model-repeated-itself-for-ten-minutes-and-nothing-in-the-app-could-stop-/). The model's makers warn that this size gets stuck more than its larger siblings.

That is one model, one phone and one question, so I am not saying how often it happens in general. What it showed me is that getting stuck is an ordinary event for a model of this size, not a rare one, and that with no limit and no guard, Stop is the only way out.

## Why a limit is the right fix

A repeat guard only makes getting stuck less likely. A length limit ends it. A model that still gets stuck stops at the limit, instead of whenever someone gives up.

The background reading for this decision found that chatbot services run on a company's own servers always cap how much a reply may write, so a limit is not an odd thing to ask of an app.

So in Llama Bro every reply has a limit: about 2,000 tokens for the answer, plus a separate allowance for the model's reasoning that depends on the Think setting. A reply that reaches it is kept and marked "Stopped at the length limit." Each suggested model also starts with the settings its makers recommend, rather than generic ones, and for Qwen3.5 those include a guard against repeating.

## The fair objection

The strongest objection is that a limit cuts off an honest long answer. A person who asked for a long story or a long piece of code does not want it stopped halfway.

That is true, and a bare limit would be a bad default. One thing makes it acceptable. A reply that stops at the limit offers Continue, which sends the chat back so that the model carries on from where it stopped. A long answer that was merely long costs one tap. A stuck one ends at the limit, and the person is told why it stopped instead of waiting. The limit can also be changed in Settings, including to no limit.

Of the ten, only KoboldCpp documents continuing a cut reply, and LM Studio has it in its developer mode. A limit without a way to continue would be the version of this that deserves the objection.

## What I did not check

Some things the documents did not show me. LM Studio's in-app settings panel and its reset were on pages that were missing. I did not check the fields on the chat page llama-server can show in a browser, PocketPal's settings for a single chat, or ChatterUI's defaults. So ChatterUI could have a guard on that I did not see, and any of these apps could be doing more than its documentation says. Treat "only one of ten" as what the documents and code I read said on 14 November 2026.

If you build one of these apps, the choice is yours. For a phone, I would start with a limit and a way to continue, and let people turn the limit off.
