---
title: Going to the home screen does not tell an Android app to free its memory
description: When you leave an app, Android tells it at once that its screen is hidden. In my test it never asked the app to give memory back, because memory was not short. That decides when an app should let go of its AI model.
pubDate: 2026-12-06
type: note
tags: [Android, memory, Llama Bro]
sources:
  - docs/research/findings.md#f134
  - docs/decisions.md#d59
  - docs/design/demo-app.md#46-the-models-memory
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/runtime/BackgroundRelease.kt
derived:
  - { value: "0.72", from: "1505.92 - 1505.20" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is like LM Studio for your phone: you download an open AI model and run it on the phone, with nothing sent to a server. A loaded model takes gigabytes of the phone's memory, so the app has to decide when to let it go. The obvious moment is when you go back to the home screen. I measured what Android tells an app at that moment, and it is less than I expected.

## What Android sends

While an app is running, Android can send it short notes about memory. Each note carries a number, its level. Two levels matter here:

- **Level 20** says the app's screen is no longer visible.
- **Level 40** says Android is moving the app towards the group of apps it closes first when it needs memory.

I made the demo app, the free app that comes with Llama Bro, write down every such note it received. Then I pressed Home on an emulator, a phone simulated on my computer, running Android 15. Level 20 arrived 0.72 seconds later. Then nothing came for the next 5 minutes 40 seconds. No level 40.

Android's own list of running apps agreed. After those 5 minutes 40 seconds it still had the demo app down as the app I had used just before, not as one to close. On my phone, with the version of the app people install, I looked 3 minutes after Home. It was the same: still the app used just before.

So going to the home screen tells an app only that it is out of sight. It does not ask it to give memory back. Level 40 comes when memory runs short, and this test had plenty to spare. It was one test, on one emulator and one phone, on one day. I did not try a phone that was short of memory.

## What I do with it

The demo app frees the model at once when a note of level 40 or higher arrives. It does nothing on level 20. A timer covers that case instead: when you leave the app, it keeps the model for the time chosen in its Settings, which is a minute by default, or 5 minutes, or until Android needs the memory. Under every choice it never frees the model while a reply is still being written.

The timer is the reason to wait for level 40. The minute is there so that a quick look at another app leaves the model ready when you come back. Level 20 arrives on every Home, so freeing the model on it would mean loading it again after every quick look. Level 40 comes when Android starts pushing the app out, which is when the memory matters. The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f134) has the measurements and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d59) has the wider reasoning.

## The details, for engineers

The story above is complete without this.

- **The notes** are `onTrimMemory` calls on the `Application`: level 20 is `TRIM_MEMORY_UI_HIDDEN`, level 40 is `TRIM_MEMORY_BACKGROUND`.
- **The emulator run** used a debug build with a log in `onTrimMemory`. Home was at uptime 1505.20 s and level 20 at 1505.92 s. After 5 min 40 s with nothing else, `dumpsys activity processes` showed `oom adj … cur=700` and `curProcState=15`: the previous app.
- **The phone run**, the same day with a release build, showed `oom adj … 450`, `curProcState=15` and `trimMemoryLevel=0` 3 minutes after Home.
- **The policy** is the app's, not the SDK's, and lives in `BackgroundRelease`. It watches the process lifecycle, so moving between the app's own screens never counts. On stop it starts the timer; on `TRIM_MEMORY_BACKGROUND` or above while in the background it frees the model at once. If a reply is under way, the release waits until it ends. The SDK itself knows nothing of the app lifecycle.
