---
title: Saving a chat to disk is only worth it for long chats
description: Saving a long chat to the phone's storage cut the wait for the next answer from 8.4 seconds to 5.3. The file was 297 MB. For a short chat the saving is under a second, and the storage is real.
pubDate: 2026-12-06
type: opinion
tags: [memory, llama.cpp, Llama Bro]
draft: true
sources:
  - docs/research/findings.md#f135
  - docs/decisions.md#d59
  - BENCHMARKS.md#waiting-times
derived:
  - { value: "1.3", from: "6.7 - 5.4" }
  - { value: "3.1", from: "8.4 - 5.3" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. This post is about what happens when the phone frees the model's memory in the middle of a conversation, and whether it is worth saving the conversation to the phone's storage first.

My claim: save it only for long chats. The saving is real, but it comes with a very large file, and for a short chat the saving is too small to pay for it.

## Why a chat has to be read again

A phone has limited memory, and a model takes gigabytes of it. So my demo app frees the model when you leave the app for a while, and Android may free it sooner if it needs the room. When you come back and send your next message, the model has to be loaded again.

That is the first wait: loading, which took 4 to 5 seconds in my test. The second wait is less obvious. A model does not remember a chat the way you do. To answer your next message it has to read the whole conversation again from the start, and nothing appears on screen until it has finished reading. A long chat takes longer to read.

Using the model's own memory of the chat as a file is the obvious fix. llama.cpp, the free program that runs the model, can save what it has read of a chat to a file and load it back. If the file is there, the model skips the reading.

## What I measured

I tried this on Qwen3.5 4B, a model with four billion numbers in it, with a chat of 3,074 tokens. A token is the small piece a model works in, roughly a word or part of one, so that is a few pages of conversation. The phone ran the model on its AI chip.

After the model was freed and loaded again:

- Reading the chat again took 3.5 seconds before the answer could start.
- Restoring the saved file took 0.3 seconds, and the answer was the same.
- Saving the file took 0.2 to 0.4 seconds, and so did restoring it.
- The whole wait, from loading the model to the answer, went from about 8 seconds to about 5. In the run I looked at closely, it was 8.4 seconds against 5.3.

That is about 3.1 seconds saved. Loading the model, the part I could not shorten, is most of what is left.

The cost is the file. It was 297 MB for those 3,076 tokens, about 97 KB for every token. A full chat of 8,192 tokens, the size I set the model's memory to, would be about 800 MB. That is one chat, on a phone whose storage the person also wants for photos and for the models themselves.

## Why I would build it only for long chats

Reading speed is what makes a chat expensive to re-read, and it is fast on this phone's AI chip: 3,074 tokens took 3.6 seconds the first time. A short chat is read again in a fraction of that time. For a short chat the saving, as the record puts it, is under a second. A saved file cannot buy more than the reading it replaces.

The file grows with the chat, and so does the reading it replaces. So a long chat is where both are large, and the question is whether the saving is worth the storage. A person who keeps coming back to one long conversation, a long document or a long project, would feel it. A person who asks a quick question and leaves would pay for a file they will never use.

That is why the design I would build is narrow: one file, for the chat that was open when the model was freed. It is written when the model is freed and deleted when it is used, when the chat changes or when it is deleted. Short chats are skipped. So the storage is at most one chat's worth, not one for every conversation.

Whether to build it at all is still open. [The record of the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d59) says so plainly: I measured it and wrote down what it would cost, and I have not decided to build it.

## The strongest objection

Storage is cheap, and a wait is a wait. If a person can save 3 seconds for 297 MB, why not do it for every chat, long or short, and stop thinking about it?

Two reasons. A phone's storage is shared with everything else the person owns, and a file per chat adds up quickly at 97 KB a token. And the benefit does not grow with the file in the same way for every chat: a short chat costs a small file and saves a fraction of a second, so the person pays for almost nothing in return. I would rather the app did not ask for hundreds of megabytes to save a blink.

## What I have not shown

One phone, one model, one chat length, two runs. The other run gave 7.6 seconds against 4.7, so the gap was about the same, but that is not a spread across phones or models.

A later run, in the benchmark table I publish for the project, gave 6.7 seconds for reading the chat again against 5.4 for restoring it. That is a gap of about 1.3 seconds, not 3.1, and it was measured once, by the project's benchmark script. I do not know why the two gaps differ. The claim holds either way, and it is a reason to say the saving is between about 1 and 3 seconds rather than to quote one number.

Short chats I did not measure at all. The claim about them comes from the reading speed, not from a test.

## The details, for engineers

The story above is complete without this section.

- The calls are llama-server's slot actions, `/slots/0?action=save` and `/slots/0?action=restore`, reachable through `rawRequest(Endpoint.SlotsAction)`.
- The test is `SlotCacheDeviceTest` in the acceptance app. It runs only when given `-Pandroid.testInstrumentationRunnerArguments.slotCache=Qwen3.5-4B-Q4_K_M.gguf`. Context 8192, temperature 0, two runs.
- Run 2: load 5.4 s. First turn 3,074 tokens at 909 tokens a second (3.6 s), answer "40". Save 366 ms, 311,647,056 bytes. After a reload, reading again took 3.5 s (906 tokens a second), "40". After another reload, restoring took 210 ms, then 4 new tokens with 3,070 cached took 325 ms, "40".
- Qwen3.5's hybrid layers restore correctly.
- [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f135) of the finding has the rest.
