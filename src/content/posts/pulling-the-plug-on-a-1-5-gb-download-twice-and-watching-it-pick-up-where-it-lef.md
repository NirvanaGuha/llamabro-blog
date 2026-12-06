---
title: Pulling the plug on a big model download and watching it pick up where it left off
description: An AI model is a file of several hundred megabytes to several gigabytes, and a phone can close the app in the middle of fetching it. I stopped Llama Bro's downloads on purpose, two different ways, and then found out why one test kept freezing.
pubDate: 2026-12-06
type: breakdown
tags: [downloads, testing, Llama Bro]
sources:
  - docs/research/findings.md#f92
  - docs/research/findings.md#f93
  - research/p3/real-download/results.md#p3-t9-one-real-download-from-hugging-face
  - docs/decisions.md#d9
  - docs/decisions.md#d40
  - docs/decisions.md#d43
  - sdk/README.md#background-downloads
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. Before a phone can run a model, it has to fetch it, and a model is a big file. Llama Bro downloads them from Hugging Face, a website that hosts open AI models, and the SDK, the code other developers put inside their own apps, does the downloading.

A big download is exactly the kind of job a phone interrupts. The signal drops. You switch to another app. You swipe this one away. Or Android closes it to free memory. If every interruption meant starting again from zero, a model that takes minutes to fetch would be a model many people never finish fetching.

So I tested the opposite. I stopped a download on purpose, in the two roughest ways I could, and checked that it carried on from where it had stopped. It did. One of my earlier tries did not, and the reason was not in the download code at all.

## The short version

- A download that has been stopped should carry on from the point it reached. It should not begin again.
- I tested that on a OnePlus 13 by ending the app in the middle of a download, in two different abrupt ways. Both times, the download carried on from the point it had reached.
- A real download from Hugging Face, a little under three quarters of a gigabyte, was ended at the halfway mark. It carried on and was finished 97.6 s after it first started.
- Some earlier tries stalled and the download code was not at fault. A permission question was still open on the screen, so the phone treated the app as one running out of sight, and froze it.
- An app that downloads out of sight should ask early for permission to show notifications, so that the phone lets the download run as a visible job with its progress on show.

## What "carry on from where it stopped" means

A file can be fetched in pieces. When an app asks a server for a file, it can say: send it, but start from this point. The point is counted in bytes, the smallest units a file is measured in. A request that starts at byte 504,365,056 means "I already have everything before that."

For a phone this is the whole trick. Whatever has arrived is kept on the phone in a half-finished file. When the download starts again, the app looks at how big that half-finished file is and asks the server for the rest. If the server agrees, it answers with a code that means "here is part of the file", and the rest arrives.

The other half of the job is trusting the result. Every model file on Hugging Face has a fingerprint, a long code worked out from its contents. When a download finishes, Llama Bro works out the fingerprint of what it received and compares. If they do not match, the half-finished file is deleted and the download fails, so a model is never loaded from a file that went wrong in the middle. When a download carries on, the app first re-reads the part it already has, so that the fingerprint at the end covers the whole file and not only the new part.

## How I stopped it

I ran these tests with a small test app I keep for downloads. Android has two rough ways to end an app, and a download has to live through both.

- **The app is ended abruptly.** Nobody taps anything, and the app gets no chance to tidy up, as if it had crashed. I did this with a command called kill -9.
- **The app is force-stopped.** This is what the Force stop button in the app's settings does, and I did it from the command line.

Tests like this need to be repeatable and to work without the internet, so I made a pretend Hugging Face on my computer, which hands out a 1.5 GiB file at 30 MiB per second. A GiB is the unit computers use, and it is a little bigger than a GB. At that speed the file takes under a minute to send. I stopped the app when the download was at 31%.

The first request the app made after being brought back, each time:

- After being ended abruptly, it asked for the file from byte 508,559,360 onward.
- After being force-stopped, it asked from byte 504,365,056 onward.

Both are 31% of the file. Neither started again from the beginning. In both cases, the finished file was named by its fingerprint and no half-finished file was left over. The app also showed the download's progress in a notification, and a test that reads that notification saw the number of megabytes rising. Three rounds in a row passed, including one inside the full set of checks that run on the phone.

## The round that kept stalling

Before those passes, the force-stop test failed. In earlier rounds the download stopped at 72%, and once it did not carry on at all.

The download code was not the cause. A question on the screen was. I worked this out from the phone's own log at the time. I wrote down the lines that mattered, but I did not keep the full log, so the chain below rests on those notes rather than on a record anyone can re-read.

The first time the test app opens, Android asks whether it may show notifications. A person taps Allow or Don't allow. My test did neither, so that question stayed open on top of the app. After the force-stop, the test command that reopens the app only brought the existing screen forward. The question was still sitting there, in front of the app, and so the app itself was never really in front.

To Android, an app that is not in front is working in the background, and the rules for the background are strict. This is what followed:

1. Android's scheduler for background jobs started the download again, 21 s after the relaunch.
2. The download tried to start as a visible, notified job, the kind Android allows to carry on while you do something else. Android refused, because the app counted as being in the background.
3. The test app now catches that refusal and carries on as an ordinary background job.
4. Then a OnePlus feature that freezes apps running in the background froze this one. The transfer stopped.

```sketch
kind: flow
alt: A permission question left open keeps the app in the background after a force-stop, and the phone then freezes it and the download stops.
steps:
  - { label: Force-stop the app }
  - { label: Permission question left open, tone: warm }
  - { label: Phone sees a background app }
  - { label: Phone freezes the app }
  - { label: Download stops, tone: soft }
```

Nothing in this chain was a fault in the download code. It was an open question in my test setup, plus the way this phone treats background apps.

What I changed in the test is small. It now installs the app with its permissions already granted, so the question never appears. The phone does not let me grant a permission afterwards from the command line, or wipe an app's data, but it does allow granting at install.

What I took from it, in plain terms: if an app wants to download in the background, it has to get the notification permission, or be in front of the person, before the download can carry on out of sight. Otherwise the phone maker's own freezing of background apps may stop the download, and nothing in a download library can prevent that. The test app shows the permission question for this reason. The records do not say why OnePlus freezes an app in this state, only that it did.

## One real download

A pretend server is fair for repeating a test. It cannot prove the real one behaves the same, so the last test was a real download over Wi-Fi.

I chose a small public model: Qwen3.5 0.8B, in a compressed form. It is two files, 532,517,120 bytes and 207,346,528 bytes, 739,863,648 bytes together, a little under three quarters of a gigabyte. One is the model. The other is a part that lets a model deal with pictures. The test app was told to fetch both.

- At 36.8 s the app was ended abruptly. By then the model file held 377,519,564 bytes, 51% of the whole download.
- 21 s after the app was reopened, the scheduler restarted the download, and the app asked for the file from byte 378,682,828 onward.
- Hugging Face's file server answered with the "part of a file" code, and the rest arrived.
- Both files were complete and matched their fingerprints 97.6 s after the download first started. That is about 10 MB per second.
- I then tapped Chat. The model answered "Hi, how can I help you today?" 6 s later, which includes loading it.

The start, the moment of ending the app, the bytes held then and the finish come from a timing file the test wrote, which I kept. The request after the restart, the 21 s wait and the server's answer to it come from the app's own log, which I read and wrote down at the time but did not keep. A separate check that I did keep shows the same file server answering a request for part of a file in the same way.

My plan had listed risks that only a real server could show: that the file server might not allow asking for a part of a file, or might split its list of files across several pages the app did not expect. Neither happened.

That greeting was not the first try. The first chat showed an empty line, which was a separate fault in the test app. This model writes out its reasoning before its answer by default, and the test app was reading only the answer part. It now turns the reasoning off for this one greeting.

## What was tested, and what was not

One phone: a OnePlus 13. The repeated rounds used a pretend server and a single 1.5 GiB file. The real download was one run, on one Wi-Fi connection, with one small model. I did not test losing the connection in the middle, a full phone, or other phone makers. The freeze I describe is how this one phone behaved. The records do not say how other makers' phones treat the same situation.

If you want to look: [the record of the abrupt-ending and force-stop rounds](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f92) and [the record of the real download](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f93) hold the numbers above.

## The details, for engineers

The story above is complete without this section.

**Setup.** The tests ran on a OnePlus 13. The test app is the download acceptance app, `sdk/acceptance/download` (formerly `samples/background-download`). The pretend server serves refs, a file tree, a 302 redirect to a second host and `Range` requests, and the phone reaches it over `adb reverse`. The real run used the sample with no endpoint override and no token, against `unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M` at commit 6ab4614.

**The resume request.** After kill -9 the first `GET` carried `bytes=508559360-`, after `am force-stop` it carried `bytes=504365056-`. The real run sent `Range: bytes=378682828-` and the file server's CDN answered 206. The resolve URL answers 302 to `us.aws.cdn.hf.co/xet-bridge-us/…`, which is Hugging Face's Xet storage. HEAD on the CDN gives 200 with `accept-ranges: bytes`, and the tree response has no `Link` header, so there is no pagination for this repo.

**Integrity.** Each file is hashed with SHA-256 while it is written, and a resumed file re-hashes its existing part first. A file enters the cache only if the digest equals the repository's `oid`; otherwise the partial is deleted and the download fails with `HubException.IntegrityMismatch`. The blobs are named by their SHA-256.

**Background work.** `llamabro-hub-work` runs the download as WorkManager work, expedited where the quota allows and as a `dataSync` foreground service. `setForeground` threw `ForegroundServiceStartNotAllowedException` in the stalled round, and the sample now catches it and continues as plain background work. The hub itself does not schedule work, run in the background or touch notifications; that is left to the app or to the optional `llamabro-hub-work` module.

**The stalled force-stop round.** The first launch asks for `POST_NOTIFICATIONS` and nothing answered. After `am force-stop`, `am start` returned result code 3 and only brought the task forward, so `GrantPermissionsActivity` stayed on top and `MainActivity` was never resumed. WorkManager re-ran the work 21 s later and OnePlus's freezer (`OplusHansManager`) froze the background process. The phone denies the shell `pm grant` (no `GRANT_RUNTIME_PERMISSIONS`) and `pm clear`, but `adb install -g` works, so `run_device_resume.py` and `step_hub_resume` install the sample with `-g`.

**Not kept.** The raw logcat of the failing round is not kept; the finding quotes the lines that mattered. The hub log of the real run is not kept either, so the resume `Range`, the 21 s and the 206 on resume rest on `results.md`; `timeline.txt` and `headers.txt` are kept.

```kotlin
work.enqueueDownload(HfModel("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))   // unique per model and options; KEEP while queued
work.cancelDownload(HfModel("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))    // the partial files stay; enqueue again resumes
```

The SDK's [background download guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#background-downloads) covers the rest.
