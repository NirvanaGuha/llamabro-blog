---
title: Re-sorting search results with a second AI model made search slower and no better
description: A second AI model that re-sorts search results sounds like a free improvement. On 47 questions about my own documents it found no more answers than search alone, and made each search take longer.
pubDate: 2026-12-06
type: opinion
tags: [search, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f191
  - docs/decisions.md#d170
  - research/rag/eval/README.md#the-questions
  - research/rag/eval/README.md#the-measure
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing it does is answer from your own documents: you add a handbook or a set of notes, and the phone finds the passages that hold the answer to your question and hands them to the model. My claim is that on a phone, the optional extra step that re-sorts those passages should stay switched off until you have measured, on your own questions, that it helps. On mine, it did not help, and it made every search slower.

## The two searches, and the extra step

Finding a passage can be done in two ways, and I use both. Keyword search finds passages that contain the words you typed. It is good at exact names and numbers, and misses a question asked in other words. Search by meaning turns each passage into a list of numbers that stands for what it is about, and finds the ones closest to your question. It copes with other words and is weaker on exact names. Each gives its own ranked list, and I merge the two lists by rank: a passage that sits high in both goes to the top. I call the result hybrid search.

The extra step is a reranker. It is a second, small AI model. It takes the best 20 passages from the merged list, reads the question together with each passage, and puts the 20 in a new order. It sounds like it can only help, because it reads more carefully than either search does.

## What I measured

I wrote 47 questions by hand about this project's own documents, 15 files in all. For each I noted the file and the exact sentence the answer sits in. A question counts as found when one of the first five passages returned overlaps that sentence. Then I ran the same questions through four set-ups on a Mac's processor and counted.

Hybrid search found 44 of the 47 in the first five passages, in about 7 milliseconds a question. Adding the reranker found one to four fewer, depending on how long I had cut the passages, and added between 0.3 and 1.0 seconds to every question. So I was paying a wait you can feel and getting, if anything, worse answers.

```sketch
kind: bars
alt: Out of 47 questions, hybrid search found 44 answers in the first five passages and hybrid search with the reranker found 43.
caption: Passages of about a paragraph, the size I ship, measured on a Mac. The reranker costs 584 milliseconds a question here against about 7 for the search alone.
unit: found of 47
bars:
  - { label: Hybrid search, value: 44, tone: warm }
  - { label: With the reranker, value: 43, tone: soft }
```

The gap at that passage length is one question out of 47, which is too small to mean anything: with 47 questions, one either way can be chance. I am not claiming the reranker is bad. I am claiming the measurement gave me no reason to turn it on, and a clear cost for doing so. At the other two passage lengths I tried the reranker was behind by four and by two, and it was never ahead.

## The fair objection

There are three good reasons to distrust this, and I would not argue with any of them.

- **It was one tiny reranker.** I tried one small model. A larger one may well do better, and I have not measured one.
- **The questions were mine.** I wrote them just after reading the passages, so they borrow the passages' own words. In a sample of ten, seven shared three or more important words with the sentence holding the answer. That favours keyword search, and it leaves little for a reranker to fix. A stranger's questions would use different words, and might give a reranker more to do.
- **It was one set of English documents.** Nothing here says what happens in another language, or on a handbook with a different shape.

I take those as a reason to measure again, not a reason to switch it on in the meantime.

One more caveat is about the wait. I ran this evaluation on a Mac's processor, not on a phone, so the 0.3 to 1.0 seconds is a Mac figure, and this test did not measure the wait on a phone. The part that does not depend on speed is the count of answers found, and that did not improve.

## What I do with it

Llama Bro's search library takes a reranker only if the app hands it one, and the library has no default. The demo app does not turn it on. The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f191) of the test and the [decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d170) that followed from it are both public, along with the questions, so anyone can run the same evaluation on their own documents.

That is the point of the claim. Ship hybrid search first. Write a set of questions a stranger might really ask of your documents, run them with and without the reranker, and switch it on only if it finds more. A technique has to earn its place on a phone, where every extra second is a second someone is looking at a screen.
