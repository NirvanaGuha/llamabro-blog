---
title: One test run deleted all three downloaded models from my phone
description: Android's test runner removes the app from the phone when it finishes, and that takes everything stored inside the app with it, including AI models that are gigabytes each. What went wrong, and the two habits I keep now.
pubDate: 2026-12-06
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f57
  - research/p3/header-fit/results.md#header-sizes
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. To test it, I keep three AI models inside a small sample app on my phone, each a download of a few gigabytes, and the tests load them to check that real models really answer.

I ran one set of those tests the plain way, and afterwards the models were gone.

## What happened

I ran one small group of the sample app's tests on its own, two tests of its interface. Both passed. Then I ran the full set of checks on the phone. Fourteen of the sample app's 17 tests failed, each with the same message: a missing model file. It was the same for all three models.

Listing the app's folder on the phone showed why. None of the models were there, only a few small files a standard Android component writes, dated at the moment the app had been installed again.

## Why

Android's test runner is the tool that installs an app on the phone, runs its tests and reports the results. When it finishes, it uninstalls the app it was testing, unless it is told not to. Android deletes an app's stored files when the app is uninstalled. My models were stored inside the app, so they went with it. One plain run of a single set of tests deleted all three.

It had never happened before because my usual test script, `check.sh`, always tells the runner to leave the app installed. This time I had skipped the script and called the runner directly.

## What it cost

Two of the models were restored from copies on my computer. The third, Gemma 3 4B, had no copy, so I downloaded it again: a file of 2,537,530,496 bytes. Then I checked it against its fingerprint (a long code worked out from the file's contents, so any damaged or different file gives a different code). It matched.

## The two habits

Keep a copy of every test model off the phone. A model that exists in only one place is one test run from being gone.

And start the phone's tests through the script, or add the setting that keeps the app installed to the command that starts them:

```text
-Pandroid.injected.androidTest.leaveApksInstalledAfterRun=true
```

This was one phone and one run, but the cause is not special to my setup: any app whose tests keep large files inside it, run this way, has the same trap.
