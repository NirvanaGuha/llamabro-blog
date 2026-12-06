---
title: A test waited more than three hours for the app to let go of an AI model
description: One of my automatic phone tests started at 13:51 and was still waiting when I looked at 17:15. The app had been told to let go of an AI model and never did. Why the last step of closing voice mode could be skipped, and the fix.
pubDate: 2026-12-06
type: breakdown
tags: [testing, voice, Android, Llama Bro]
sources:
  - docs/research/findings.md#f195
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/voice/VoiceConversation.kt
  - demo/app/src/test/kotlin/com/suhel/llamabro/demo/voice/VoiceConversationTest.kt
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/runtime/ModelHost.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets you download an AI model onto an Android phone and use it with nothing sent over the internet. One of the things you can do with it is talk: you speak, the phone answers out loud. I call that voice mode.

Before I change the demo app, I run automatic tests on it. Some of them run on a real phone: a test opens the app, taps and speaks the way a person would, and reports whether anything broke. One of those tests began at 13:51 and did not finish. At 17:15 I connected a debugger, a tool that shows where a running program has stopped, and it was still waiting. That is more than three hours, in a test that should take seconds.

It was not stuck on a screen, or on a slow phone. It was waiting for the app to let go of the AI model, and the app never would. This post is about why, and the small change that fixed it.

It is not the same as [the time the app sat on its logo screen for three hours](/blog/the-app-stayed-on-its-splash-screen-for-three-hours-because-the-test-could-not-d/). That hang froze every test at the very start, and a person opening the app never met it. This one happened as one test ended, and the same mistake could reach a person using the app.

## The short version

- While voice mode is open, the app keeps the AI model in the phone's memory and marks it as in use. When voice mode closes, the app is meant to hand the model back.
- Handing it back was the very last thing closing voice mode did. If anything went wrong on the way to that last line, it never ran, and the model stayed marked as in use.
- Anyone who then asked to unload the model had to wait until it was handed back. They waited for ever.
- The fix is to make the hand-back run whatever happens on the way. Four tests now make each of the ways it used to be skipped happen on purpose.

## What the test was waiting for

When the app wants to unload a model, to free its memory or to load another one, it does not simply drop it. Other parts of the app may be using it. So the app asks to release the model, and that request waits until every part that has borrowed the model has handed it back. It is like a library that cannot take a book away for cleaning while the book is on loan.

Voice mode is one of those borrowers. It borrows the model when it opens, and hands it back when it closes.

Closing voice mode is a short list of steps, run one after another:

```sketch
kind: flow
alt: Closing voice mode stops the microphone, saves the reply that was being spoken, closes the session, and only then hands back the model.
steps:
  - { label: Stop listening }
  - { label: Save the reply being spoken }
  - { label: Close the session }
  - { label: Hand back the model, note: The very last step, tone: warm }
```

A list like this has a weakness. If any step before the last one fails, or is interrupted, the steps after it may never run. Here the last one was the one that mattered.

## Two ways the last step was skipped

The notes in the repo describe two things that could stop the list before its last line ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f195)).

**Saving the reply failed.** If voice mode is closed while the phone is in the middle of speaking, the half-spoken reply is saved into the chat as a stopped reply. If saving that reply fails, say because the phone's storage is full (the failure my tests imitate), the failure stopped the list there. Nothing after it ran, including the hand-back.

**The app shut down its own background work.** The app does its work in the background in lots of small jobs, all started from one place, which I will call the app's work area. When a test finishes and shuts the app down, it cancels everything in that work area. The app on a person's phone never does this. A cancelled job stops at the next point where it has to wait for something. If the job closing voice mode was cancelled while it waited, it stopped partway through the list. And if that job had not yet started, because it was queued behind another, it never began at all.

## How the phone test hit it

The test was one that ends with voice mode still open: it turns the microphone off and on, checks that nothing is heard while it is off, and then ends. Of the three voice tests of this kind, it is the only one that ends that way. The other two tap "Close voice mode" first, so the list of steps has already run to the end before they finish.

In this one, as the test finished, the app's screen went away, and that told voice mode to close. The first step of closing is to stop the part that reads sound from the microphone. In the test, recorded sound stands in for a real microphone, and that reader was in the middle of a 50 ms piece of sound, a twentieth of a second. The list had to wait for it to finish. While it waited, the test shut the whole app down and cancelled its work area. The job closing voice mode was cancelled mid-wait. The hand-back, at the bottom of its list, never ran.

```sketch
kind: flow
alt: As the test ends, voice mode starts closing, but the test shuts the app down while voice mode waits for the microphone, so the last step never runs and the model is never handed back.
steps:
  - { label: The test ends, note: Voice mode starts closing }
  - { label: It waits for the microphone, note: A short wait }
  - { label: The test shuts the app down, tone: soft }
  - { label: The hand-back never runs, tone: warm }
  - { label: "The test waits, for ever" }
```

Then the test asked the app to release the model, and waited for it to be handed back. It never was, so it waited from 13:51 until 17:15, when a debugger showed where it was.

## What it would have done in the real app

The same fault would not have shown up the same way for a person using the app. In the app, the work area is never cancelled, so the second path could not happen. The first could: if saving a stopped reply threw an error, the model stayed loaded and marked as in use, and loading a different model then waited for it.

That is worse than a slow test. The person would pick another model and see it never load.

## The fix

There are two parts.

**The hand-back is now in a place that always runs.** The steps of closing voice mode are wrapped so that, however the first ones end, by an error or by being cancelled, the later ones still run, and the model is handed back last of all. The same goes for one more case: when the model's side of the conversation ends it by itself, the microphone is muted and the screen says the model stopped talking.

**The model's borrowing now has its own owner.** For the case where the closing job never starts at all, the borrowing gets a small job of its own in the work area. That job does nothing but wait, and when it is cancelled, it hands the model back. It is started in a way that makes it run its clean-up even if the work area has already been cancelled.

## Making each path happen on purpose

I did not want to wait for a phone test to find this again, so there are now four tests that run on my computer, each making one version of the failure happen on purpose. Each one makes the failure happen and then asks to release the model, giving it 2 seconds to be handed back. If it takes longer, the test fails instead of waiting for ever.

- Close voice mode while it waits for the microphone, then cancel the app's work: the model must be released.
- Cancel the app's work before any closing step has run: the model must be released.
- Make saving the stopped reply fail while voice mode closes: the model must be released.
- Have the model's side end the conversation while saving the reply fails: the microphone must be muted with a line saying the model stopped talking, and the model must be released.

## What this does not tell you

This was found on one test, on one phone, and the fix is checked by tests I wrote for it. I have not measured how often a real person would meet the saving failure. I only know that, before the fix, it was possible.

## The details, for engineers

The story above is complete without this section. These are the exact pieces.

- **What waits.** `ModelHost.release` closes the model in use and waits for every lease on it to be released. A model that is still leased is closed once its leases are, and `release` waits for that too. Voice mode holds one lease for as long as its session is open.
- **Where it ran.** The session's end was `endSession`, run as a step of an actor on the app's scope. The actor runs steps one at a time, so a step queued behind a cancelled one never starts.
- **The path in the journey.** The journey is `VoiceModeJourneys.theMicMutesAndNothingIsHeardUntilItIsOn`, which started at 13:51:04 and was in `AppContainer.close`, at `host.release()`, when the debugger attached at 17:15. At its teardown the activity's stop asked the session to end while the scripted microphone's reader (`ScriptedRoom`) was inside a 50 ms block. The container then cancelled its scope during that wait.
- **The second path.** An exception in saving the stopped reply, thrown out of `endReply()`, skipped everything after it in `endSession`.
- **The fix, part one.** The teardown is a `finally`. Inside it, a second, nested `finally` makes the hand-back run even when a close throws. This is the code:

```kotlin
    /** Ends the session: the turn being recorded is dropped, the reply stops, and the model is let go. */
    private suspend fun endSession() {
        try {
            listener.stop()
            endReply()
        } finally {
            // the session ends even when saving its reply fails or the step is cancelled at a join (F195)
            awaiting = false
            cancelOnStart = false
            try {
                events?.cancel()
                events = null
                session?.close()
                session = null
                val out = output
                output = null
                // a player cancelled but not yet ended may still be writing, and a track must not be released under a
                // write: it closes once the player has ended (at once when it has)
                reply?.player?.invokeOnCompletion { out?.close() } ?: out?.close()
                focus.release()
                captions?.close()
                captions = null
            } finally {
                // after the session is closed, so the model isn't closed under it; and even when a close throws (F195)
                held?.release()
                held = null
                holding?.cancel()
                holding = null
                _ui.update { it.copy(phase = VoiceStage.Idle, level = 0f, hearing = false) }
            }
        }
    }
```

- **The fix, part two.** `keep` launches an owner coroutine for the lease in the session's scope. `CoroutineStart.UNDISPATCHED` runs its body up to the first suspension even in a scope that is already cancelled, so its `finally` runs and releases the lease. Releasing twice is harmless, since `endSession` also cancels this job:

```kotlin
    /**
     * [lease] released when the session ends or [scope] does, even when no step is left to end it: one cancelled before
     * it starts never runs (F195). UNDISPATCHED runs its body even in a cancelled scope, here up to the first
     * suspension, so its `finally` runs.
     */
    private fun keep(lease: ModelHold): Job =
        scope.launch(start = CoroutineStart.UNDISPATCHED) {
            try {
                awaitCancellation()
            } finally {
                lease.release()
            }
        }
```

- **The four host tests**, in `VoiceConversationTest`: `theSessionEndsAndTheModelIsLetGoWhenTheScopeIsCancelledWhileLeavingTheScreen`, `theModelIsLetGoWhenTheScopeEndsBeforeAnyStepEndsTheSession`, `aReplyThatCantBeSavedAsTheSessionEndsStillLetsTheModelGo` and `aSessionTheServerEndsWhileItsReplyCantBeSavedStillMutesAndSaysWhy`. Each asserts `withTimeoutOrNull(2_000) { host.release() } == true`. The first one uses a single-thread actor of its own, so a task queued behind a step runs only once that step has suspended, and a latch that holds the scripted microphone's read at the point where the phone's would be mid-block.
- **In the app.** The scope is never cancelled, so only the exception path could happen there.

The code is in [`VoiceConversation.kt`](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/demo/app/src/main/kotlin/com/suhel/llamabro/demo/voice/VoiceConversation.kt) in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
