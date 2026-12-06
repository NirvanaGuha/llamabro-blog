---
title: Why a test of my chat app waited for a microphone that was already ready
description: An automatic test of the Llama Bro demo app sometimes gave up waiting for the microphone, long after it was ready. The app had kept an old answer and handed it back. A small experiment counted how often that happens, and the fix was to stop keeping the answer.
pubDate: 2026-12-08
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f182
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, and it comes with a demo chat app. Alongside the app are automatic tests: small programs that drive the app's code and check that it does what it should. One of them waits for the microphone in the chat screen to be ready. Sometimes it waited, timed out and failed, although the app had known for a long time that the microphone was ready. The test was being handed an out-of-date answer.

## What was going on

Android screens are often written with Jetpack Compose, a toolkit that redraws a screen when the values behind it change. Compose has a helper called `derivedStateOf`. It works out one value from others, such as what the message bar at the bottom of the chat should show, including whether the microphone is ready, from the text typed so far and the state of the microphone. It then keeps the result, so the sum is not done again until one of those inputs changes.

A thread is one line of work inside a program, and a program can have several running at once. In the demo app, the inputs to that kept value were written from whichever thread happened to deliver them. The test read the value from a different thread.

In that situation the helper can keep the old answer for good. Two changes to an input in a row can reuse the same internal record, so when the helper asks "has anything changed since I worked this out?", the answer is still no. The old value is handed back until some later change happens to reset it.

Making the changes through `Snapshot.withMutableSnapshot`, Compose's way of applying several changes together, did not help. The helper can note the new version of the inputs against a result it worked out from the old ones.

## How often

I wrote a small experiment that runs on a computer, not a phone. In each of 2,000 rounds, one thread writes the numbers 1 to 20 into the inputs, and another thread reads the helper's value 200 times. At the end of the round, I check whether the value is the last number written.

| How the inputs were changed and read | Rounds that ended with an out-of-date value, of 2,000 |
| --- | --: |
| Kept value, changes made one by one | 168 to 451 |
| Kept value, changes applied together with `withMutableSnapshot` | 660 to 746 |
| Value worked out afresh on every read | 0 |

The record gives each count as a range, not a single figure. Applying the changes together made it worse, not better. Only the version that keeps nothing was never wrong.

## The fix

I stopped keeping the value. The demo now works out what the message bar shows from its inputs each time it is asked, with nothing stored in between. A value worked out on every read cannot go out of date, because there is no old copy to hand back.

The rule I took from it: in a screen's logic, use `derivedStateOf` only for values that are written and read on the same thread.

## What this does not show

On a phone, the writes and the reads both happen on the app's main thread, so the app itself was never seen to fail this way. The failure turned up only in the tests, where the test reads from its own thread while the app's updates arrive on others, and only when the machine running them was busy. It is one experiment, and the Compose code I traced it to is version 1.12.1, not every version.

[The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f182) is in the project's findings.
