---
title: The smallest AI chat on my phone has room for only four or five minutes of voice messages
description: When you send an AI model a voice message, it takes up room in the chat, just as typed words do. How much room a minute of speech took on my phone, what that means for a chat of the smallest size, and what a few voice notes cost in waiting.
pubDate: 2026-12-06
type: note
tags: [voice, memory, Llama Bro]
sources:
  - docs/research/findings.md#f152
  - docs/research/findings.md#f153
  - docs/decisions.md#d33
  - docs/decisions.md#d76
  - sdk/llamabro/src/main/kotlin/com/suhel/llamabro/ModelConfig.kt
  - sdk/acceptance/backends/src/androidTest/kotlin/com/suhel/llamabro/sample/AudioDeviceTest.kt
derived:
  - { value: "325", from: "4096 / 12.6" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. You can chat with a model by typing, and you can also send it voice messages: you record a clip and the model listens to it. This post is about what a voice message costs, and the cost is not mainly seconds of waiting. It is room.

## Why a chat has a limit

A model can only hold so much of a conversation at once. That room is counted in small pieces, roughly a word or part of one, called tokens. When a chat is full, the oldest parts have to go. Everything you add uses some of it: what you type, what the model writes back, and a voice message too.

How much room a chat gets is set when the model loads. By default, Llama Bro gives it as much as the phone's free memory allows, up to 16,384 pieces, and never less than 4,096. So 4,096 is the smallest chat it will make, and the one a phone short on memory ends up with.

## What a minute of speech costs

I sent a clip of 30.47 s of speech to the model on the phone's AI chip. The voice in it was a computer-made one, from the Mac's built-in speech, not a person. The clip took up 383 pieces of the chat. That is 12.6 pieces for every second of speech.

| Voice message | Room it takes |
| --- | --: |
| 30.47 s clip | 383 pieces |
| 2 minutes | about 1,500 pieces |

Llama Bro's demo app stops a voice message at 2 minutes, which is about 1,500 pieces.

In a chat of the smallest size, 4,096 pieces, that rate leaves room for about 325 seconds of audio, a little under five and a half minutes, if nothing else were in the chat. The chat also has to hold your typed messages and the model's answers, so in practice it is roughly four to five minutes of voice. A chat with four times the room holds four times as much.

This is one model, LFM3-Omni-2B, on one phone, measured with one clip. I have not checked it against real voices, other languages or other models.

## What it did to the waiting

The model heard the clip well. It wrote down the whole 30.5 s clip, word for word, in 3.4 s, and when I asked it about the clip, the summary was correct and the first word of it arrived after 0.6 s.

The waiting that did change was for the messages after it. With three voice notes of 30 s each in the chat, the test then sent a fourth message, text only. Its answer started after 790 to 824 ms. With no voice notes in the chat, the same step took 113 to 176 ms.

Most of that extra wait, about 550 ms, was the phone going back over the last voice note again. I found why and fixed it: in a later run on the same phone, the answer to that fourth message started after 522 ms instead of 824 ms. That is written up in [why every new message made the phone listen to the last voice note again](/blog/why-every-new-message-re-read-the-last-voice-note-and-the-fix-that-cut-it-from-1/).

## The details, for engineers

The note above is complete without this section.

- **Model and test.** LFM3-Omni-2B (Q4_K_M, with its Q8_0 encoder for audio) on the phone's NPU, in the `AudioDeviceTest` acceptance test, using a clip made with macOS `say`. It gave the same transcript from a file and from a descriptor. The test itself loads the model with a fixed context of 8,192 tokens; the 383 is the prompt with the clip less the same prompt without it.
- **The arithmetic.** 383 tokens for 30.47 s is 12.6 tokens a second. The record's own figure for 2 minutes is about 1,500 tokens, and for a 4,096-token context roughly 4 to 5 minutes of audio. 4,096 is the floor of `ContextSize.Auto`, which otherwise picks the largest context up to 16,384 that fits in free memory.
- **The 790 to 824 ms** is the time to the first token of a text-only fourth turn, in a chat holding three 30 s voice notes. About 200 ms of it is base64 and JSON handling, about 30 ms is decoding the WAV files and tokenizing, and about 550 ms is the prompt cache stopping just before the last voice note, so that clip is encoded again and 525 tokens are processed again. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f152) has the breakdown, and [the cause](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153) is a rule in how llama.cpp reuses its cache on this family of models. With patch 0004 the same turn's first token came after 522 ms.
