---
title: The phone was left in airplane mode after a test run, and I never found out why
description: After a day of automated tests on my OnePlus 13, airplane mode was on and nothing I had written could have turned it on. Why the test that taps at random now runs only on a pretend phone.
pubDate: 2026-12-06
type: opinion
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f117
  - docs/research/findings.md#f114
  - README.md#status
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. To know the app works, I test it on a real phone, a OnePlus 13. After the runs of 2026-11-12, the phone had airplane mode on.

My claim is that a test which taps the screen at random does not belong on the phone you take your measurements on. Run it on an emulator, which is a pretend phone that lives on a computer, and leave the real phone to the tests that follow a script.

## What was found, and what was not

Airplane mode switches off every radio in the phone. I did not turn it on, and as far as I can tell, nothing in the project can. I searched the app's code and the test scripts for it and found nothing: no mention of airplane mode, and no command that touches the phone's radios. One of my own test rules is that airplane mode is never switched.

So something else did it. The runs that touched the phone that day were:

- the instrumented tests, which are tests that run inside the app on the phone
- the journeys, which are scripted walk-throughs of the app, one of which pulls down the notification shade (the panel that opens when you swipe down from the top of the screen)
- the monkey, a standard Android tool that taps and swipes at random, to see whether the app survives
- an end-to-end script that taps at fixed spots on the screen

My best guess is the monkey. I had limited it to my app, and switched off its use of system keys and of jumping between apps. But a random swipe that starts at the top edge can pull that panel down, and the panel has a button for airplane mode. A stray tap while the screen was changing is the other candidate. Neither is proven.

## Why I cannot prove it

The phone keeps a running diary of what happens on it, and I read it after the runs. The diary has a fixed size of 256 KiB, about a quarter of a megabyte, and when it is full the newest lines push out the oldest. In [a related finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f114) I had already seen a 20-minute download push out the lines I wanted. During the same runs the phone also lost its connection to the computer once, and its screen locked between commands. By the time I looked, the moment airplane mode changed was gone. The diary did still hold a line saying that airplane mode was on.

That is what "I never found out why" means here: [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f117) lists a likely cause and no proof of it.

## What I changed

Two things, both because of this.

The monkey no longer runs on the phone. The emulator runs it instead, and it passes there.

And the script that checks the whole app now stops with a plain message if the phone is locked or in airplane mode, before it starts the journeys and the run with a real model. Before, a phone in that state could let a run fail later, in a way that looked like the app's fault.

## Why I moved it without proof

I moved the monkey off the phone without knowing that it was the culprit. That is the uncomfortable part of this decision, and I would rather say it than hide it.

Of the four runs on the list, three follow a script: every tap they make is written down in advance. The monkey is the one whose taps nobody chose, and it is one of the two likely causes. I had already fenced it in, and the phone still ended up in a state that nothing in the project could have put it in. A rule I had written down earlier, after touching the phone in the middle of a run broke it, is that a phone run must be left untouched. A tool that taps wherever it likes does not fit that rule, however tightly it is fenced in.

What it cost this time was a phone left in an unknown state and a cause I cannot name.

## The objection

The emulator is not the phone. My project exists because phones behave differently from everything else: the chips, the memory, the heat. A random test on a pretend phone cannot find a problem that appears only on the real one.

That is true, and I am not claiming the emulator tells me what the phone would do. What I am claiming is narrower. The random test still runs, and it passes on the pretend phone. I have [one phone](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/README.md#status) to test on, and what I lose by moving the monkey is a check of how the app survives random taps on that phone. What I keep is a phone that the scripted runs find as they left it, and a run that stops with a plain message, rather than failing later, when the phone is locked or in airplane mode.
