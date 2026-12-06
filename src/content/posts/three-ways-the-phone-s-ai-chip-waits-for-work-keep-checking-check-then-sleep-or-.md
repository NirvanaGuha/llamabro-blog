---
title: "Three ways a phone can wait for its AI chip: keep checking, check then sleep, or sleep"
description: When a phone's AI chip runs a model, the main processor waits for each result. On my test phone, waiting by sleeping made speech 37 to 40% slower than waiting by checking. Chat barely changed.
pubDate: 2026-12-06
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f220
  - research/ph/polling/results-2026-12-04.md
  - docs/decisions.md#d259
  - docs/decisions.md#d90
  - sdk/README.md#dependency-injection
derived:
  - { value: "37", from: "(1.83 - 1.15) / 1.83 * 100" }
  - { value: "40", from: "(1.82 - 1.10) / 1.82 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. On a phone like my OnePlus 13, a model's maths can run on the NPU, the phone's chip built for AI. While the AI chip works, the phone's main processor has to wait for each result. How it waits turns out to matter. This note compares three ways, on one phone.

## The three ways

Think of waiting for a parcel.

- **Always checking.** You stand at the door and look the whole time. You see the parcel the moment it arrives, but you do nothing else. Engineers call this polling, and Llama Bro's `npuPolling` option turns it on.
- **Check, then sleep.** You stand at the door for up to 50 milliseconds. If nothing has come, you go to sleep until the doorbell rings. This is what llama.cpp, the free, open-source program Llama Bro is built on, does by default since its build b12979.
- **Sleep.** You go to sleep straight away and wait for the doorbell. This was llama.cpp's default before, at build b12653.

Checking keeps the main processor busy the whole time. Sleeping lets it rest.

## What I measured

Speech first. I asked the phone to read out the same text once in each mode, and then did the whole round again. The result is in times real time: 1.81 means the speech was made 1.81 times faster than it takes to play it.

```sketch
kind: bars
alt: In the first round, always checking made speech at 1.83 times real time, check then sleep at 1.81 and sleeping at 1.15. In the second round, 1.82, 1.81 and 1.10.
caption: Speech on a OnePlus 13's AI chip, one request per mode in each of two rounds.
unit: times real time
bars:
  - { label: "Always checking, round 1", value: 1.83, tone: soft }
  - { label: "Always checking, round 2", value: 1.82, tone: soft }
  - { label: "Check, then sleep, round 1", value: 1.81, tone: soft }
  - { label: "Check, then sleep, round 2", value: 1.81, tone: soft }
  - { label: "Sleep, round 1", value: 1.15, tone: warm }
  - { label: "Sleep, round 2", value: 1.10, tone: warm }
```

Sleeping made speech 37% slower than always checking in the first round, and 40% slower in the second. Checking first, then sleeping, kept nearly all of the speed of always checking in both rounds.

Chat was different. I ran each mode for five minutes, one request after another, twice. The phone wrote its replies at about 16.6 small pieces of words a second (the pieces a model writes in, called tokens) with check-then-sleep and with always checking, and at 16.2 when sleeping. That is hardly a difference.

## What this does not say

- **That always checking is faster than check-then-sleep.** Each speech figure is one request, and those two differ by a hundredth or two, which could be chance. The drop when sleeping showed in both rounds.
- **Anything about heat or battery.** In every mode the chat run made the phone hot enough to slow itself down to cool off, so the chat speeds above are a hot phone's speeds. The phone got far too hot, so I do not run long loads on it any more. The run cannot say which mode runs hotter. The phone stayed on its charger, so I did not measure energy either.
- **Anything beyond one phone and one build.** This is a OnePlus 13 at llama.cpp's build b12979.

## What I did about it

In [an earlier post](/blog/how-a-voice-that-spoke-at-1-7-times-real-time-reached-2-4-on-the-phone-s-ai-chip/) I turned always checking back off, because at that time llama.cpp's default was to sleep and checking ran the chip hotter. That post measured speech with my own changes to llama.cpp, which have since moved to a side branch, so its numbers are not comparable to these.

Now llama.cpp's own default checks first, and Llama Bro follows it. With `npuPolling` off, which is how it ships, Llama Bro sets nothing and the check-then-sleep default applies. Turning it on makes the main processor always check, and at this build that no longer makes a measurable difference to speech or chat. The reasons are in [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259).

An app developer turns it on like this:

```kotlin
LlamaBroConfig { npuPolling = true }
```

The numbers are in [the full finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f220).
