---
title: Telling the AI where a voice note is saved, instead of handing it the whole recording, halved the wait
description: In a Llama Bro chat holding three voice notes, each new typed message took 192 to 200 ms before the answer could begin. Pointing the model at the saved recordings cut that to 93 or 94 ms, and a cleverer fix gained nothing measurable.
pubDate: 2026-12-06
type: note
tags: [voice, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f157
  - docs/decisions.md#d87
  - docs/decisions.md#d84
  - research/ph/media-path/results-2026-11-17.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is like LM Studio for your phone: you run an AI model on the phone itself, with nothing sent to a server. You can talk to it with voice notes as well as typing. This post is about a small wait in that chat, and the simple change that halved it.

## The wait

Inside the app, Llama Bro passes each message to llama.cpp, the free, open-source program that does the work of running the model. The part of llama.cpp that takes those messages is called its server, and it runs on the phone too. Each time you add a message, the whole chat so far is sent to it again, voice notes included.

I tested a chat holding three voice notes, 2.3 MB of sound in all, with the model running on the phone's AI chip. Then I typed one more message and timed how long it took for the model to read it and produce the first piece of its answer.

The recordings were being packed into each request as text. The packing is called base64: it writes a file's contents out as a long string of letters and digits, so a recording can travel inside a message made of text. Packed that way, the turn took 192 to 200 ms, or about a fifth of a second.

## The change

Instead of packing the recording, I told the server where the file is saved on the phone, and it read the file itself. The same turn took 93 to 94 ms. That is about half, and about 100 ms saved on every typed message in a chat with three voice notes.

It needed no change to llama.cpp. Its server already knows how to read a file it is pointed to.

## The cleverer fix that was not worth it

I also tried a patch, a small change of my own to llama.cpp's code, that hands the recording over straight from the app's memory, with no file and no packing. It took 80 to 93 ms. That is at most about 10 ms better, which is inside the spread between my own three rounds of the test. I had decided before the test to keep the patch only if it clearly beat llama.cpp's own way, and it did not, so I dropped it.

```sketch
kind: bars
alt: A text turn after three voice notes took 192 ms with the recordings packed as text, 94 ms when sent as a saved file, and 93 ms with the research patch.
caption: Median of five repeats in the second of three rounds, on the phone's AI chip.
unit: ms
bars:
  - { label: Packed as text, value: 192, tone: soft }
  - { label: Saved file, value: 94, tone: warm }
  - { label: Research patch, value: 93, tone: soft }
```

## What did not change

The model's own reading of the new message took 40 ms in every case. About 45 ms of what is left is the server opening each recording again on every turn, to check the chat against the copy of it that it saved last time. Neither version changes that. How that saved copy works, and a bigger fix to it, is in [an earlier post](/blog/why-every-new-message-re-read-the-last-voice-note-and-the-fix-that-cut-it-from-1/).

The first request, when the model listens to all three recordings for the first time, took 3.6 to 4.6 s in all three versions.

I measured one phone, one model and three voice notes of between 22.9 and 26.7 seconds each. I did not measure chats with more or fewer voice notes, so the 100 ms holds for this chat only.

The measurements are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f157), and the change Llama Bro made is in [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d87).

## The details, for engineers

The story above is complete without this section.

The model was LFM3-Omni-2B (Q4_K_M, with a Q8_0 audio encoder) on the NPU, driven through the C API. The three clips were made with macOS `say`, as 16 kHz mono WAV files of 26.7, 23.4 and 22.9 s. Each round sent the same body six times with one generated token: the first fills the prompt cache and the other five are the numbers above, as a median.

| Variant | Round 1 | Round 2 | Round 3 |
|---|---|---|---|
| base64 data URLs | 200 ms | 192 ms | 198 ms |
| `file://` with `--media-path` | 94 ms | 94 ms | 93 ms |
| raw buffer (research patch) | 85 ms | 93 ms | 80 ms |

The research build ran llama-server with `--media-path /`. The carried version does not, because a media root of `/` would let any request body name any readable file. It sets `media_dir` in the model config instead, and measured 189 and 191 ms with base64 against 92 and 91 ms linked (server prompt 40 ms in all). The SDK links a path attachment into its own media folder under a random name and sends `file://<name>`. Bytes and file descriptors still go as base64, and a link that cannot be made falls back to base64.
