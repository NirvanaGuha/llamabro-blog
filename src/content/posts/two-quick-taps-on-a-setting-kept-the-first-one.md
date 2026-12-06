---
title: Two quick taps on a setting kept the first one
description: In Llama Bro's demo app, tapping one choice and then another a moment later could save the first and show the second. How a test that failed two runs in five led me to it, and the small queue that fixed it.
pubDate: 2026-12-06
type: breakdown
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f228
  - docs/research/findings.md#f226
  - docs/release-notes.md#221-alpha
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/runtime/OrderedWrites.kt
  - demo/app/src/test/kotlin/com/suhel/llamabro/demo/ui/settings/SettingsViewModelTest.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets you download an AI model and run it on your Android phone, with nothing sent to a server. It comes with a demo app anyone can install. The app has a Settings screen, and one setting on it picks which of the phone's chips runs the model. The choices include the chip built for AI (called the NPU) and "Automatic", which lets the app decide.

This post is about a bug in how that screen remembered your choices. If you tapped one choice and then another a moment later, the app could remember the first and show you the second. It was found because a test failed about two runs in five, and it stopped a release.

## The short version

- Pick the AI chip and then "Automatic" quickly, and the app could end up remembering the AI chip while the screen said Automatic.
- When that happened the app also reloaded the AI model for a choice you had already changed.
- The cause was that each choice was saved separately, and nothing made the saves happen in the order you tapped.
- The fix is a small queue that saves a screen's choices one after another, in order. A new test that changes one setting 50 times in a row failed 4 runs in 10 before the fix, and the tests passed in 20 of 20 rounds after it.
- The release that was being built at the time was tagged but never shipped. The next one carries the fix.

## The symptom was a test that sometimes failed

I had just finished a large upgrade of the engine underneath Llama Bro, a free program called llama.cpp that does the actual work of running the model. At the end of the upgrade I ran the automated checks. One of the demo app's tests failed in 2 of 5 runs and passed in the other 3 ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f226)).

A test that always fails points at something. A test that fails some of the time is harder to read. My record of the upgrade called it a flaky test and put it on the list for later. The test uses a stand-in for the real model, and the upgrade had changed nothing on its path.

A release has to pass the same checks, and this test stopped the next one. The release was version 2.2.0-alpha. It was tagged, but its release run stopped at this test, and it was never released ([the release notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/release-notes.md#221-alpha)).

## What the test was doing

The test does what a person might do by accident. While the model is in the middle of writing an answer, it opens Settings, taps NPU, and straight away taps Automatic. Then it checks that the model in memory is still the one that was loaded for Automatic, because Automatic is what is chosen now and nothing needed to change.

Sometimes the test failed. The app had reloaded the model, as if NPU were the choice that counted.

## Why the order went wrong

Saving a setting is not instant. The app writes it to the phone's storage, and that is done in the background. Each of these saves runs as a background job that does not belong to the Settings screen, so that leaving the screen the moment you tap cannot cancel the save.

That solves one problem and causes another. A background job is only a promise that the work will happen. Two jobs started one after the other can run on different threads (think of two workers), and whichever worker gets going first writes first. Often the first tap's job went first. Sometimes it did not.

When it did not, the saves happened in this order: Automatic, then NPU. The last one written wins, so the app remembered NPU while the screen showed Automatic.

```sketch
kind: flow
alt: Two taps in a row, NPU then Automatic, are saved in the wrong order, so the first choice is the one kept.
caption: What could happen when two quick taps became two separate background jobs.
steps:
  - { label: Tap NPU, note: first }
  - { label: Tap Automatic, note: second }
  - { label: Automatic saved, note: its job ran first }
  - { label: NPU saved, note: its job ran last, tone: warm }
```

## Making it fail on purpose

I wrote a second test. It sets the reply length, alternating between Short and Long, 50 times in a row, and then checks that the last choice is the one saved. Before the fix it failed in 4 of 10 runs ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f228)).

## The fix

The saves still run on a background job that leaving the screen cannot cancel, but now through a small queue I called `OrderedWrites`. It runs a screen's saves one after another, in the order they were asked for. A save waits for the one before it. If a save fails, the next still runs.

The Settings screen uses it, and so do the model switcher, its sampling sheet and the model's card.

After the fix, both the 50-choice test and the original chip test passed in 20 of 20 rounds, and the app's full check script passed. Version 2.2.1-alpha carries the fix.

## What I did not test

All of this is on the demo app's own tests, which run on a stand-in for the model rather than the real thing. I did not measure how often a person's two quick taps would have gone wrong on a phone. The 4 in 10 is for a test that changes one setting 50 times in a row, not for a person tapping by hand. What I can say is that the order was not guaranteed, and now it is.

## The details, for engineers

The story above is complete without this part.

Since commit `6cd41810`, Settings, the model switcher's sampling and "Use for new chats" each launch their save as its own job on the app's scope, so that leaving the screen cannot cancel it. That scope uses `Dispatchers.IO` in the app and `Dispatchers.Default` in the tests. Both have several threads, so jobs launched in order may start in any order.

`OrderedWrites` keeps the last job it launched. A new job joins the one before it, then writes:

```kotlin
class OrderedWrites(private val scope: CoroutineScope) {
    private var last: Job? = null

    /** Runs [write] once every write asked for before it has ended; the job ends when [write] does. */
    @Synchronized
    fun launch(write: suspend () -> Unit): Job {
        val before = last
        return scope
            .launch {
                before?.join()
                write()
            }.also { last = it }
    }
}
```

The `@Synchronized` makes the read of `last` and the assignment of the new job one step, so two callers cannot both join the same predecessor. A failed write ends its own job, and `join` returns whether a job ended normally or not, which is why one failure does not stop the next.

The tests that cover it:

- `OrderedWritesTest` shows a write waits for the one before it, deterministically.
- `SettingsViewModelTest.choosingAChipAndBackDuringAReplyKeepsTheModel` is the test that failed 2 of 5 runs at the upgrade's close.
- `SettingsViewModelTest.quickChoicesAreSavedInTheOrderTheyWereMade` is the 50-choice test that failed 4 of 10 before the fix.

The code is in [`OrderedWrites.kt`](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/demo/app/src/main/kotlin/com/suhel/llamabro/demo/runtime/OrderedWrites.kt). You can try the demo app from the [latest release](https://github.com/whyisitworking/llama-bro/releases/latest/download/llama-bro-demo.apk).
