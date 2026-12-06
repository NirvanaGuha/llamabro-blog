---
title: Testing an AI chat screen without a phone or an AI model
description: To check a chat screen that talks to an AI model, an app's tests needed a real phone and a downloaded model. A scripted stand-in for the model lets the same checks run on a developer's computer.
pubDate: 2026-12-06
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f39
  - docs/research/findings.md#f54
  - docs/decisions.md#d27
  - README.md#testing
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, and its main part is a library: ready-made code a developer puts inside their own app. A chat screen built on it shows what you type, shows the answer as it arrives, and handles the awkward moments, such as the conversation running out of room: a model can only hold so much of a chat at once, and a long one fills it. Those awkward moments are where a screen breaks, so a developer wants automatic tests for them. I found that the app's tests could not run without a real phone and a real model file.

## Why they could not

The parts of the library that a chat screen talks to are locked on purpose. [An app's own test code cannot create them](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f39), so the only way to run the screen was to load a real model on a real phone.

## What I did instead

I added a small separate piece for tests, [described in one line in the README](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/README.md#testing): a scripted engine behind the real library. The engine is the part that would normally run the model; the scripted one runs no model and simply gives the answers a test has written for it. The test says what the model will answer, and everything else runs as it does in the app. [The decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d27) says why it is built this way. The real conversation code runs on top of the fake engine, so the test checks that code, not a copy of it. And the library's own classes stay locked, which means I can add to them later without breaking anybody's app.

## What eight tests cover

I wrote [eight tests for it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f54), recorded on 2026-11-05. Between them they check:

- a screen that gets a plain text reply
- the model asking the app to run a piece of the app's own code, and the app running it
- the conversation running out of room, being summarised, and carrying on, which took 6 chat requests in all, the summary among them
- the order in which things happen
- a request for a complete answer failing when the model is cut off before it finishes
- a question nobody scripted an answer for, which fails with the message "no reply scripted"
- the size of the conversation's room
- reading the details a model sends back when it asks for something, including ones nested inside others

None of these needs a phone or a model file.

## What this does not cover

A scripted answer is only what I scripted. These tests show that the screen and the conversation code behave when the model says a given thing. They say nothing about what a real model says, or how fast it says it. That still takes a phone.

## The details, for engineers

The note above is complete without this part.

In an app's test, from the README:

```kotlin
val fake = FakeLlamaBro { reply { content("Hello!") } }
val viewModel = ChatViewModel(fake.llamaBro)
```

The engine's interfaces are public, but only behind an opt-in marker at the error level, `@InternalLlamaBroApi`, so app code that touches them does not compile without `@OptIn`. The testing module opts in on `FakeLlamaBro` alone, and the eight tests use none of it. The API dump does not show the marker, so a reader of that file has to know the `internal` package is the seam. The SDK's own tests keep a separate fake for finer control: closes that block, races between cancelling and finishing, load progress.
