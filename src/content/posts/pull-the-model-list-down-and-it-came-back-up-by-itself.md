---
title: Pull the model list down and it came back up by itself
description: In Llama Bro's chat, dragging the list of models down made it slide away, wait half a second and rise again, and a second fault made the list shake under the finger. The first never happened on the stand-in phone I test on my computer. How I found both from recordings of my phone's screen, and the changes that fixed them.
pubDate: 2026-12-06
type: breakdown
tags: [Android, testing, Llama Bro]
sources:
  - docs/research/findings.md#f215
  - docs/research/findings.md#f216
  - docs/research/findings.md#f118
  - demo/designsystem/src/main/kotlin/com/suhel/llamabro/demo/designsystem/components/DemoSheet.kt
  - demo/designsystem/src/main/kotlin/com/suhel/llamabro/demo/designsystem/components/SheetBodies.kt
  - demo/designsystem/src/test/kotlin/com/suhel/llamabro/demo/designsystem/components/SheetReexpandTest.kt
  - demo/designsystem/src/androidTest/kotlin/com/suhel/llamabro/demo/designsystem/TallSheetDragTest.kt
derived:
  - { value: "6", from: "0.2 * 30" }
  - { value: "15", from: "0.5 * 30" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app you can install and chat in. In that chat there is a list of the models on your phone, and you open it to pick which one answers. It slides up from the bottom of the screen, and you close it by dragging it down.

On my phone, dragging it down did something strange. The list slid fully out of sight in about 0.2 s. It stayed gone for about 0.5 s. Then it rose all the way back up, as if I had never touched it. Every time.

This post is about that fault and a second one next to it, where the same list shook under my finger. I could not make the first one happen on the emulator, the pretend phone I test on my computer. I found both by recording my real phone's screen.

## The short version

- A panel that slides up from the bottom of a phone screen is called a bottom sheet. The list of models is one.
- Dragging it down closed it, and then a piece of code inside the sheet opened it again. Nothing in the chat asked for that.
- A second fault made the sheet shake: its rows stood still for a few frames, then jumped. The cause was Google's own sheet changing the space at the top of the sheet while it moved.
- The first fault only showed up on a real phone, because it depends on timing. The shaking I could reproduce on the emulator. Changes to the sheet's code fixed both.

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

Nothing in the chat reopens it. So the sheet had brought itself back.

## Where the sheet reopened itself from

Some background. A sheet that is closed by a drag goes through two steps. First it slides off the screen. Then Android's sheet code, which is Google's Material toolkit, tells the app "this sheet was dismissed", and the app takes it away for good. Between those two steps the sheet is out of sight but still there.

An older fix of mine ran in exactly that gap. A model sheet in Llama Bro (the one opened from "Get models") had once been found stuck low on the screen, with its size cards and Get button below the edge of the screen. It opens showing "Looking at the sizes…" and grows into the cards when the list arrives, and Material kept the position it had when the content was short. It did this in 1 of 3 first opens in one trial and 1 of 8 in another, and the automatic test that walks through the whole app failed on it three times ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f118)).

My fix was a rule inside the sheet: whenever the content's height changes, expand the sheet again to fit it. Before it, 2 of 11 first opens had stuck low. After it, 27 of 27 were right.

The rule had a hole. It allowed the expand whenever the sheet was not visible. That covered a sheet still opening, which was the point. But a sheet that had just finished sliding away is also not visible, and it had not yet been dismissed. So if anything made the sheet think its content had changed height at that moment, it opened the sheet again.

## Why the height seemed to change

Something did make it think so, and only on a tall sheet. With several models in it, the list is tall enough to reach up under the status bar, the strip at the top of the screen with the clock and the battery.

Material leaves empty space, called padding, inside the top of a sheet: the height of that strip, less however far the sheet has moved. So while the sheet slides, the padding changes. The height I had been measuring was "the room the sheet gave the content", which includes that padding. A sliding sheet therefore looked to my rule like a sheet whose content had just changed height, and the rule said "expand".

This is also why it needed the phone. The race is between the sheet finishing its slide and Material announcing the dismissal, and the emulator never lost it. The same drag on the emulator passed before the fix and after it. A test there could not tell me whether the fault was gone.

I do not know what the 0.5 s wait is made of. The record does not say.

## The fix

Two changes.

- **A sheet that has been seen and is going or gone is never expanded again.** Once the person has seen it, closing it is their decision, and nothing inside it may undo that. A sheet still opening, or open, still grows to fit new content, as before. This rule I could test directly, without the timing: a small automatic test feeds it each case and checks the answer.
- **The rule now measures how tall the list itself is, not how much room the sheet gives it.** Sliding then changes nothing the rule can see.

## The shaking

A second recording showed a second fault. Dragged up or down, the sheet's rows stood still for a few frames and then jumped about 10 pixels (the tiny dots the screen is made of) in a frame ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f216)).

It is the same padding. When the sheet reaches the status bar, every pixel of the drag changes the padding by one pixel in the opposite direction. The sheet's edge moves under the finger, but the rows inside are pushed back by exactly as much, so they hold still. The sheet's height changes with every frame too, and so do the points it settles to.

Plain sheets took Google's default padding, the top included. The sheets that can grow by scrolling (a model's card) had already dropped the top padding to cure another symptom of the same thing: their first height came out too tall by the height of a status bar. I now drop it on every sheet.

Instead, a plain sheet's body is capped at the screen's height less the status bar, the small grab bar at the top of the sheet and the strip at the bottom of the screen where Android's back and home controls sit. Anything taller scrolls.

This one I could reproduce on the emulator. I dragged a 14-row sheet slowly down and back up. Before the fix the rows stood still for four frames. After it they moved with the finger.

## What is still open

I tested one phone, which redraws its screen 120 times a second. The first fault needed that phone's timing, and I cannot say how often it would show on others. The records do not hold a second recording of the fixed sheet on my phone: the evidence for the first fix is the rule's own test and the cause, not a repeat of the drag that failed.


## The details, for engineers

Everything above is the whole story. This section holds the code and the exact figures.

- **The phone and the tools.** OnePlus 13 (CPH2649) at 120 Hz, two screen recordings read at 30 frames a second (the first 30 s long), on 2026-12-04, and the source of Material's `ModalBottomSheet` at version 1.4.0. The emulator was API 35.
- **The rule that let it back in.** `DemoSheet` runs a `LaunchedEffect` keyed on the content's height. It waits a frame so the sheet registers the new height, then calls `sheetState.expand()` if the rule allows. The old rule allowed an expand whenever the sheet was not visible.
- **The rule now.** `shown` becomes true the first time the sheet is visible, and `reexpands` is:

```kotlin
internal fun reexpands(goingHidden: Boolean, visible: Boolean, shown: Boolean): Boolean =
    !goingHidden || (!visible && !shown)
```

- **The cases it tests.** Open, opening and not yet seen, or before its first show starts: expand. Closed by a drag, or sliding down, after it was seen: stay down.
- **Material's padding.** `ModalBottomSheet` applies `consumeWindowInsets(top = offset)` before `windowInsetsPadding`, so the top padding is the status bar less the sheet's offset. Llama Bro passes `contentWindowInsets` with only the bottom side of `safeDrawing`.
- **The cap.** `fullBodyPx` is the window's height less the status bar, the handle and the navigation bar:

```kotlin
internal fun fullBodyPx(windowPx: Int, statusBarPx: Int, navigationBarPx: Int, handlePx: Int): Int =
    windowPx - statusBarPx - handlePx - navigationBarPx
```

- **The guards.** `SheetReexpandTest` (the rule, on the computer) and `TallSheetDragTest` (the emulator drags, including a slow drag down and back up that checks the rows move with the finger on every frame).

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the demo app that holds this sheet is described on the [project page](/projects/llama-bro/).
