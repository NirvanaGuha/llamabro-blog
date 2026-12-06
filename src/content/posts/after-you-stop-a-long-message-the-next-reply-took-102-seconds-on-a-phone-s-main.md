---
title: After you stop a long message, the next reply took 102 seconds on a phone's main processor
description: Stopping an AI reply does not remove your message from the chat, so the phone reads it all again before answering the next one. For a message of about 3,000 tokens (pieces of words), the Qwen3.5 4B model on a OnePlus 13 took 102 seconds on the main processor, 34 on the graphics chip and 3.4 on the AI chip.
pubDate: 2026-12-06
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f78
  - sdk/README.md#what-each-call-does
  - docs/architecture.md#11-what-the-sdk-is
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI chat models on an Android phone itself, with nothing sent to a server. This note is about one slow reply I measured, and it is not a bug.

## What happens

You paste a very long message and send it. A moment later you press Stop. Then you type something short, such as "Say OK.", and send that.

The short message can take a long time to answer. Stopping the first reply did not take your long message out of the chat. The chat still holds it, so before the phone can answer the new message it reads the long one from the start.

I tested this with a message of about 3,000 of the small pieces a model works in, called tokens. A token is roughly a word or part of one. The test stopped the first reply 200 milliseconds in, then sent "Say OK." The Stop itself was quick: the reply ended within 2 to 4 milliseconds on every setup. The wait came after.

## How long it took

The phone was a OnePlus 13, the model was Qwen3.5 4B, and a phone has three chips that can run a model. These are the seconds until the answer to "Say OK." began to be written:

```sketch
kind: bars
alt: After a stopped long message, the next reply took 102.1 seconds on the main processor, 34.4 on the graphics chip and 3.4 on the AI chip.
caption: Qwen3.5 4B on a OnePlus 13, one run each. The same long message was stopped, then "Say OK." was sent.
unit: seconds
bars:
  - { label: Main processor, value: 102.1, tone: warm }
  - { label: Graphics chip, value: 34.4 }
  - { label: AI chip, value: 3.4 }
```

The AI chip, called the NPU, is the one built for this work. Two other models on the AI chip took 22.3 seconds (Gemma 3 4B) and 2.5 seconds (Llama 3.2 3B). My record of the test does not say why Gemma was so much slower.

These were single runs, written down as part of a wider check that each build of a small sample app works on the phone, not a speed benchmark.

## Why I left it

In a chat, the model reads each new message together with the conversation before it. A stopped message is still something the person said. llama.cpp, the free, open-source program Llama Bro is built on, has its own chat web page, and that page keeps the stopped message too, so Llama Bro does the same. I counted the wait as expected, not a bug.

It is a problem only if your app would rather forget the stopped message. My notes name two ways: use `regenerate()`, or edit the chat's history. I did not time either, so I cannot tell you what the next reply costs after them.

How quickly the Stop button works while the phone is still reading a long message is a separate question, with its own note: [How long the Stop button takes while a phone reads a long question](/blog/how-long-the-stop-button-takes-while-a-phone-reads-a-long-question/). The same three models were also put through [four basic checks on this phone](/blog/three-small-ai-models-on-one-phone-given-the-same-four-checks/).

## The details, for engineers

The story above is complete without this section.

- **Test:** `stopIsFast` cancels a prompt of about 3,000 tokens 200 ms in, then sends "Say OK." The conversation keeps the stopped user message, as `tools/ui` (llama.cpp's web client) does, so the next reply first reads the whole prompt again.
- **Cancel to the end of the stream:** 2 ms on the NPU (Qwen3.5 4B and Gemma 3 4B), 3 ms on the NPU (Llama 3.2 3B), 4 ms on the CPU and 2 ms on the GPU.
- **Next reply after the cancel:** 3.4 s on the NPU, 102.1 s on the CPU and 34.4 s on the GPU for Qwen3.5 4B; the GPU in the build with a deliberately broken NPU file took 34.3 s.
- **Fix in an app:** `regenerate()` is listed in the SDK's call table as the way to replace the last reply, and the findings name it, or editing the history, as the way to drop the stopped turn. I did not measure either.

The [full record of this test](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f78) has the rest of the table.
