---
title: The test that uses my app like a person had fallen behind the app, and its last step had never run
description: Llama Bro has one test that installs the app on a phone and uses it like a person. Run again after weeks of changes to the app, it stopped fifteen times before a run got through, and the app was never the problem. What was wrong with the test, and the check that now catches the same drift on my computer.
pubDate: 2026-12-06
type: breakdown
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f211
  - docs/research/findings.md#f217
  - docs/testing.md#fake-engine-journeys-and-the-real-model-run
  - docs/testing.md#demo-checks-demoscriptschecksh
  - demo/scripts/e2e/names_check.py
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Its demo app lets you download a model, chat with it, and delete it again, like LM Studio does on a computer.

I have one test that does all of that for real. It installs the app on my phone, downloads real models from the internet, taps through the app the way a person would, and checks what appears. I call it the real-model run. It has eight steps and takes 30 to 45 minutes, and it downloads about 4 GB, so I do not run it often ([how the tests fit together](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md)).

On 3 December 2026 I ran it again, after weeks of changes to the app. It stopped at the first thing that went wrong, so I met the problems one at a time. Fifteen runs in all, and not once was the app at fault. The test had drifted away from the app it was supposed to check, and in one step it had never been able to run at all.

## The short version

- A test that taps through an app finds each button by the words written on it. When I reworded the app's buttons and screens, the test kept looking for the old words.
- Run again after weeks of changes, the test took fifteen runs, each stopping at the first thing that went wrong. Every failure was the test's, not the app's.
- Five checks in the test held only by luck, and could fail on a different reply or a busier phone.
- The last step had never run: its code used two names that were never set up.
- The fix is a second check that runs on my computer, with no phone, and fails as soon as a button the test looks for no longer exists in the app. Later the same drift turned up in my speed tests, and the same check now covers them.

## What the test does, and why it can drift

The test controls the phone from outside the app, the way a finger would. It cannot look inside the app to ask where the Send button is. It has to find things on the screen by what is written on them, or by a hidden name the app puts on a part of the screen so tests can find it. I will call both of those labels.

That is also how it goes wrong. If I reword a button, the app still works and a person still finds the button. The test does not. It goes looking for words that are no longer there.

The app also has other tests that tap through its screens without a real model. The real-model run is the one that drives the phone from outside, with real models, so it is the one that has to be told about every rewording.

## Eight things the test looked for that had changed

The record counts eight things the test was looking for that the app no longer showed.

- The **+** button now opens a menu. The test expected it to do something directly.
- A download shows how far along it is, like "0.6 of 3.3 GB", and not the word "Downloading" the test waited for.
- Chat titles are now written by the model, so the test could not know a title in advance.
- A reply's speed moved into its details, so the test no longer found it where it looked.
- Two on the Models page: it names a suggestion "Writing · Gemma 3 4B", which was not the name the test used, and it has no "Get more models" link any more, which the test looked for.
- A model's button reads "Get · 3.3 GB", and the test looked for different words.
- A hidden name the test used for one part of the screen was gone.

Because the test stopped at its first failure, I met them one at a time.

## Five checks that only passed by luck

The eight changed labels are the obvious part. The record also lists five checks that held only by luck.

- **A button found by part of its name.** The test looked for any label containing the word "Think" and found the "Thinking" fold, the small box in a reply that shows the model's reasoning, where it meant the button that switches thinking on.
- **A reply that ended as the wait ran out.** If a reply finished just as the test's wait ran out, the run was left waiting for the Stop button.
- **A press in the wrong spot.** To select a message, the test pressed and held on the middle of its row. A one-word reply makes a bubble too small to reach the middle of the row, so the press missed it.
- **A reply too long for the screen.** The test looked for the fold under a reply. A reply taller than the screen pushed the fold out of view above it.
- **Proof read from a log that gets overwritten.** To prove a download had resumed after the app was stopped, the test read the phone's running log of events every 30 s. That log keeps only the most recent 256 KiB, about a quarter of a megabyte, and a busy phone overwrote the line before the test read it.

## The last step could not run

The eighth step takes pictures of the app's main screens, in the system's theme, in light and in dark. Its code used two names it never defined: words meant to stand for something set up earlier, which nothing had set up. A program stops with an error when it reaches a name like that, so the step had never run.

The record does not say how long it had been that way, or how the two names came to be missing, and I will not guess.

## The fix: let every step run, and check the labels on my computer

Two changes.

**Every step runs.** Before, the test stopped at the first failure. Now every step runs, and a step that needs something an earlier step failed to make is skipped, and named as skipped. One run shows every failure. The log lines the test needs are copied to a file as they appear, so the 256 KiB limit cannot roll them off. The test finds buttons and folds by their exact names, presses a message on its own text and not on the middle of a row, and scrolls a long reply until its fold is on screen.

**A label check on my computer.** It is a small script that reads the real-model test, collects every label it looks for, and searches the app's own code and text for each one. If a label is not there, the check fails. It runs as part of the app's ordinary checks, on my computer, with no phone and no download. A reworded button now fails on the computer, before any phone run, instead of partway through a run of 30 to 45 minutes.

```sketch
kind: flow
alt: A reworded button is caught on the computer, because the check looks for every label the real-model test uses.
steps:
  - { label: A button is reworded }
  - { label: The check looks for each label, note: Runs on the computer }
  - { label: A missing label fails at once, tone: warm }
```

After the fixes I ran all eight steps once, and they passed. The download resumed from 0.3 GB.

## The same drift, in my speed tests

The same thing turned up in the app's other phone tests. A redesign of the model list and of the card for each model had taken away the card's Basic and Advanced and put one list of sizes in their place. The tests that run on my computer were updated. Two tests that run on a phone, and two speed tests, which measure how quickly and smoothly screens draw, were not.

An emulator, a phone simulated on the computer, ran the phone tests and 2 of 214 failed. On 4 December I ran the speed tests on the real phone. The two for the model's page waited for "Advanced", which was gone, so they never measured anything: they failed with "the model sheet never showed". Each speed test is held to a limit, and the other nine limits were all met.

The real-model run already had its label check by then. The speed tests had none. The old labels also still lived in a sample screen and in a code comment, and a label check would have counted both as proof the label existed.

So the two phone tests now ask for what the app shows. The speed test of Basic and Advanced became two sizes chosen in turn, held to the same limit. And the label check now covers the speed tests too, counting neither sample screens nor comments, because a label that only appears there is on no real screen.

## What a green run proves

A manager might ask what a passing run of this test tells them. My answer is narrow.

It tells you the test found what it was looking for. It does not tell you the test still looks for the right things, unless something checks that separately. A test that taps through an app is a copy of the app's screens held in someone's head, and the copy drifts the moment the screens change.

The label check has its own limit, which the record names. It proves a label exists somewhere in the app's code. It does not prove the label is on the screen the test is on when it looks. A button that exists in the app but sits on another page would pass the check and still fail the run.

I have written about tests that mislead before: [a test you have never seen fail](/blog/a-test-you-have-never-seen-fail-is-not-a-test/), [tests that all passed while the model could not see a picture](/blog/the-phone-s-ai-chip-misread-pictures-and-every-test-still-passed/), and [a test script that said ALL PASS when nothing had been checked](/blog/the-test-script-said-all-pass-twice-and-neither-run-had-tested-anything/). Those passed when they should not have. This one failed, again and again, while the app was fine: it had been left behind by the app.

## The details, for engineers

The story above is complete without this section. This is what a reader who wants to repeat it would need.

- **The runs.** Fifteen runs on a OnePlus phone running Android 17, of the debug build at `3f4dfac4`. Each stopped at its first failed step; the fifteenth I stopped by hand. Then one run of all eight steps passed. The debug build matters: only a debuggable build logs the hub requests that prove a resumed download, and the proof is a request with `Range: bytes=303888211-` and an answer of 206.
- **Why the log was the weak point.** The log's ring buffer holds 256 KiB. Reading it every 30 s on a busy phone missed lines. The run now streams the hub's lines to a file.
- **The label check.** `demo/scripts/e2e/names_check.py` runs in the `scripts` step of `demo/scripts/check.sh`. Every `tag=` the journey passes must be a test tag in the app or its design system. A label matched exactly (`exact=True`) must be a whole string in their sources or string resources, or fit a template such as "Switched to $name". A label matched as a substring must appear in one. Labels Android draws itself, such as the photo picker's, are listed as exceptions.
- **The speed tests.** `names_check.py --kotlin` checks the Macrobenchmarks' `By.res`, `By.text` and `By.desc` the same way. A comment line, and anything under a `samples` folder, is not counted. The old labels still lived in a gallery sample and a comment. `e2e-names-test.sh` tests the check itself, and also runs in the `scripts` step.
- **The two phone tests.** `onThisPhoneShowsModelsWithNamesAndSizes` asked for a size as text, and the model row now gives it as a spoken label. `memoryRefusalJourney` asked for "Recommended" on a file already on the phone.
- **What is not measured.** The label check does not show a label is on the screen the step is on. The measurements are one phone, one debug build, one set of runs.

The tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), under `demo/scripts/e2e/`. The records are [the real-model run](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f211) and [the speed tests](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f217).
