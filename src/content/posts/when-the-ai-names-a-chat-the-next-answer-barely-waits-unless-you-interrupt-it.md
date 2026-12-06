---
title: When the AI names a chat, the next answer barely waits, unless you interrupt it
description: Llama Bro asks the AI model to give each new chat a short title. On one phone, a finished title cost almost nothing. A message sent in the middle of writing one waited up to about 1.4 seconds longer.
pubDate: 2026-12-06
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f206
  - docs/decisions.md#d220
  - research/titles/qwen3.5-0.8b.log
  - research/titles/qwen3.5-4b.log
derived:
  - { value: "2.3", from: "2280 / 1000" }
  - { value: "0.9", from: "917 / 1000" }
  - { value: "3.2", from: "3150 / 1000" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio for your phone. Its demo app gives every new chat a short title, the way a chatbot names a conversation in its history list. The AI model on the phone writes that title. That is extra work, done while you may already be typing your next message, so I measured what it costs you in waiting.

## What I measured

The test ran on a phone with a Snapdragon 8 Elite chip, using the phone's AI chip. I tried two models from the Qwen3.5 family, one with 0.8 billion numbers inside it and one with 4 billion. For each I timed how long the next answer took to start, in three cases: no title at all, a title that had finished, and a message sent 0.3 seconds into a title being written. I did this once with a short question and once with a long one.

- **After a finished title,** the next answer started between 13 milliseconds sooner and 71 milliseconds later than with no title. You would not notice that.
- **During a title,** the answer started later, and most of all for the 4 billion model after a long question: 2,280 milliseconds (about 2.3 seconds) against 917 milliseconds (about 0.9 seconds) with no title.

```sketch
kind: bars
alt: After a long question, the larger model's next answer started in 917 milliseconds with no title, 988 after a finished title, and 2,280 when the message was sent during a title.
caption: Time to the first words of the next answer, 4 billion model, long question, one run each.
unit: ms
bars:
  - { label: No title, value: 917, tone: soft }
  - { label: After a finished title, value: 988, tone: soft }
  - { label: During a title, value: 2280, tone: warm }
```

The title itself took 3,150 milliseconds (about 3.2 seconds) to write in that case. Your message does not wait for it to finish: it stops the title. It still has to wait for the model to be free.

## What I decided

I accepted up to 1.5 seconds of extra waiting when a message arrives during a title. The worst case I measured was 1.36 seconds, on the 4 billion model. Nothing in the app enforces the 1.5 seconds. It is the limit I judged acceptable.

Small models also write poor titles. Each model wrote eight titles in the test: two in the timed chats, and six for short everyday questions, such as what to pack for a weekend in the mountains, why a line of code in Kotlin (a programming language) fails, and a plain "hi". Judged by reading them, about three of the 0.8 billion model's eight were useful. It copied the question or the answer, or got it wrong: for the Kotlin question it wrote "Kotlin requires null types". The 4 billion model wrote about six useful ones of eight. Those counts are a judgement made by reading, not a score. So the app never asks a model with under 1 billion numbers for a title, and the chat keeps the first words you typed instead. Only those two sizes were measured, so where the line falls between them is a judgement.

## What this does not show

Each case ran once, so I do not know how much the numbers vary from run to run. I tried one moment to send the message, 0.3 seconds in, on one phone. Chats longer than one long question and its answer, such as one holding a whole document, other models, and the phone's other chips were not tested. The 4 billion file I tested is not quite the one the demo app downloads, so its titles may differ.

The full records are [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f206) and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d220).
