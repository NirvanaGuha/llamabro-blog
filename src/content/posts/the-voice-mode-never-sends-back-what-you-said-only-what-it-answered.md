---
title: When you talk to the AI on my phone, it writes out its answer but not what you said
description: In Llama Bro's voice mode the screen can show the answer's words as it speaks them, but the program underneath never writes down yours. Showing them takes a second listen to your recording, and that costs time or memory.
pubDate: 2026-12-06
type: note
tags: [voice, llama.cpp, memory, Llama Bro]
sources:
  - docs/research/findings.md#f169
  - docs/research/findings.md#f170
  - docs/decisions.md#d95
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. One thing it does is hold a spoken conversation: you talk, the phone answers out loud. I wanted the screen to show both sides as text, your words and the answer's, the way a chat does. The answer's words come for free. Yours do not come at all.

## What the program sends back

The program underneath is llama.cpp, the free, open-source program that does the work of running the model. Its voice feature, in the version I use, is a conversation that you open and then feed with sound from the microphone. As the model answers, it sends back the text of its answer a little at a time, which is what the screen can show. For the words you spoke it sends nothing: it keeps your recording, but never writes it out. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f169) points to the lines of its code that do this.

It does have a second kind of conversation, one that only writes down what you said and never answers. You pick one kind or the other, and the choice is fixed as soon as the first sound goes in. So one conversation cannot both answer you and write down your words.

## Getting your words anyway

The way round it is a second pass: give the same recording to the model again and ask it only for the written version, called a transcript. I timed that on a OnePlus 13, with the model running on the phone's AI chip, using one spoken question 5.3 seconds long. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f170) has the setup.

On its own the transcript took about 0.6 seconds (1.7 seconds the very first time), and the words were exactly right. The catch is that the model has room for only one job at a time, and an open conversation keeps that room for as long as it is open. A request for a transcript made during a conversation just waits; in my test it was still waiting when it timed out after 20 seconds.

So there are two choices. Write out your words first, and the spoken answer starts about 0.8 seconds later than it would have. Or give the model room for two jobs, so the transcript is made while it answers: the answer then starts about 0.3 seconds later, and the room for the second job takes 0.1 to 0.4 GB more of the phone's memory. For how quickly the phone answers without any of this, and the exact ranges, see [a phone that answers 0.3 seconds after you stop talking](/blog/a-phone-that-answers-0-3-seconds-after-you-stop-talking-the-timings-of-a-spoken-/).

## What I decided

Llama Bro's voice mode uses llama.cpp's conversation [unchanged](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d95). So an app built on it that wants to show what you said has to ask for your words in that second pass. The other way would be to change how llama.cpp handles the conversation, and I chose to leave it as it is.

## The details, for engineers

The story above is complete without this section. This is the same finding in the program's own terms, at llama.cpp b12479.

- In a `/v1/realtime` session of type `realtime`, a committed turn becomes a user item holding `input_audio` with no `transcript`, and no `conversation.item.input_audio_transcription.*` event follows: `on_commit` in `tools/server/server-realtime.cpp` returns unless the type is `transcription`. The type cannot change after the first audio or message.
- The reply's text arrives as `response.output_text.delta`; that is the only caption a conversation gives.
- A session holds its slot while open, so with `-np 1` a transcription request waits for it to close. In the SDK the second pass is `Model.transcribe` on the same model with `parallelSlots = 2`.
- Measured on LFM3-Omni-2B through `/v1/audio/transcriptions`, audio sent at real time, `-c 8192 -np 2` for two slots: transcribing alone took 0.59 to 0.61 s warm. Transcribing after the commit moved the reply's first audio from 0.32 s to 1.04 to 1.26 s; transcribing while the reply was made moved it to 0.59 to 0.63 s and slowed the reply to 1.49 to 1.51 times real time.
