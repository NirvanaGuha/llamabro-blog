---
title: Checking on the phone's AI chip over and over put 82,000 error lines in the phone's log in four seconds
description: One speed setting for the phone's AI chip made the phone's own software log an error every time it looked and found nothing. The flood pushed my app's messages out of the log. A small change stopped it and cost no speed.
pubDate: 2026-12-15
type: note
tags: [NPU, Android, llama.cpp]
sources:
  - docs/research/findings.md#f162
  - docs/decisions.md#d86
  - docs/decisions.md#d90
  - docs/decisions.md#d259
  - sdk/native/patches/README.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio does on a computer. Many phones have a chip built for AI. Llama Bro can hand a model to it, and a model can run there instead of on the main processor. This post is about one setting for that chip, and a side effect that buried my app's own messages.

## What the setting does

When the AI chip is working, the main processor has to find out when it is done. It can go to sleep and be woken, or it can keep asking, "finished yet?" in a loop. Engineers call the second one polling. Asking all the time keeps the processor awake and quick to react, so speech and chat ran faster with it on.

## What went wrong

Every time the main processor asked and the chip had nothing yet, Qualcomm's software on the phone, which sits between my app and the chip, wrote an error line to the phone's log. The log is the running list of messages that apps and the system write while they work, which developers read with a tool called logcat. The error looked like this:

```text
dspqueue_cpu.c:1864 … wait_signal_locked … DSPQUEUE_SIGNAL_RESP_PACKET
```

Nothing was actually wrong. An empty answer is not a failure, but it was logged as one. That software works inside my app, so the log counted every one of these lines as my app's. With polling on and a model loading onto the chip, 82,076 of them went into the log under my app's name in about 4 seconds. That was my test app, in the same form it ships in, started fresh on a OnePlus 13.

The phone protects its log from floods by throwing messages away once a program writes too many (the log's own message says the quota is 300). It threw away my app's messages too. The one I was waiting for, the line saying the model had loaded, never arrived, so my automatic check on the phone failed. When the chip was idle, nothing was logged.

## The fix

The original llama.cpp, the free, open-source program Llama Bro is built on, already had a way to ask without the error. It asks "is there an answer yet?" and gets a plain "not yet" back, with nothing written to the log. At the time it used that only on Windows. I made the same change for Android, as one small patch. (A patch is a small change I make to llama.cpp's code.) What was left was a single ordinary notice for each channel my app opened to the chip.

## It cost no speed

I made the phone read a 55-word text aloud, 19.84 seconds of audio, with polling on and the log cleared before each run. Speed is counted against playback: above 1 means the phone makes speech faster than it takes to play.

| | Speed | Error lines left in the log |
| --- | --: | --: |
| Without the patch | 2.26 times playback | 2,900, after 10 drops |
| With the patch, run 1 | 2.27 times | none |
| With the patch, run 2 | 2.26 times | none |

Those runs came after about 25 minutes of other tests, so the phone was warm. Later the same day, on a phone that had been cooled, with a minute between runs, the patched build gave 2.39, 2.37 and 2.38 times. So the patch costs nothing, and a warm phone loses about 5%. My earlier energy measurement of polling included the flood of logging, so the true cost of polling can only be lower.

## What I have not checked

This is one phone. I measured speech, not chat, for the speed comparison.

Much of this has changed since. [The decision to turn polling on](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d86) did not last the day: [I turned it back off](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90), the way llama.cpp had it, and moved the patch to a side branch with the speech work. Later, llama.cpp itself changed to check for a short while and then sleep, and Llama Bro now follows that ([the current decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259)); [another note](/blog/three-ways-a-phone-can-wait-for-its-ai-chip-keep-checking-check-then-sleep-or-sl/) compares the three ways of waiting. llama.cpp now also asks without the error on Android, so my patch is no longer needed and I have dropped it. I have not re-run this flood test on that newer build. The lesson that holds: if your app's log goes quiet when the AI chip starts, look for a flood before you look for a bug.

The full measurements are in [the research record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f162).
