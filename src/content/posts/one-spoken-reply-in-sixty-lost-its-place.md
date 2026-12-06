---
title: One spoken reply in sixty turned into noise
description: Llama Bro lets you talk to an AI model on your phone and hear it answer. About once in sixty answers the voice stopped making sense partway through, and sometimes made noise for minutes. What that sounds like, how I counted it, and the small safety check that now cuts it off.
pubDate: 2026-12-05
updatedDate: 2026-12-06
type: breakdown
tags: [voice, llama.cpp, methodology]
video: /videos/one-spoken-reply-in-sixty-lost-its-place.mp4
sources:
  - docs/research/findings.md#f166
  - docs/research/history.md#voice-mode-the-llamacpp-upgrade
  - docs/research/findings.md#f167
  - research/voice/tail-guard-sweep.md#result
  - docs/decisions.md#d96
  - docs/research/findings.md#f171
  - docs/research/findings.md#f173
  - docs/decisions.md#d189
  - sdk/README.md#a-spoken-conversation
derived:
  - { value: "0.4", from: "5 * 80 / 1000" }
  - { value: "273", from: "52 * 5 + 13" }
  - { value: "100", from: "600 / 6" }
  - { value: "590", from: "600 - 10" }
  - { value: "98", from: "0.98 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing it can do is talk. You ask a question out loud, and the phone answers out loud, with the words of the answer shown on screen as a caption.

Most of the time that works. About once in every sixty answers, something odd happened. The voice would be partway through its answer and then stop making sense. Instead of the rest of the sentence there was near-silence with bursts of noise, or a babble that sounded like speech and was not words. Often it did not stop. It went on like that for minutes.

This post is about that fault: what it sounds like, how I measured how often it happens, and the small safety check I built to cut it off. I call that check the guard.

## The short version

- The AI model that does the talking decides for itself when an answer is finished. Nothing else tells it to stop.
- In 10 of 600 test answers, the voice broke off partway and never recovered. In 6 of those it also never stopped, and made noise for minutes.
- I did not find a way to stop the model doing this. It is how this model behaves, not a mistake in my code.
- So I added the guard: a check that listens to each answer and ends it when it hears the signs of one that has broken off. It ended all 10 bad answers and none of the 590 good ones.

## What a broken answer sounds like

The first time I tested the voice feature, I played the model a spoken question, read out by a computer voice, and let it answer. The model I use for this is a small one that can listen and speak. Its name is LFM3-Omni-2B, and a company called Liquid AI makes it.

The caption finished after 9 s. The sound should have finished soon after. It did not. About 20 s in, the speech turned into what I wrote down at the time as "ghastly sounds". It kept going for about 300 s, until the model ran out of room.

Running out of room needs a line of explanation. A model can only take in and produce so much in one conversation. When that limit is reached, the answer is cut off wherever it happens to be. In this test it was reached after those 300 s ([my note on this test](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f166)).

So in the rest of this post, a broken answer means exactly this: partway through, the voice stops saying the words of its answer, and what comes out instead is near-silence with bursts of noise, or garbled speech. Some broken answers end by themselves after a while. Others never do. They play until the room runs out, which took 2 to 6 minutes. I call those runaways.

## Why an answer can go on forever

It helps to know how a spoken answer ends when all is well.

The model produces its answer a little at a time, some text and then some sound. It writes the caption slightly ahead of the voice, so the caption finishes first and the voice finishes saying it afterwards.

Then the model has to say that it is done. It does that by producing a special end signal, in the same way it produces everything else. When that signal appears, the answer stops.

Nothing else stops it. There is no clock and nobody watching. If the model never produces the signal, the sound continues until the room runs out, unless whoever built the app set a maximum length for an answer.

That is what happens in a runaway. I looked inside one good answer and one runaway, a fraction of a second at a time. At every step the model gives a chance to each thing that could come next, and the end signal is one of them. In the good answer the chance of ending rose to 98 in 100, and the answer ended. In the runaway it stayed under 3 in 100 for over a thousand steps in a row, which is more than a minute of sound. The model never came close to deciding it was finished.

## Was it something I did wrong?

That was my first guess. In that first test I had not told the model which voice to use, which language to speak, or that it should answer the question. With all three set, every run stopped by itself. So the noise looked like a setup mistake.

It was only partly that. With everything set properly, it still happened now and then. So I ruled out three more things.

- **The instruction.** A model is given a short instruction before a conversation starts. I asked the same 7 s question with no instruction at all, and with the instruction the model's makers say it learned with, which tells it to answer in text and sound together. Answers broke both ways. That instruction is still worth sending, because answers are shorter with it: typically 25 s against 38 s.
- **My own code.** Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. I have made some changes to it. So I ran the original llama.cpp, with none of my changes. Same fault.
- **llama.cpp itself.** Liquid AI publish their own code for running the model. I read it, partly through a summary. It works the same way as llama.cpp: the model has to give the end signal itself, and nothing else ends the answer. The two agree, so I treat this as how the model behaves, not as a bug in llama.cpp.

## Counting it: 600 answers

One bad answer does not say how often this happens. To find out, I asked the same question again and again.

There is a catch. Ask an AI model the same question twice and you get two different answers, because it makes some of its choices at random. Engineers control that with a number called a seed. The same seed gives the same answer, every time. So a seed works like a ticket number for one particular answer: I can come back to it later and play it again exactly.

I collected 400 answers that way first. Later I collected 200 more, as a check. This ran on a Mac, not a phone.

In all, 10 of the 600 answers broke. That is about 1.6%, or one answer in sixty ([the full record](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f167)).

Not all ten played on for minutes. The [table of results](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/research/voice/tail-guard-sweep.md#result) counts an answer as a runaway if it has over 80 s of sound, and 6 of the ten were that: one answer in a hundred. The other 4 broke and then stopped by themselves.

```sketch
kind: stack
alt: Of 600 test answers, 590 were good, 4 broke off and then stopped by themselves, and 6 broke off and never stopped.
caption: 600 spoken answers to the same question, on a Mac. Drawn to scale, so the bad ones are the thin slice at the end.
unit: answers
parts:
  - { label: Good, value: 590, tone: soft }
  - { label: Broke then stopped, value: 4, tone: cool }
  - { label: Never stopped, value: 6, tone: warm }
```

## Telling a broken answer from a good one

To cut a broken answer off, something has to notice that it is broken.

The first place I looked was inside the model. Perhaps something inside it would show that it was in trouble when it was producing noise. Nothing did. Inside, the runaway looked the same as the good answer.

The sound itself gave it away. Two things were true of every good answer, and every broken one failed at least one of them.

- **A good answer never went quiet for long.** Once its caption had finished, no good answer was quiet for as long as 3 s. Broken answers fell silent within seconds of breaking.
- **A good answer's sound was never much longer than its words.** A model works in small pieces of text, each roughly a word or part of a word. Good answers used at most 0.37 s of sound for each piece of their caption, and typically 0.28 s. The broken answers that did not fall silent ran long.

## The guard

The guard is a small piece of code that listens to every spoken answer and ends it if it hears either of those two signs. It does not change what the model says, and it does not touch the caption. It only decides that the sound has gone on past the end of the answer, and stops it there.

It starts listening once the caption has finished, because that is where this fault shows up. From then on it has two rules.

- **The quiet rule.** If there are 3 s of near-silence, end the answer.
- **The length rule.** If the sound has run longer than the caption's words can explain, end the answer. The limit is 0.4 s of sound for each piece of the caption, plus about a second. That is just above the 0.37 s that was the most any good answer used.

Either rule is enough.

```sketch
kind: flow
alt: Once the caption has finished, the guard ends the answer if it hears 3 seconds of near-silence, or if the sound has run longer than the caption's words can explain.
steps:
  - { label: The caption finishes, note: The guard starts listening here }
  - { label: "3 s of quiet, or far too long", note: Either sign is enough, tone: warm }
  - { label: The guard ends the answer }
```

Did it work? There is a trap here. Rules that are tuned on a set of answers will always look good on that same set. So I set the limits using the first 400 answers and tested them on the other 200, which the rules had never seen.

Across all 600, the guard ended all 10 broken answers and no good one. One runaway, seed 111, would have played 145 s of sound. The guard ends it at 34.4 s.

```sketch
kind: bars
alt: One runaway would have played 145 seconds of sound. With the guard it ends at 34.4 seconds.
caption: One runaway answer, seed 111, on the Mac.
unit: s
bars:
  - { label: Without the guard, value: 145 }
  - { label: With the guard, value: 34.4, tone: warm }
```

## Trying it on a real phone

The limits came from a Mac, and Llama Bro runs on phones. So I repeated a small version of the test on a OnePlus 13: twenty answers, seeds 1 to 20 ([the record](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f171)).

All twenty ended. The guard stepped in once, on seed 4, by the length rule. Its caption was complete. I listened to it: the voice said the whole caption, then went wrong, and the guard cut it off.

The other nineteen ended by themselves. I listened to the longest, 20.9 s, and it was clear and steady to its end. One bad answer in 20 is more often than the Mac's 1.6%, but with only twenty tries that can be chance.

## Other voices and languages

Everything so far was in English, with one female voice and one version of the model file. That is a narrow test. So I ran the guard over 500 more answers on the Mac, 100 each for five other setups ([the record](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f173)).

I did not listen to these. Instead a program called whisper.cpp, which turns speech into text, wrote down each answer the guard had stopped: once in full, and once only up to the stop. Comparing the two shows what the guard cut off.

With a male English voice, and with a larger copy of the same model, no answer ran away and the guard cut off nothing good. In Spanish the fault was far more common, 11 answers in 100, and the guard stopped every one. In German the guard stopped four answers after long pauses, and two of those lost their last word. In Japanese the model's speech could not be understood at all, with or without the guard. The full results are in the details at the end.

So the guard cut no good answer short, beyond the two German ones that lost a last word. I also tried a more lenient length rule. It spared 3 of the Spanish answers the guard had stopped, but it missed two of the broken answers in the English 600. I kept the stricter one.

## What the guard does not fix

The guard limits the damage. It does not remove the cause. The model still breaks off about as often, and a listener still hears a little quiet or noise before the guard ends the answer.

An answer whose caption keeps repeating gets past the length rule, as the Spanish one did. The backstop for that is a maximum length for any answer.

The limits are this one model's. Another model needs its own measurements. As measured, the voice feature is fit for English and Spanish only: the model's German, French, Japanese and Chinese speech can barely be understood, whatever the guard does. And the phone test is twenty answers on one phone, in English only.

## The details, for engineers

Everything above is the whole story. This section is the exact figures, for anyone who wants to check the work or build on it.

- **Tokens and context.** The small pieces a model works in are called tokens, and the room it has for one conversation is its context. In the first test the context was 4,096 tokens.
- **The 600 answers.** Seeds 13 to 212, each with and without the trained instruction, which is "Respond with interleaved text and audio." That is the first 400. Seeds 213 to 312, both ways, are the other 200. The fault did not depend on how busy the computer was.
- **The conversation.** Llama Bro's voice feature uses llama.cpp's own `/v1/realtime` conversation, with text and audio both on. The model writes its text ahead of its speech. After the text ends it produces audio alone, in frames of 80 ms, until one frame samples the end-of-audio code.
- **The two answers I traced.** Seed 13 was the good one and seed 111 the runaway. Each step is one 80 ms frame. The end code's probability reached 0.98 in the good answer and stayed under 0.03 in the runaway. Besides that, I checked how sure the model was of each audio code it picked. Its top choice had a probability of 0.22 to 0.29 in both.
- **The program.** Upstream's `llama-server`, meaning the server from the original llama.cpp project with none of my changes, at build b12479, on a Mac's CPU. The model file was LFM3-Omni-2B at Q4_K_M, which names how the file is compressed ([a post about that](/blog/how-big-is-a-q4-k-m-file/)).
- **The quiet rule, exactly.** 3 s of frames whose loudness (RMS) is under 0.004.
- **The length rule, exactly.** More than 5 frames for each text token, plus 13. Five frames is 0.4 s a token.
- **The lenient rule I rejected.** 6 frames for each token.
- **The phone.** The NPU of a OnePlus 13, the chip in the phone built for running AI models, with a freshly started server for each answer. Seed 4 used 274 frames for 52 text tokens, where the limit is 273. The other nineteen spoke 0.30 to 0.43 s of audio per caption word. A word is often more than one token, so that is not the same measure as the 0.37 s above.
- **More on the languages.** In Spanish, ten runaways were stopped at 16 to 58 s, and the last one's caption repeated for 181 words while its garbled speech stayed loud. The four German stops were on the quiet rule.
- **The five other setups, in full.** The larger copy of the model is the one called Q8_0 below.
  - **English, male voice:** no runaway, and the guard stopped nothing.
  - **English, Q8_0** (a larger, less compressed copy of the same model): no runaway. The guard stopped two answers, and both were already going wrong: one was repeating itself, the other was at a garbled last sentence.
  - **Spanish:** 11 of 100 ran away, against 6 of the 600 in English. The guard stopped all 11, ten of them within a minute. The last took 115 s, because its caption itself kept repeating, so the sound never looked too long for its words. The guard also stopped 9 more Spanish answers, all of which had already gone wrong. The most it cut from any of those was 4 words.
  - **German:** answers were one sentence, about 10 s, and never ran away. The guard stopped four after a long pause. Two of those lost a last word, "bitte", which the model said after pausing for 3 s.
  - **Japanese:** the model did not answer the question. It misheard it and repeated it back. 49 of 100 ran away, and the guard ended 98 of 100. The speech could not be understood, stopped or not.
- **Where the guard lives.** It could have lived in Llama Bro's SDK, the library a developer puts in their own app. I put it inside llama.cpp instead, in the code that produces this model's speech, as one of Llama Bro's changes to llama.cpp (patch 0008). That way everything that asks for speech gets it, not only the voice conversation ([the decision](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d96)).
- **How it ends an answer.** It turns the next frame into the end-of-audio frame and ends the response, whose text is already complete. Forcing the end code alone was not enough: left to continue, the model started a new stretch of text and audio and looped silently until the context was full.
- **What it costs.** One more place where Llama Bro's llama.cpp differs from the original, to be carried forward as the original changes. Good answers are untouched: with the patch, seeds 13 and 50 give the same audio as without it, byte for byte.

If you use the voice feature in your own app, the SDK sets nothing in the conversation for you. Send a voice, a language, an instruction to answer, and a cap on the answer's length. This is the snippet from the SDK's guide:

```kotlin
val voice = model.voiceSession {
    voice = "female"
    language = "en"
    instructions = "You are a helpful voice assistant. Answer the user's spoken question in your own words."
    maxOutputTokens = 1024
}
```

That snippet does not send the instruction the model was trained with. Llama Bro's demo app, the ready-made app that comes with the SDK, does: it puts "Respond with interleaved text and audio." on its own line ahead of its answering instruction ([the decision](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d189)).

The guard's code and the scripts that ran these tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
