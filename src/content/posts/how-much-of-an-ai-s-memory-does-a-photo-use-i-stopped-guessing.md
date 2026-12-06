---
title: How much of an AI's memory does a photo use? I stopped guessing
description: An AI chat can only keep so much of the conversation in mind at once, and every photo you send uses some of that room. The amount depends on the photo. Llama Bro now asks for the exact figure before sending, and the answer comes back in about a hundredth of a second.
pubDate: 2026-12-06
type: note
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f207
  - docs/decisions.md#d232
  - sdk/README.md#request-options
  - docs/decisions.md#d225
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. A chat with such a model has a limit: the model can hold only so much of the conversation at once. That is the memory in the title: the model's room for the chat, not the phone's own memory or storage. Words use some of that room, and so does every photo you attach. An app that wants to say "this will not fit" has to know how much a photo uses.

The model works in small pieces, roughly a word or part of one, called tokens. Room is counted in them.

## What I used to do

I guessed. The app counted 1,536 pieces for any photo or voice recording, whatever it was. I had not measured that figure.

## What a photo actually costs

I sent a 929 by 1,024 pixel photo to Qwen3.5 4B, a model that can look at pictures. It took 930 pieces. Three photos took 2,790. The guess of 1,536 was too high for one photo, and a long way too low for three.

```sketch
kind: bars
alt: The app guessed 1,536 pieces for a photo. A 929 by 1,024 photo took 930.
caption: One photo, counted on a Mac with Qwen3.5 4B. The old figure was a fixed guess for any photo, not a measurement.
unit: pieces
bars:
  - { label: The old guess, value: 1536 }
  - { label: The real count, value: 930, tone: warm }
```

## Asking for the exact number

The open-source code Llama Bro uses to run models can count a chat's pieces without answering it. I ask it before sending. For every chat I tried, its count was the same as the count the model reported after it answered. I tried no photo, one and three, with the model's thinking step switched off and on, and with standing instructions and a tool (a way for the model to ask the app to do something) added. I did the same with words and a sound clip on a small test model.

## How long it takes

It does not run the part of the model that reads the photo. It only looks up the photo's size, so it is quick:

- A photo: 9 to 10 ms (thousandths of a second).
- Three photos: 20 ms.
- Words alone: 2 to 4 ms.
- The first count after loading a model: 31 to 39 ms.

Each time is from one call, on a Mac. I have not timed it on a phone.

## The details, for engineers

The route is `POST /v1/chat/completions/input_tokens`. In build b12653, `handle_count_tokens` in `server-context.cpp` parses the body as a chat and measures it with `process_mtmd_prompt(…, true)`. It decodes each file for its size and never runs the image encoder. `HostTokenCountTest` compares the count with the turn's reported prompt tokens on Qwen3.5 4B Q4_K_M. `HostAudioTest.aCountIsTheTurnsPromptTokens` does the same for words and a clip on tinyLFM3-Omni. Both pass on a Mac. Their small test picture takes 14 pieces; the larger JPEG above also matched.

In the SDK, the count takes the same arguments as `send`, changes nothing, and includes the history, the tools and each attachment ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d232)):

```kotlin
val tokens = chat.countTokens("What is in this picture?", Content.Image(MediaSource.file(photo.path), "image/png"))
```

Not measured: the time on a phone, other models' picture and audio readers, and long clips. Details are in [the finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f207).
