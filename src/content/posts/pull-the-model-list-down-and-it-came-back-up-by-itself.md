---
title: Pull the model list down and it came back up by itself
description: In Llama Bro's chat, dragging the list of models down made it slide away, wait half a second and rise again, and a second fault made the list shake under the finger. Neither showed up on the emulator. How I found both from a phone recording, and the two changes that fixed them.
pubDate: 2026-12-06
type: breakdown
tags: [Android, testing, Llama Bro]
draft: true
sources:
  - docs/research/findings.md#f215
  - docs/research/findings.md#f216
  - docs/research/findings.md#f118
derived:
  - { value: "6", from: "0.2 * 30" }
  - { value: "15", from: "0.5 * 30" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app you can install and chat in. In that chat there is a list of the models on your phone, and you open it to pick which one answers. It slides up from the bottom of the screen, and you close it by dragging it down.

On my phone, dragging it down did something strange. The list slid fully out of sight in about 0.2 s. It stayed gone for about 0.5 s. Then it rose all the way back up, as if I had never touched it. Every time.

This post is about that fault and a second one next to it, where the same list shook under my finger. I could not see either on the emulator, the pretend phone I test on my computer. I found both by filming my real phone.

## The short version

- A panel that slides up from the bottom of a phone screen is called a bottom sheet. The list of models is one.
- Dragging it down closed it, and then a piece of code inside the sheet opened it again. Nothing in the chat asked for that.
- A second fault made the sheet shake: its rows stood still for a few frames, then jumped. The cause was Google's own sheet changing the space at the top of the sheet while it moved.
- Both only showed up on a real phone, because they depend on timing. I fixed them by changing two rules, and checked the second one on the emulator.

## What it looked like

I recorded 30 s of the screen on my phone, a OnePlus 13, and read the video a frame at a time. The recording ran at 30 frames a second, so 0.2 s is about 6 frames of the sheet sliding away, and 0.5 s is about 15 frames of an empty bottom of the screen before it returned ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f215)).

```sketch
kind: flow
alt: Dragged down, the sheet slides away in about 0.2 seconds, stays gone for about 0.5 seconds, then rises again.
caption: The model list on my OnePlus 13, read from a screen recording at 30 frames a second.
steps:
  - { label: Slides away, note: about 0.2 s }
  - { label: Stays gone, note: about 0.5 s, tone: soft }
  - { label: Rises again, note: nobody asked, tone: warm }
```

The first thing I checked was whether the chat reopened it. Nothing in the chat does. So the sheet had brought itself back.

## Where the sheet reopened itself from

Some background. A sheet that is closed by a drag goes through two steps. First it slides off the screen. Then Android's sheet code, which is Google's Material toolkit, tells the app "this sheet was dismissed", and the app takes it away for good. Between those two steps the sheet is out of sight but still there.

An older fix of mine ran in exactly that gap. A model sheet in Llama Bro (the one opened from "Get models") had once been found stuck low on the screen, with its size cards and Get button below the edge of the screen. It opens showing "Looking at the sizes…" and grows into the cards when the list arrives, and Material kept the position it had when the content was short. 1 in 8 first opens did it in one trial, 1 in 3 in another, and the end-to-end test failed on it three times ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f118)).

My fix was a rule inside the sheet: whenever the content's height changes, expand the sheet again to fit it. After it, 27 of 27 cold opens were right, against 2 of 11 before.

The rule had a hole. It allowed the expand whenever the sheet was not visible. I had meant that to cover a sheet that was still opening. But a sheet that had just finished sliding away is also not visible, and it had not yet been dismissed. So if anything made the sheet think its content had changed height at that moment, it opened the sheet again.

## Why the height seemed to change

Something did make it think so, and only on a tall sheet. With several models in it, the list is tall enough to reach up under the status bar, the strip at the top of the screen with the clock and the battery.

Material pads the inside of a sheet by the height of that strip, less however far the sheet has moved. So while the sheet slides, the padding changes. The height I had been measuring was "the room the sheet gave the content", which includes that padding. A sliding sheet therefore looked to my rule like a sheet whose content had just changed height, and the rule said "expand".

This is also why it needed the phone. The race is between the sheet finishing its slide and Material announcing the dismissal, and the emulator never lost it. The same drag on the emulator passed before the fix and after it. A test there could not tell me whether the fault was gone.

I do not know what the 0.5 s wait is made of. The record does not say, and I did not chase it, because removing the cause removed the symptom.

## The fix

Two changes.

- **A sheet that has been seen and is going or gone is never expanded again.** Once the person has seen it, closing it is their decision, and nothing inside it may undo that. A sheet still opening, or open, still grows to fit new content, as before. This rule I could test directly, without the timing: `SheetReexpandTest` feeds it each case and checks the answer.
- **The content's height is measured inside the sheet's scroll, as its own height, and not as the room it was given.** Sliding then changes nothing the rule can see.

## The shaking

While reading the same recording I saw a second fault. Dragged up or down, the sheet's rows stood still for a few frames and then jumped about 10 px in a frame ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f216)).

It is the same padding. When the sheet reaches the status bar, every pixel of the drag changes the padding by one pixel in the opposite direction. The sheet's edge moves under the finger, but the rows inside are pushed back by exactly as much, so they hold still. The sheet's height changes with every frame too, and so do the points it settles to.

Plain sheets took Google's default padding, the top included. The sheets that can grow by scrolling (a model's card) had already dropped the top padding to cure another symptom of the same thing: their first height came out too tall by the height of a status bar. I now drop it on every sheet.

A sheet that reaches the status bar is instead capped at the screen's height less the status bar, the handle at the top and the navigation bar at the bottom. Anything taller scrolls.

This one I could reproduce on the emulator. I dragged a 14-row sheet slowly down and back up. Before the fix the rows stood still for four frames. After it they moved with the finger.

## What is still open

I tested one phone. The fault came from the timing of that phone's screen, which runs at 120 Hz, and I cannot say how often it would show on others, or whether a slower phone would show it more. The records do not hold a second recording of the fixed sheet on my phone: the evidence for the first fix is the rule's own test and the cause, not a repeat of the drag that failed.

There is also a lesson I did not enjoy. The test that guards my first fix of this sheet could not have caught the second problem, because the fault lives in a gap that only a real phone's timing opens.

## The details, for engineers

Everything above is the whole story. This section holds the code and the exact figures.

- **The phone and the tools.** OnePlus CPH2649 at 120 Hz, a 30 s screen recording read at 30 frames a second, on 2026-12-04, and Material 3's source at version 1.4.0. The emulator was API 35.
- **The rule that let it back in.** `DemoSheet` runs a `LaunchedEffect` keyed on the content's height. It waits a frame so the sheet registers the new height, then calls `sheetState.expand()` if the rule allows. The old rule was only `!goingHidden`.
- **The rule now.** `shown` becomes true the first time the sheet is visible, and `reexpands` is:

```kotlin
internal fun reexpands(goingHidden: Boolean, visible: Boolean, shown: Boolean): Boolean =
    !goingHidden || (!visible && !shown)
```

- **The three cases it tests.** Open, or opening and not yet seen: expand. Before its first show starts: expand. Closed by a drag, or sliding down, after it was seen: stay down.
- **Material's padding.** `ModalBottomSheet` applies `consumeWindowInsets(top = offset)` before `windowInsetsPadding`, so the top padding is the status bar less the sheet's offset. Llama Bro passes `contentWindowInsets` with only the bottom side of `safeDrawing`.
- **The cap.** `fullBodyPx` is the window's height less the status bar, the handle and the navigation bar:

```kotlin
internal fun fullBodyPx(windowPx: Int, statusBarPx: Int, navigationBarPx: Int, handlePx: Int): Int =
    windowPx - statusBarPx - handlePx - navigationBarPx
```

- **The guards.** `SheetReexpandTest` (the rule) and `TallSheetDragTest` (the emulator drags, including a slow drag down and back up that checks the rows move with the finger on every frame).

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the demo app that holds this sheet is described on the [project page](/projects/llama-bro/).
