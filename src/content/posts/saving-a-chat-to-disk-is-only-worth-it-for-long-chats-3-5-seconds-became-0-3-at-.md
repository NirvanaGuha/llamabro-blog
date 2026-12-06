---
title: Saving a chat to the phone's storage is only worth it for long chats
description: In my test, saving a long chat to the phone's storage cut the wait for the next answer by about 1 to 3 seconds, and the file was 297 MB. For a short chat the saving would be under a second, and the file would still take space.
pubDate: 2026-12-06
type: opinion
tags: [memory, storage, Llama Bro]
sources:
  - docs/research/findings.md#f135
  - docs/decisions.md#d59
  - BENCHMARKS.md#waiting-times
derived:
  - { value: "1.3", from: "6.7 - 5.4" }
  - { value: "3.1", from: "8.4 - 5.3" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. When the phone frees the model's memory in the middle of a conversation, the next answer takes longer. This post is about whether it is worth saving the conversation to the phone's storage first, so that wait is shorter.

My claim: only for long chats. The saving is real, but it costs a very large file, and for a short chat the saving is too small to pay for it.

## Why a chat has to be read again

A model takes gigabytes of a phone's memory. So my demo app frees it after you leave the app for a while, a minute by default, and at once if Android says it needs the room. When you come back and send your next message, the model has to be loaded again.

That is the first wait: loading, which took 4 to 5 seconds in my test. The second wait is less obvious. To answer your next message, the model has to read the whole conversation again from the start, and nothing appears on screen until it has finished. A longer chat takes longer to read.

There is a way round the second wait. llama.cpp, the free program that runs the model, can save what it has already read of a chat to a file and load it back later. If the file is there, the model skips the reading.

## What I measured

I tried this on Qwen3.5 4B, a model made of four billion numbers, with a chat of 3,074 tokens. A token is the small piece a model works in, roughly a word or part of one, so that is a few pages of conversation. The phone ran the model on its AI chip.

After the model was freed and loaded again:

- Reading the chat again took 3.5 seconds before the answer could start.
- Restoring the saved file instead took 0.3 seconds, and the answer was the same.
- Saving the file, and restoring it, each took 0.2 to 0.4 seconds.
- The whole wait, from loading the model to the answer, went from about 8 seconds to about 5. In the run I looked at closely, it was 8.4 seconds against 5.3, about 3.1 seconds saved.

Loading the model, which the file does not shorten, is most of what is left.

The cost is the file: 297 MB for that one chat, about 97 KB for every token. A chat of 8,192 tokens, the most the model could hold in this test, would need about 800 MB. That is one chat, on a phone whose storage the person also wants for photos and for the models themselves.

## Why only long chats

The file grows with the chat, and so does the reading it replaces. A saved file can never save more time than that reading takes, and on this phone's AI chip reading is fast: the 3,074 tokens took 3.6 seconds the first time. A short chat is read again in a fraction of that. My notes put the saving for short chats at under a second.

So a long chat is where the saving is large enough to weigh against the storage. A person who keeps coming back to one long conversation would feel it. A person who asks a quick question and leaves would pay for a file they never use.

That is why the design I wrote down is narrow: one file, for the chat that was open when the model was freed. It would be written when the model is freed, and deleted when it is used, when the chat changes or when the chat is deleted. Short chats would be skipped. The storage would be at most one chat's worth.

None of this is in the app. I measured it and wrote down what it would cost, and [the record of the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d59) says plainly that whether to build it is still open.

## The strongest objection

Storage is cheap, and a wait is a wait. People notice every second they stare at a blank screen, and one rule for every chat is simpler than a rule with an exception. If a few hundred megabytes buys a second or more, why not save every chat and stop thinking about it?

Because the files add up at 97 KB a token, on storage shared with everything else the person owns. And the return shrinks with the chat: a short chat's file is smaller, but it buys a fraction of a second. I would rather the app did not take storage to save a blink.

## What I have not shown

One phone, one model, one chat length, two runs. The other run gave 7.6 seconds against 4.7, about the same gap.

A later single run, in [the project's benchmark table](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/BENCHMARKS.md#waiting-times), gave 6.7 seconds for reading a 3,000-token chat again against 5.4 for restoring it: a gap of about 1.3 seconds, not 3.1. I do not know why the two differ. That is why I say the saving is about 1 to 3 seconds rather than quote one number. The claim holds either way.

Short chats I did not measure at all. The figure for them comes from the reading speed, not from a test.

## The details, for engineers

The story above is complete without this section.

- The calls are llama-server's slot actions, `/slots/0?action=save` and `/slots/0?action=restore`, reachable through `rawRequest(Endpoint.SlotsAction)`.
- The test is `SlotCacheDeviceTest` in the acceptance app. It runs only when given `-Pandroid.testInstrumentationRunnerArguments.slotCache=Qwen3.5-4B-Q4_K_M.gguf`. Context 8192, temperature 0, two runs.
- Run 2: load 5.4 s. First turn 3,074 tokens at 909 tokens a second (3.6 s), answer "40". Save 366 ms, 311,647,056 bytes (3,076 tokens). After a reload, reading again took 3.5 s (906 tokens a second), "40". After another reload, restoring took 210 ms, then 4 new tokens with 3,070 cached took 325 ms, "40".
- Qwen3.5's hybrid layers restore correctly.
- [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f135) of the finding has the rest.
