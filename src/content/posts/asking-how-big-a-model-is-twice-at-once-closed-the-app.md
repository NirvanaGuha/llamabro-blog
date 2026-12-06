---
title: Asking how big a model is, twice at once, closed the app
description: Llama Bro's demo app closed twice in two minutes when it checked several model sizes at the same moment. What the crash report showed, the mix-up in a shared setting that caused it, and the test that crashed three times out of three before the fix and passed five times out of five after it.
pubDate: 2026-12-06
type: breakdown
tags: [Android, llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f172
  - docs/research/findings.md#f202
  - docs/decisions.md#d101
  - sdk/native/bridge/src/config.cpp
  - sdk/native/bridge/tests/lb_tests.cpp
  - sdk/README.md#downloading-from-hugging-face
derived:
  - { value: "48", from: "8 * 6" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. Its demo app lets you pick a model, download it and chat with it. When you tap a model in the demo, a sheet opens with the model's sizes to choose from, and each size says whether your phone can run it.

On 2026-11-19 I opened that sheet on my OnePlus 13 and the app closed in the middle of what I was doing. A minute later it did the same again.

This post is about what was wrong. It is a small bug with a general lesson: if two things in a program borrow the same shared setting and put it back afterwards, doing both at once can leave one of them pointing at nothing.

## The short version

- The sheet checks several sizes of a model at the same moment. Each check borrows a setting that is shared by the whole app, and puts it back when it finishes.
- When two checks overlapped, the second one ended up depending on something the first had already thrown away. The app then jumped to a place that does not exist, and Android closed it.
- The fix is to make the checks take turns. Each one reads only the start of a file and takes well under a second, so waiting in line costs very little.
- A test on my computer, with eight threads of checks at once, crashed three times out of three without the fix and passed five times out of five with it.

## What the sheet is checking

A model is a big file, and your phone has limited memory. Before you download or run one, the app wants to say "this will run well", "this will just fit" or "this is too big".

To answer, it measures the model. It does not load the whole file. It reads only the first part, the header, which describes the model: how many numbers it is made of, how big a conversation it can follow, and so on. Then it works out how much memory the model would need on this phone. I call this the size check.

The size check is not my code. It comes from llama.cpp, a free, open-source program that does the work of running the model, which Llama Bro is built on. Llama Bro calls it, once for each size the sheet shows.

The same check also runs in one other place. When a model loads, the app picks how long a conversation to allow, using the same check. So a size check could start while a model was still loading too.

## The first sign

The phone keeps a crash report each time an app dies. Android calls these tombstones. I had two, from 01:12 and 01:13 that night, and they were the same. Both showed the app trying to run code at address zero, which means nowhere. Directly above that, in the list of what had called what, was the part of llama.cpp that writes its log messages. Above that was the size check, which my app had started when the sheet opened.

Two crashes with the same list of calls are not luck. Both came when the sheet was checking several sizes at once, so the place to look was something the checks share.

## The shared setting

llama.cpp writes a running commentary as it works: "reading this", "found that". Every message goes through one place, a setting that tells it where to send messages. That setting belongs to the whole app, not to any one job. Whoever sets it decides where every message goes.

The size check uses it like this. While it runs, it swaps in its own message handler, the piece of code that receives the messages. Its handler passes each message on to whatever handler was there before. When the check finishes, it puts the old one back.

One check alone is fine. It saves the original, installs its own, does the work, restores the original.

Two checks that overlap, call them A and B, go wrong, step by step.

```sketch
kind: flow
alt: Check A installs its own handler. Check B starts and saves A's handler as the original. A finishes and its handler is gone. B's handler now passes messages to a handler that no longer exists.
caption: Two size checks overlapping. The crash comes at the last step.
steps:
  - { label: A swaps in its handler }
  - { label: B saves A's as the original, note: it should have been the real one }
  - { label: "A finishes, its handler goes" }
  - { label: B passes a message on, note: to something that is gone, tone: warm }
```

In plainer words: B was told "the original is whatever is there now", and what was there was A's temporary stand-in. When A finished, it tidied up and its stand-in disappeared. B then tried to pass a message to the stand-in. The stand-in was only a note pointing at a place in memory that A had already given back. The app followed the note into rubbish, and that is the jump to nowhere in the crash report.

The exact mechanism, step by step, is in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f172).

## Showing it on purpose

A crash I could see on the phone twice is not yet a crash I understand. I wanted to make it happen on demand, on my computer, and then make it stop.

The test starts eight threads. A thread is one line of work running alongside the others. Each one asks for six size checks in a row, so 48 checks, many of them overlapping. It uses llama.cpp's own tiny test model, so each check is quick. Every check must answer, and give the same answer as a single check did.

Without any fix, it crashed in 3 runs out of 3. With the fix in place, it passed in 5 runs out of 5.

That is a small number of runs, and I am saying so. What it shows is that the crash is not rare once the checks really do overlap: it happened every time I tried. Five clean runs is weaker evidence than three crashes, because a crash that depends on timing can hide. So the fix does not rest on "5 of 5" alone. It rests on the mechanism: with the checks taking turns, there is no longer a moment when two of them hold the shared setting.

## The fix: take turns

Llama Bro's own layer sits between the app and llama.cpp. I made it let in one size check at a time, using a lock. A lock is a turnstile: whoever arrives while it is in use waits, and goes through when it is free.

The cost is waiting. A size check reads only a file's header and takes well under a second, so the record calls the cost small. I did not time how long a check waits in line. That is the trade: a short wait in a few places, against an app that closes.

The swap happens inside llama.cpp's code, and the record does not say why the size check swaps the shared setting rather than keeping its own. I left llama.cpp's code as it is and put the turnstile in Llama Bro's own code, around the call that measures a model. The check that picks a conversation length when a model loads goes through the same call, so a check during a load takes its turn too.

llama.cpp's own server never meets this. It measures the model once, when it starts, so it never has two checks at once. The record says that raising it with llama.cpp's own developers could make the swap safe for everyone.

## What I changed in the demo as well

Making the checks take turns fixed the crash. It did not fix everything I did not like about the sheet. The labels changed after they appeared, as each result came back over the network, which read as flicker. And the checks depended on how much memory the phone had free at that moment, which moves with whatever else is open.

So the demo no longer asks for the size check. It uses a simple rule: a model needs its file, plus its helper for images or audio if it has one, and that has to fit within half of the phone's total memory. The same rule gives the labels in the lists, in the sheet and at first run, so nothing changes after it appears and no file is read. The half is a judgement, not something I measured on several phones. The size check is still in the SDK, the library other developers put in their own apps, for anyone who wants it, and with the fix it is safe to call from several places at once ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d101)).

## What I did not test

- One phone. Both crashes were on the OnePlus 13.
- The host test uses a tiny model, not a real one. The crash depends on the swap, not on the size of the model, but I only showed it with the tiny one.
- I did not measure how long the lock makes anything wait. "Well under a second" is the length of one check, from the record, not a timing of the queue.

## The details, for engineers

The story above is complete without this section. These are the exact names and where each fact lives.

- **The crash.** SIGSEGV at pc 0, under `llama_log_internal`, from `lb_fit_estimate` and `common_fit_measure`. Two tombstones, 2026-11-19 01:12 and 01:13, OnePlus 13, with the same frames.
- **The cause.** `common_fit_measure` holds a `common_fit_log_scope` while it reads a model's headers. The scope saves llama.cpp's log callback, installs its own, which forwards through a pointer to the scope itself, and puts the saved one back when it ends. The callback is process-wide, so two measurements interleave: the second saves the first's callback as "the original", the first ends and its stack frame is gone, and the second's callback forwards through that dead frame to a garbage function pointer. The code is `common/fit.cpp`, `common_fit_log_scope`, and `src/llama-impl.cpp`, `llama_log_set`.
- **Where else it could hit.** A model load's automatic context size runs the same measurement, so an estimate during a load could have hit it too.
- **The fix.** The bridge's `lb_measure_ctx` takes a lock around the call, from `sdk/native/bridge/src/config.cpp`:

```cpp
std::mutex g_fit_mutex;
```

```cpp
int64_t lb_measure_ctx(common_params & params, uint32_t n_ctx, uint32_t * n_ctx_train, int64_t * draft_bytes) {
    std::lock_guard<std::mutex> one_at_a_time(g_fit_mutex);
```

- **The test.** `fit_estimates_at_once_all_answer` in `sdk/native/bridge/tests/lb_tests.cpp`: 8 threads, 6 estimates each, on upstream's tiny test model, requiring every estimate's `n_ctx` to equal that of a first, single estimate. SIGSEGV in 3 runs of 3 without the lock, all pass in 5 runs of 5 with it.
- **The demo.** D101: the demo's fit is a formula on file sizes against half the phone's total RAM (the CPU device's `memoryTotal`), with the encoder's size taken from the catalog or the Hub's listing. The KV cache is not modelled, so a model with a large cache per token can read "Runs well" and still fit a shorter context than the word suggests; a load's own automatic context handles that.
- **The other callback I checked.** The JNI layer has its own log listener, `g_log_listener`, and it needs no lock: only `runtimeSetLog` reads or writes it, and the native log threads work from the `user` pointer they are given ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f202)). A comment that said otherwise was wrong and is corrected. One thing is unverified: whether a host test JVM ever starts two runtimes at once.

If you call `estimateFit` yourself, this is the SDK's own line for it:

```kotlin
val fit = llama.estimateFit(hub.model("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))   // headers only before a download
```

The SDK and its tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
