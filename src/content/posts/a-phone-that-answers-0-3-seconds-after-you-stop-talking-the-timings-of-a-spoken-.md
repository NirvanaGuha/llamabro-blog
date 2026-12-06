---
title: A phone that answers 0.3 seconds after you stop talking
description: The measured timings of one spoken conversation with an AI model on a phone, with nothing sent to a server. How long until it speaks, how fast it talks, how fast it stops, and how much memory it takes.
pubDate: 2026-12-06
type: note
tags: [voice, NPU, benchmarking]
sources:
  - docs/research/findings.md#f170
  - docs/research/findings.md#f166
  - docs/research/findings.md#f178
  - research/voice/phone-turns.py
  - docs/decisions.md#d95
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. One thing it can do is hold a spoken conversation: you talk, the phone answers out loud. Here are the timings of one such run, measured on a OnePlus 13, using the phone's AI chip, the one built for running AI models. They are the numbers that decide whether talking to it feels like a conversation.

## The test

I played the phone a question lasting 5.3 seconds, made by the Mac's built-in voice: "Can you tell me a short story about a lighthouse keeper who finds a message in a bottle?" Then I marked the end of the question, the way letting go of a push-to-talk button would, and timed what came back. The model is LFM3-Omni-2B, which both listens and speaks. This is one phone and one question, repeated a few times.

## How long until it speaks

When the question is sent at the pace of a person talking, as a microphone would send it, the phone has already taken it in by the time you stop. The first words of the reply appear as text 0.13 to 0.15 seconds later, and the first piece of the spoken reply is ready to play 0.29 to 0.31 seconds after you stop. That is the moment the sound reaches the program listening for it; playing it through a speaker would add a little on top, which I did not time.

When the same question is sent all at once, the first sound takes 1.5 to 1.6 seconds, because the phone has to take in the whole question first. A real conversation is the first case.

A later benchmark run of mine, a single turn on the same phone, gave 0.38 seconds. So the honest figure is a third of a second or a little more.

## How fast it talks

The reply was 20.3 seconds of speech, and it took 12.2 to 12.4 seconds to produce. That is 1.64 to 1.66 times faster than real time, so the voice stays ahead of what you are hearing and does not stall.

## How fast it stops

I cancelled a reply 2 seconds into the speech. It stopped 79 to 84 milliseconds later. Closing the conversation frees the phone for the next one in 1.0 second, and a new conversation is ready 10 milliseconds after that.

## Memory

With the model loaded and a reply made, the program running the model takes about 1.8 GB of the phone's available memory, which went from 5.7 GB to 3.9 GB. Nearly all of it sits in memory shared with the AI chip, not in the program itself.

## Showing the words you said

An app may want your own words on screen as text. That costs time.

- On its own, turning the 5.3-second question into text takes 0.59 to 0.61 seconds (1.7 seconds the first time).
- With one conversation open, there is room for only one job at a time, so a request for that text waited and gave up after 20 seconds.
- With room for two jobs at a time, doing it before the reply moves the first sound to 1.04 to 1.26 seconds, from 0.32. Doing it while the reply is made gives you the text 1.7 seconds after you stop, moves the first sound to 0.59 to 0.63 seconds, and slows the voice to 1.49 to 1.51 times real time.
- Room for two jobs costs about 0.1 to 0.4 GB more memory, and the readings drift by 0.3 GB between runs.

## What I have not measured

Only this phone and this model, and one question. The reply is a story, so the 1.64 to 1.66 figure is for story-like speech. Other runs of mine got lower figures: an earlier test, with the question sent all at once and the clock started when the reply was asked for, gave 1.56 to 1.61 times real time, and the later benchmark run gave 1.38 times. I have not pinned down why that one is lower.

## The details, for engineers

This is the whole run; the story above is complete without it. The run used `/v1/realtime` from llama.cpp, the open-source program Llama Bro is built on, with the NPU (`-dev HTP0 -ngl 99`, `GGML_HEXAGON_OPPOLL=1`, patches 0001-0008), LFM3-Omni-2B Q4_K_M with its Q8_0 projector, `-c 4096 -np 1` (`-c 8192 -np 2` for two slots), seed 42, thermal status at most 1 at each start, driven over `adb forward`. "First audio" is the first `response.output_audio.delta` reaching the client, timed from `input_audio_buffer.commit`; the speed is seconds of audio over seconds from the commit to `response.done` (`research/voice/phone-turns.py`). The benchmark's record describes this run as timed to the end of speech, which the script does not bear out, so the cause of the gap to 1.38x is open. The benchmark's 0.38 s and 1.38x are from the README's one-round benchmark, in [its record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f178). The session is set up with a voice, a language and an instruction to answer, without which it does not answer properly. The decision to build voice on it is in [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d95), and the run is in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f170).
