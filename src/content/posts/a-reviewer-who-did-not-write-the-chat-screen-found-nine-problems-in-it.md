---
title: A reviewer who did not write the chat screen found nine problems in it
description: Opening a chat in the Llama Bro demo app started work that never stopped, one unreadable photo closed the whole app, and a message could vanish. A reviewer who had no part in writing the screen found nine problems in it. What they were, how each was fixed, and the one rule that came out of it.
pubDate: 2026-12-06
type: breakdown
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f103
  - docs/research/findings.md#f101
  - demo/app/src/test/kotlin/com/suhel/llamabro/demo/chat/ChatEngineTest.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets you run an AI model on an Android phone, with nothing sent to a server. It comes with a demo app anyone can install, and the heart of the demo app is its chat screen: you type a question, or add a photo, and the model answers on the phone.

The chat screen worked. You could open a chat, send a message and read the answer. Then a reviewer who had taken no part in writing it went through the code, and found nine problems, each one confirmed in the code. Some were small. Some were not: every chat you opened left work running that never stopped, a photo the phone could not read closed the whole app, and a message could be lost without a word.

This post is about those nine, how each was fixed, and the rule that came out of it.

## The short version

- Opening a chat started about six pieces of background work. Leaving the chat did not stop them, so they piled up with every chat you opened.
- A photo the app could not read closed the whole app.
- A message with a picture, sent to a model that cannot see pictures, was lost, and its picture files were left behind.
- There were six smaller faults, from a share card that named the wrong model to a "Retry" button that added a second answer under a failed one.
- Some of the app's own tests could not fail, so they had been passing without checking anything.
- All of it was fixed. Each fix has a test that fails if the fix is taken out.
- The rule: whatever a screen opens, the screen closes.

## The three that hurt

**Work that never stopped.** An app does many things at once, and each is a small background job. Some belong to one screen, and some belong to the whole app for as long as it is open. Each time you opened a chat, the app started about six jobs for it, and put them on the whole-app side. A chat that you had left was gone from the screen, but its jobs were still there. Two of them were a watcher on the chat's saved copy and the work of passing waiting messages on to the model. Each chat opened added another set.

There was a second effect. Two connections to the same chat could both be alive at once, and a message that was waiting to be answered could be answered twice.

You would not see this on the screen. The answers looked right. The work was piling up behind it, for chats you were no longer looking at.

**A photo that closed the app.** If you added a photo the app could not decode, the failure was not caught. Nothing was set up to catch it, so the app closed in the middle of the chat. Not just the one message: the whole app.

**A message that disappeared.** When you press send, the app empties the box where you typed. It did that before it had heard whether the model would take the message. If the message carried a picture and the model could not see pictures, the answer was no. By then the message was gone from the box, and the picture files the app had saved for it were never cleaned up.

## The six smaller ones

Each of these is a thing you could see or tap.

1. After you changed the chat's layout, the screen kept the rows it had built for the old layout.
2. When you edited a message and added photos, the new photos were dropped.
3. Tapping the model you were already using put a "Switched to" line into the chat and stopped the answer being written, though nothing had switched.
4. "Retry" put a second answer under one that had failed, and the line about a limit stayed on screen.
5. The card the app makes when you share an answer named the model currently selected, not the model that had written the answer.
6. If writing that card failed, the app closed. And the app deleted the previous card straight away, while another app might still have been reading it.

## Tests that could not fail

The review also found tests that were no use. One checked for a thin line the screen draws while the model wakes up. That line is on screen at all times, so the test passed whether or not anything worked. Another, a photo test, never looked at the small preview of the photo, which is the thing a photo test ought to look at.

A test that cannot fail does harm that a missing test does not. A missing test leaves a gap you know about. A test that cannot fail leaves a gap with a green tick on it. I wrote about the same trap in [a test you have never seen fail is not a test](/blog/a-test-you-have-never-seen-fail-is-not-a-test/).

## Why they were missed

The record of this review does not say why they were missed, so I will not offer a reason. What it does show is that a reader with no part in writing the screen found all nine, and that the fix for each came with a test that fails without it. That test is how a fix can be shown to be real: take the fix out, and the test fails.

## The rule that came out of it

The cause of the worst problem was simple: the screen opened something and nothing was in charge of closing it. Now every chat connection has its own set of jobs and a way to close them, and the screen closes it when you leave. Leaving a chat while an answer is being written stops the answer, and the answer is saved as stopped.

The rule is written down for the next two pieces of the app, which were still to be built: anything a screen opens in the engine is closed with the screen.

The send button changed too. It now says whether the message was taken, and the box is only emptied when the answer is yes.

One thing was not changed: "Get more models" still opens the library. The page it should open is part of the next piece of work, so it was left.

## The accessibility tests found more

A separate check, on the same screen, found a different kind of fault. The app's pieces, such as message bubbles, had each been tested alone. When the whole screen was tested with accessibility checks turned on, 12 of 31 tests failed on the first run, and all 31 passed on the last ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f101)).

- The area you press and hold on a message was only as tall as the text, 37 to 40 dp (a dp is a unit of screen size on Android). The area is now 48 dp tall, and nothing on the screen moved.
- The bar at the top of a bottom sheet, which you drag, had no label for a screen reader. It has one now.

Making the drag bar big enough made every sheet 24 dp taller than the mockups draw, and 15 saved screenshots had to be recorded again. Two other ways of doing it kept the mockups' pixels, and both failed the check, one of them only when a sheet's first row could be tapped.

The same tests also found a real bug. While an answer was being written, the screen drew an empty, tappable row next to it, left over from the saved copy of that answer. It no longer does.

The record's lesson: a piece that passes its own tests can fail once it is placed in a real list, or inside a sheet. Each screen that uses a piece in a new way needs its own check.

## The details, for engineers

Everything above is the whole story. This section has the names, for anyone who wants to look for the same faults in their own app.

- **The review.** It covered commit cba016d, by a reader with no part in writing it, and every fault was confirmed in the code. The fixes are in the follow-up commit ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f103)).
- **The leak.** Every `ChatEngine.open` started about six coroutines in the app-wide scope. Each chat opened leaked a database observer and a pump. Two handles on one chat could answer one held message twice.
- **The crash.** A photo that could not be decoded threw in `viewModelScope` and killed the process.
- **The lost message.** `send` cleared the draft before the engine said yes.
- **The fix.** Every handle has its own scope and a `close()`, which `ChatViewModel.onCleared` calls. `send` is now `suspend` and returns whether the message was taken.
- **The tests.** `ChatEngineTest` has `closingAHandleStopsItsReplyAndItsObservers`, `sendSaysWhetherItWasTaken` and `picturesToAModelThatCantSeeAreRefusedWithTheLine`. `ChatViewModelTest` has nine new tests and `ChatScreenTest` five.
- **The accessibility checks.** `enableAccessibilityChecks()` on the whole screen found the 37 to 40 dp press areas on `UserBubble`, `ModelBubble` and `OpenReply`, and the unlabelled sheet handle. On the OnePlus 13 the system zooms an activity open for about a second, and a check made then reads every button at about three quarters of its size. The tests wait for the window to settle (`ChatScreenTest.settleWindow`). The ghost row is covered by `ChatItemsTest.theReplyBeingWrittenIsNotAStoredRow`.

This is the test that holds the main fix in place, copied from the repo:

```kotlin
    @Test fun closingAHandleStopsItsReplyAndItsObservers() =
        runBlocking {
            streamer = { _, _, _, _ ->
                flow {
                    emit(ChatEvent.ContentDelta("writing"))
                    awaitCancellation()
                }
            }
            val chat = newChat()
            chat.send("go")
            eventually("streaming") { chat.streaming.value != null }
            chat.close()
            eventually(
                "saved as stopped",
            ) { chats.messages(chat.chatId.value).first().any { it.state == MessageState.Stopped } }
        }
```

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the demo app can be installed from the same page.
