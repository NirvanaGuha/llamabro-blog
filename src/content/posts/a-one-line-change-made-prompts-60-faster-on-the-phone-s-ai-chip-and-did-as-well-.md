---
title: A one-line change let the phone's AI chip read a long instruction 61% faster, as well as a bigger fix did
description: Reading a long instruction was slow on the phone's AI chip whenever one speed-up feature was on. A one-line change fixed it as well as a much bigger fix did, I measured both on the same phone, and llama.cpp's own fix has since replaced them both.
pubDate: 2026-12-06
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f149
  - docs/research/findings.md#f163
  - docs/research/findings.md#f218
  - docs/decisions.md#d80
  - docs/decisions.md#d256
  - research/ph/delta-net/upstream-notes.md#speed-result-2026-11-15
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio does on a computer. When you send a model a long instruction, it first reads all of it, and only then starts to write. That reading takes a few seconds, and on the phone's AI chip I found it was much slower than it should be whenever one speed-up feature was switched on. A change of one line fixed it.

## The slow part

The feature is guessing ahead: the model guesses the next few pieces of its answer at once and checks them together, which saves work when the guesses are right. A piece is roughly a word or part of one, and the project's notes call it a token. The feature speeds up the writing. With it on, though, the reading got slower. The AI chip's code has two ways to do one step of that reading: a fast way, which suits the chip, and a slow one. A check at the start of the fast way let the work in only when guessing ahead was off, so with it on, everything went the slow way.

llama.cpp is the free, open-source program that runs the model, and Llama Bro is built on it. I make small changes to its code, which I call patches. The model reads a long instruction in batches of pieces, and I already had a bigger patch that cut each batch in two, so that the fast way got the first part. The one-line change simply loosens the check, so that the fast way accepts the whole batch.

## What I measured

All of it was on a OnePlus 13, using llama.cpp's own server program in three versions: with no patch, with the bigger patch and with the one line. The model was Qwen3.5 4B, compressed so that it fits on a phone. The instruction was 2,071 pieces long, and I ran three rounds, changing the order of the three versions each round. I measured reading speed in pieces a second, with guessing ahead on:

```sketch
kind: bars
alt: "Reading speed on the phone's AI chip with guessing ahead on: 406 pieces a second with no patch, 651 with the bigger patch and 654 with the one-line change."
caption: Qwen3.5 4B on a OnePlus 13's AI chip, a 2,071-piece instruction, the mean of three rounds.
unit: pieces a second
bars:
  - { label: No patch, value: 406, tone: soft }
  - { label: The bigger patch, value: 651, tone: warm }
  - { label: The one-line change, value: 654, tone: warm }
```

That is 60% faster with the bigger patch and 61% faster with one line. The two differ by far less than the rounds differ from one another. With guessing ahead off, the one-line change did nothing: 907 pieces a second with no patch and 899 with it, from a single run each, which is too little to tell apart from chance.

## Does it change what the model says?

A speed-up that changes the answers is not a speed-up. I sent 19 requests, the longest about eight thousand pieces, and compared the replies. Switching guessing ahead on in the unpatched version already changes a few of them, so that is the yardstick: 16 of the 19 replies came out identical. With the one-line change and guessing ahead on, 17 of the 19 were identical to the unpatched version with it off. Where replies differ, the model was choosing between two words it rated almost equally, and it chose the other one.

## Later, on a newer version

Later I moved Llama Bro to a newer version of llama.cpp, and measured again. The one line still fitted without any change, and reading went from 388 to 648 pieces a second, 67% faster. The phone reported itself one step warmer in these runs than in the first ones (its heat level read 1 rather than 0), so I would not compare the two percentages closely.

## What I did with it

I replaced the bigger patch with the one line. It stays inside the chip's own code and does not change how the rest of llama.cpp splits its work, so it was the change I meant to offer llama.cpp's maintainers. A different fix had already been proposed to llama.cpp, though. It changes how guessing ahead keeps track of its guesses: instead of keeping a saved copy for each one, it goes over the guesses it kept again, so the check never turns the work away. When I tried that fix on the phone in November, before it was part of llama.cpp, reading with guessing ahead on ran at 847 pieces a second, against 672 with my one line and 396 with neither. On 4 December it arrived in the version of llama.cpp I moved Llama Bro to, my one line could no longer make any difference, and I dropped it.

One phone, one model, one instruction. The full records are [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f149), [the newer version](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f163), [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d80) and [dropping it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d256).

## The details, for engineers

In build b12352 the Hexagon backend runs the gated delta-net layer on its fast chunked kernel only when K == 1. Guessing ahead here is multi-token prediction with K = 4, so prompts fell to the slow recurrent kernel. ggml's contract says that when `n_tokens > K` only slot 0, the final state, is guaranteed, and CUDA's chunked kernel already relies on that. The change lets the gate also accept `n_tokens > K`:

```text
(K == 1)  ->  (K == 1 || n_tokens > K)
```

Not covered: whether the rollback snapshots stay valid when a draft's tail shares a batch longer than K, and a `test-backend-ops` case with `n_tokens > K`.

At b12979 upstream's GDN replay (#31669) is merged: with MTP the delta-net replays the kept tokens instead of keeping K states, so every gated delta-net call passes K = 1. The patch still applied but could no longer take effect, and it was dropped from the SDK.
