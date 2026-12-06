---
title: A long text read aloud in one go came out garbled; sentence by sentence it was clear
description: On a phone, I asked an AI model to read a 151-word text aloud in one go. What came out was garbled or cut short. Sent one sentence at a time, the same text came out clear, though the voice changed slightly between sentences.
pubDate: 2026-12-06
type: note
tags: [voice, NPU, llama.cpp]
sources:
  - docs/research/findings.md#f154
  - research/ph/speech-output/results-2026-11-16.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. One thing a model can do there is read text aloud. An earlier speech model I tried was clear but [slower than talking](/blog/making-a-phone-read-text-aloud-with-a-local-model-clear-but-slower-than-talking/). This note is about a newer one that kept up, and the first thing I would tell anyone adding spoken replies to an app: do not hand the model a long text in one go. Hand it one sentence at a time.

## What happened

I gave the model a text of 151 words and asked for it to be spoken in a single request. What came back was garbled or cut short, and it was not the same from one run to the next. I listened to every clip.

With the setup that worked best, described below, the one-go clips lasted 26 to 27 seconds. That is far too short for the words: spoken properly, the same text takes about 53 seconds. On the phone's main processor alone it went wrong the other way too. In one run the voice never stopped, and went on until it reached the length limit on the request, at 96 seconds. Another run there stopped at 34 seconds.

Then I sent the same text as eight requests, one sentence each, of 15 to 24 words. The result was clear. It came to about 53 seconds of speech, made at about 1.7 times real time, which means the phone produced the speech faster than it plays. Sending one sentence at a time also gets the first sound out sooner.

## The voice changes a little between sentences

Speaking sentence by sentence is not free. The voice drifts slightly from one sentence to the next. It is the same speaker, but not quite the same tone each time.

I tried to fix that with a seed, a number that makes the model's random choices come out the same way again. I tried one fixed seed for every sentence, and a fresh random one for each. I listened to all of them, and all of them drifted. I did not look further. My notes give a likely reason, which I have not tested: the seed fixes the randomness, but each sentence is a different text, so the model's choices part ways from the start anyway.

## What this was tested on

One phone, one speech model (LFM3-Omni-2B), and one 151-word text. The setup that worked best had the part of the model that works out the words on the phone's AI chip, the chip built for AI, and the part that turns them into sound on its main processor. With everything on the main processor, speech came out at 0.88 to 0.99 times real time, which is slower than a person talks. With everything on the AI chip, at the time of these runs, no sound came out at all; [another post](/blog/the-speech-part-produced-silence-on-the-ai-chip-one-weight-was-read-two-ways/) tells how that was fixed.

I ran the model through the server program that comes with llama.cpp, the free, open-source program Llama Bro is built on, not through Llama Bro's own code. At the time, Llama Bro's code could not hand raw sound back to an app. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f154) has the rest.
