---
title: The app stayed on its logo screen for three hours, because it and its test were each waiting for the other
description: Every automatic test of the Llama Bro demo app froze at the very start, with the logo still showing. Each part was waiting for another, in a circle. How I found it, the fix, and the time limit that makes a freeze cost minutes instead of hours.
pubDate: 2026-12-06
type: breakdown
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f129
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/MainActivity.kt
  - docs/testing.md#demo-checks-demoscriptschecksh
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets you download an AI model onto an Android phone and talk to it, with nothing sent over the internet. It comes with a demo app anyone can install. Before I change that app, I check it with automatic tests: small programs that open the real app on a phone or on a phone emulator on my computer, press its buttons the way a person would, and report whether anything broke.

One day the first of those tests did not fail and did not pass. It just did not finish. The emulator sat on the app's logo screen for about three hours, until I stopped it.

This post is about why, and about the small change that fixed it. The cause was a loop of three things each waiting for the next, and the app itself was fine all along. Opened by hand, it was ready in about 1 s, on the emulator and on a real phone.

## The short version

- When an Android app starts, it shows its logo on a screen of its own, called the splash screen. Mine was told to stay up until the app's first screen had been put together.
- During an automatic test, the app only puts its first screen together when the test lets it. The test only lets it once the app has finished opening. The app only finishes opening once the logo is gone. Each waited for the next, and nothing moved.
- A person opening the app is not affected. The loop only closes under test.
- The fix is that the logo now waits for the app's saved settings and its list of downloaded models to be read, and never for the first screen. If that reading fails, the logo still goes away after 2 s.
- I also gave every test run a time limit, so a freeze like this now fails in minutes.

## What I saw

I ran the full set of checks on the emulator, with the first test being a very small one: it opens the app and checks that the app can see at least one chip to run a model on. It never reported anything.

I took a snapshot of the test program's activity while it hung. It was stuck in the step that starts the app and waits for it to be ready. All the other workers in the program were idle, doing nothing. Android's own report on the screen showed the logo window up, and the app's real window marked as never having drawn anything.

So nothing was busy and nothing was crashing. Everything was waiting.

## The three waits

To see why, it helps to know two things about how a screen gets drawn.

First, an Android app does not draw its screen once. It draws it in frames, a bit like the pages of a flip book, and a clock decides when the next frame is due. On a real phone that clock is the phone's own, and it ticks by itself.

Second, the app's screens are built with Compose, Android's toolkit for building screens, and Compose's testing tool replaces that clock during a test. The test holds the clock, and the screen only draws when the test moves it on. That is deliberate. It means a test can say "now draw the next frame" and know exactly what the screen will look like, instead of guessing how long to wait.

Here is where the loop came from. I had told the logo screen to stay up until the app's main screen had been put together and said it was ready. The point was that no empty screen would ever show before the app had something to put on it.

Under a test, that went like this.

```sketch
kind: flow
alt: The test waits for the app to open, the app waits for its first screen, and the first screen waits for the test, which is where it began.
steps:
  - { label: The test waits for the app to open }
  - { label: "The app waits for its first screen", note: The logo is up until then }
  - { label: The first screen waits for the test, note: The test holds the clock, tone: warm }
```

The test cannot move its clock on until the app has opened. The app does not count as opened until it has drawn its first frame. And the logo was holding that first frame back until the main screen was ready, which needed the clock to move. There was no way out of it, so it waited three hours.

## Why a person never saw it

On a phone in someone's hand there is no test holding the clock. The clock ticks by itself, the main screen gets put together right away, and the logo goes. I measured it: the first frame was drawn in about 1 s, both on the emulator and on a real phone. That is why none of this showed up when I only ever opened the app by hand.

It also explains why this was so easy to miss. The code was correct for every person who would ever use the app. It was only wrong for the one kind of visitor that holds the clock.

## What I changed

The logo should not wait for a screen. It should wait for the thing it was really protecting me from: a first screen with nothing to show yet, because the app had not read its saved settings or looked through the folder of downloaded models.

So the logo now waits for exactly those two reads. That is the app's data, and it needs no clock to be read, so it finishes whether or not a test is holding the clock.

I also put a limit on the wait. If reading the settings or the model list takes longer than 2 s, or fails, the logo goes anyway and the app opens with whatever it has. A failed read must not leave someone staring at a logo.

With that change, the two small starting tests both pass in 3 s.

The fix does not work around the test, and it does not make a person wait longer: the logo now waits at most 2 s, for data, instead of for a screen.

## A time limit for the tests themselves

The three hours was a second mistake, on its own. Nothing was watching the test run, so a freeze looked exactly like a long job.

Each step of my checks now has a time limit. For the steps that use a phone or the emulator, it is about three times how long the step usually takes. A step that goes over fails with the words "timed out", and a step on a phone or the emulator saves what it was doing at that moment, so there is something to look at afterwards. The loop above would now fail in minutes, with a snapshot of the hang already taken.

## What is still open

This fixes the logo screen for this one app. It does not stop me, or anyone else, from writing a different version of the same loop somewhere else. Anything that holds back an app's first frame until some content is ready will hang under a test in the same way. The only defence I have is the rule I now follow: make that wait depend on data, never on drawing, and always put a cap on it.

I have also only seen this on the checks I run: the emulator, and one real phone for the timing.

## The details, for engineers

The story above is complete without this section. These are the exact pieces.

- **The cause.** `installSplashScreen().setKeepOnScreenCondition { !ready }` was kept true until `AppShell` composed and called `onReady`. Under a Compose test rule, composition waits for the test's frame clock. The test cannot advance it before `ActivityScenarioRule` has finished launching the activity, and `Instrumentation.startActivitySync` does not return until the first frame is drawn. The splash window withholds that frame, so `dumpsys activity` showed it up and `firstWindowDrawn=false`.
- **What I saw in the dump.** A jdb thread dump had the runner in `startActivitySync`, under `ActivityScenarioRule.before`, with every dispatcher thread idle. The stalled test was `SmokeTest.theRuntimeReportsAtLeastOneDevice`, the first app test of the emulator run.
- **The fix.** Readiness is read in the activity's own scope, from the first value of the settings flow and the first value of the library flow, inside `withTimeoutOrNull`. The cap is `SPLASH_MAX_MILLIS = 2_000L`. `AppShell`'s `onReady` still sets the flag as well. This is the code in `MainActivity.onCreate`:

```kotlin
installSplashScreen().setKeepOnScreenCondition { !ready }
// ...
lifecycleScope.launch {
    withTimeoutOrNull(SPLASH_MAX_MILLIS) {
        container.settings.settings.first()
        container.models.library.first()
    }
    ready = true
}
```

- **The limits.** From `docs/testing.md`: a step that outlasts its time limit fails with "timed out after N min". The limit is 30 minutes for a host step, and about three times a device step's usual time: 15 minutes for `device`, 12 for `journey` and `monkey`. A device step also leaves a thread dump, logcat and the top activity in `demo/build/check/<step>-timeout`. Gradle also stops any demo test task after 10 minutes.
- **What it does not cover.** I tested this on an emulator and on one phone, and the timing figure of about 1 s is for both. I did not measure a spread over many launches.

The record is [finding F129 in the repo](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f129), and the code is in [`MainActivity.kt`](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/demo/app/src/main/kotlin/com/suhel/llamabro/demo/MainActivity.kt) in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
