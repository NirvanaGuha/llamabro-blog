---
title: Letting a phone's AI guess ahead made a code edit about nine times faster
description: When an AI model's answer mostly repeats what you gave it, as in a code edit, it can guess ahead by copying from your text. With that and a second kind of guessing built into the model, set in one line, a code edit on a phone went from 17.4 to 156 pieces of words a second. It does not help ordinary writing, and in some cases it makes answers slower.
pubDate: 2026-12-06
type: note
tags: [speculative decoding, NPU, Llama Bro]
sources:
  - sdk/README.md#faster-chips
  - docs/research/findings.md#f72
  - docs/decisions.md#d35
  - BENCHMARKS.md#drafting
  - research/bench/README.md
  - research/bench/results.json
  - research/pf/ngram/results.md
derived:
  - { value: "9", from: "156 / 17.4" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. This note is about a way to make the phone write one kind of answer much faster: an answer that mostly repeats what you gave it, such as a code file handed back with one function renamed.

A model writes in small pieces called tokens, each roughly a word or part of one. On my OnePlus 13, with a model called Qwen3.5 4B running on the phone's AI chip, such an edit came out at 156 tokens a second with two kinds of guessing switched on, against 17.4 with neither. That is about nine times faster.

## How the guessing works

A model normally writes one token at a time, and each one takes a full round of the model's work. That is the slow part.

The trick is to guess several tokens ahead and then check all the guesses in one round. Right guesses are kept, so the answer arrives sooner. Because every guess is checked, the answer should be the one the model would have written anyway; there is one small exception, below.

The usual way to get guesses is a second, smaller model. The first kind of guessing here needs none. It looks at the last few tokens, finds the same few earlier in your text or in earlier answers, and guesses that what came next there comes next again. In a code edit, nearly everything the model writes is copied from what you gave it, so these guesses are nearly always right.

The second kind is called MTP, short for multi-token prediction: a small extra part built into some models, Qwen3.5 among them, that guesses the next few tokens itself. It is used whenever the lookup finds nothing to copy.

## The setting

In the Kotlin SDK, both are chosen in one load setting, meaning it is fixed when the model is loaded and cannot change per request. This is the line from the SDK's README:

```kotlin
llama.loadModel(ModelSource.file(path)) { speculative = Speculative.Ngram(then = Speculative.Mtp(draftMax = 4)) }
```

`Speculative.Ngram()` is the lookup guessing; `then = Speculative.Mtp(draftMax = 4)` adds MTP behind it. The 156 figure is with both on. `Speculative.Ngram()` on its own is the lookup alone, and it is the one to use off the AI chip, where MTP gains nothing.

The test was to rename a function in a Kotlin file and return the whole file, with the reply capped at 256 tokens. That reply is almost all copied from the request, which is where the lookup helps most. It is one phone, one model and a single run of each.

## Same answer, only quicker

The lookup on its own gave a word-for-word identical answer to having it off, in every test I ran, on the AI chip and on the phone's main processor. With MTP added, a plain prose answer, or an answer in JSON (the structured text apps pass data in), can come out slightly different from the one without it, though it reads just as well. In my earlier test with both on, the code edit stayed identical.

## When to leave it off

- **Ordinary prose.** Nothing in it repeats, so the lookup never guesses and the speed is the same as without it. MTP, though, makes prose slightly slower on the AI chip, so for an app that mostly writes prose, leave both off.
- **The main processor, for partly repeating answers.** There, an answer that repeats only some of its input, such as quoting a few sentences or filling in JSON, came out 10 to 15% slower with the lookup. Checking a long, half-right guess costs the main processor more than it saves. On the AI chip, the same guesses paid off.
- **The graphics chip.** Any guessing makes the program that runs the model on the graphics chip crash. With either kind set, the SDK's automatic choice of chip skips the graphics chip.

So I would turn it on only when your app mostly produces edits, rewrites or quotes of its input. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f72) has the other cases, and the SDK's [faster chips section](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips) has the setup.
