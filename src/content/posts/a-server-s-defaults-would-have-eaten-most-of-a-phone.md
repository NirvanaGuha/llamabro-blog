---
title: Settings made for a big computer would have filled most of a phone's memory
description: The program people use to run AI models on a computer comes with settings that assume memory to spare. On a phone they could have taken about 14 GB. The ones I chose take about 1.4 GB, and each was measured on a phone.
pubDate: 2026-12-06
type: opinion
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f11
  - docs/research/findings.md#f10
  - docs/research/findings.md#f9
  - docs/decisions.md#d17
  - research/p0/results/session2.md#checkpoints-and-ram-cache-trace-level-run-of-the-t7-conversation
  - research/p0/results/session2.md#test-c-phone-defaults-npu-u-mtp-off-2-rounds
  - research/p0/results/session1.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It is built on llama-server, the part of llama.cpp that waits for messages and answers them. llama.cpp is a free, open-source program that does the work of running a model, and llama-server is usually run on a computer that answers several people at once. In the app, it does the same job inside the phone.

My claim is that the settings a program like that ships with are not a starting point for a phone. They were chosen for a machine with memory to spare, and each one has to be measured again before you trust it. Left as they came, these would have used up most of the phone's memory.

## One save point is 50.25 MiB

When you chat with a model, it keeps its place in the conversation. If you go back and change something you said earlier, it does not have to read the whole chat again from the start. It jumps back to a saved copy of its place. The program calls that saved copy a checkpoint, and I will say "save point".

A save point is not small. For the model I tested, Qwen3.5 4B, one is 50.25 MiB (a MiB is a little over a million bytes). That size is the same however long the chat is. And a chat makes two of them for every turn, where a turn is one message from you and the answer to it.

When you leave a chat, the program can keep it in the phone's memory, so that going back to it is quick. I ran a 10-turn chat and had it kept that way. It took 1,080 MiB, a little over a gigabyte, and that was the chat alone, with the model not counted. The chat had made 20 save points. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f11) has the run.

## What the defaults add up to

llama-server's defaults allow four chats at once. Each may keep up to 32 save points. Beyond that, it may keep up to 8 GB of older chats in memory.

Worked out for the worst case, four chats of 32 save points at 50.25 MiB each come to 6.4 GB. The older chats kept in memory add up to 8 GB. That is about 14.4 GB before the model itself, which takes another 2.8 GB. The phone I measured on, a OnePlus 13, has 15.5 GB. My notes say that on an ordinary 8 GB phone, Android would close the app well before the memory ran out.

```sketch
kind: bars
alt: The most memory the saved chats could take is about 14.4 GB with llama-server's defaults and about 1.4 GB with the ones I chose, not counting the model.
caption: Worst case, worked out from sizes measured with Qwen3.5 4B on a OnePlus 13. The model is not counted.
unit: GB
bars:
  - { label: llama-server's defaults, value: 14.4, tone: soft }
  - { label: The ones I chose, value: 1.4, tone: warm }
```

That is a worst case. Nobody sits in four chats of 32 save points. But a phone does not say no politely. When it runs short, the app closes in the middle of a chat, and the person using it has no idea why.

## What I chose, and what I checked

The phone settings are one chat at a time, 8 save points, room for about 1 GB of older chats, and reading your message in passes of 512 pieces. The pieces are the small parts of words a model works in. Together the first three come to about 1.4 GB in the worst case. [The decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d17) says each was measured on a phone. What I can show for them:

- **Save points.** Eight cover about the last four turns. A chat kept with that limit takes about 430 MiB, so the room for older chats holds about two.
- **Passes of 512.** The program only checks whether you pressed stop between passes. In passes of 2,048, which is its default, the app took between 1.7 and 2.6 seconds to be ready for anything else after I pressed stop while it was reading a long message. In passes of 512 it took 0.37 to 0.44 seconds. Reading speed and memory were the same within a round of tests. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f9) has the table.

One default I kept. A second setting, the size of the piece read in one step inside each pass, can be raised from 512 to 1024 or 2048. Neither was faster than 512 beyond the normal variation between runs, and at 2048 the most memory it used was 879 MB, against 744 MB at 512. So I left it alone. Measuring again does not always overturn a default. It tells you which ones to keep.

## The strongest objection

The defaults are not wrong. They suit what llama-server is usually for: one machine answering several people at once, with memory to spare. A phone has one person on it, and no memory to spare.

A fairer objection is about what I gave up. With fewer save points, changing something far back in a long chat means reading much more of it again, and I cannot say from my notes how often that happens to a real person. I took that trade because the alternative was losing the app.

## What this does not show

One phone, one model, and one 10-turn chat. A model with a bigger save point would change every figure here. The 1.4 GB is a worst case worked out from the sizes I measured, not a reading of the phone under load.

If you are putting a server's code on a phone, the settings are where I would look first. The numbers above are in [the notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/results/session2.md), and the app that uses them is on [the project page](/projects/llama-bro/).
