---
title: Asked for a filled-in form, one AI model wrote an essay first
description: An app can tell an AI model to answer in a fixed form, so the app can read the answer. With one small model and its thinking switched off, most answers began with thinking anyway, and half never reached the form. A fix from the llama.cpp project made all eight work.
pubDate: 2026-12-06
type: note
tags: [llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f223
  - docs/decisions.md#d262
  - research/ph/upstream-prs/results-2026-12-04.md#30722-gemma-4-with-a-json-schema-and-thinking-off-still-lets-the-model-think
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. An app that uses such a model often needs its answer in a fixed form, like a short form with a name and an age to fill in, so the app can read it without guessing. Llama Bro can make the model keep to the form you give it. It can also switch off the model's habit of thinking out loud before it answers.

With one model, those two settings together did not behave. I asked for the form and turned thinking off, and the model wrote its thinking anyway.

## What I saw

The model was Gemma 4 E2B, a small model. I sent it eight questions, each with a form of three fields to fill in and thinking switched off. This was one run, on a computer's processor, not on a phone, with the model set to give the same answer to the same question every time.

In 7 of the 8 answers, the model began with thinking before the form. Each answer was allowed 512 pieces, the small pieces of words a model writes in. In 4 of the 8, the thinking used up all 512 pieces. The form never arrived, so the app had nothing it could read.

## What fixed it

The cause was in llama.cpp, the free, open-source program that Llama Bro is built on. The rules that force an answer into a form still left a gap for a block of thinking at the start. Someone in the llama.cpp project had already written a fix for it, and it was waiting to be merged.

I tried that fix on the same eight questions. None of the eight answers had thinking in it. All 8 held a valid form, and each took between 72 and 234 pieces. Before the fix, the answers took between 230 and 512.

| | Answers with thinking | Cut off at 512 pieces | Valid form |
|---|---:|---:|---:|
| Without the fix | 7 of 8 | 4 of 8 | 4 of 8 |
| With the fix | 0 of 8 | 0 of 8 | 8 of 8 |

## What I did about it

I now carry that fix as a small change to llama.cpp's code, until the llama.cpp project merges it. It has a test that checks the rules no longer allow thinking, and that test fails without the fix. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d262) and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f223) are in the repository. Carrying a change like this costs one more thing to check each time I update llama.cpp.

I only carry a fix that is still waiting to be merged when the problem is serious and shows up with a model Llama Bro offers. This one does: Gemma 4 can be found through the demo app's search, in copies anyone can download without signing up, with millions of downloads.

## What this does not show

It is one model, one run of eight questions and one form, on a computer's processor. I have no numbers from a phone for this: I did not try the phone's main processor, its graphics chip or its AI chip, and I did not try other models.

A second llama.cpp fix was on my list, for a problem with how the server reuses a long conversation. The server Llama Bro uses never asks for the step that goes wrong, so that problem cannot reach it, and I do not carry that fix.

My earlier post, [I asked a phone's AI to fill in a form and it thought for nearly two minutes first](/blog/i-asked-a-phone-s-ai-to-fill-in-a-form-and-it-thought-for-nearly-two-minutes-fir/), found that turning thinking off was the cure, with two other models on a phone. With this model, the switch itself did not hold until the fix. If your app needs answers in a fixed form and turns thinking off, test that the model really stops thinking.
