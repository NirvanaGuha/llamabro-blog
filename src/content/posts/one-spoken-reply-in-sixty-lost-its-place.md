---
title: One spoken reply in sixty lost its place
description: Llama Bro can hold a spoken conversation with a model on the phone. In 10 of 600 replies the model finished its sentence and then kept making noise, for minutes. How I counted it, what gave it away, and the small check, the guard, that now ends such a reply.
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
asides: []
---

[Llama Bro](/projects/llama-bro/) runs open AI models on an Android phone, with nothing sent to a server. One of the things it can do is hold a spoken conversation: you talk, and a model on the phone talks back. The model that does this is LFM3-Omni-2B, a small one that can both hear and speak.

About one spoken reply in sixty went wrong in the same way. The model said what it had to say and then did not stop. It carried on making sound, sometimes for minutes. This post is how I found that, how I counted it, and what I built to end those replies. I call what I built the guard, and there is a section below on exactly what it is.

## The first time I heard it

The voice mode's first test was one long spoken reply. I asked LFM3-Omni-2B a spoken question and let it answer with captions, which means the model writes the words of its reply as text while it speaks them. Its text ended after 9 s and its audio never did. About 20 s in, the speech turned into what my notes call "ghastly sounds". The audio kept coming until the model ran out of working memory, at about 300 s.

That working memory is called the context. It is counted in tokens, the small pieces a model reads and writes: a token is roughly a word, or part of one, or a sliver of sound. This context held 4,096 tokens, and a reply ends when it is full, whatever state it is in ([F166](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f166)).

In that test I had not told the model which voice to use, which language to speak, or that it should answer the question. With all three set, every run stopped by itself. So the noise looked like a setup mistake. It was only partly that.

## How a spoken reply is supposed to end

Llama Bro is built on llama.cpp, the open-source engine that runs the model. Its voice mode uses the part of llama.cpp that handles a live spoken conversation, which llama.cpp calls `/v1/realtime`.

A spoken reply comes out of the model as a stream of small pieces. Some are text tokens, the caption. The rest are audio frames, each 80 ms of sound. A frame is a few numbers, called codes, that stand for that sliver of sound. In the captioned mode the model writes its text ahead of its speech, so the caption finishes first. After that it speaks the rest with audio alone.

The reply ends when the model itself decides to end it. One of the codes a frame can contain is a special end-of-audio code, and the reply stops at the first frame that has it. Nothing else ends the reply, unless the app set a maximum length or the context fills up.

## The symptom

Sometimes the model loses its place near the end. The voice stops at the last words it had reached, and the audio turns to near-silence with bursts of noise, or to garbled speech. Some of these replies end by themselves. The others are runaways: the end code never comes, and the audio runs until the context is full, 2 to 6 minutes. Without something to stop it, that is minutes of noise from the phone's speaker.

To look closer I needed to replay a failure exactly. A model picks each next piece partly at random, and a number called the seed fixes those random choices: the same seed gives the same reply every time. So I could name a reply by its seed and run it again.

I traced two seeds frame by frame, one clean reply and one runaway, both taken from the count described below. At every frame the model gives a probability to each code it could produce next, the end code among them. In seed 13, a clean reply, the end code's probability reached 0.98, and the reply ended. In seed 111, a runaway, it stayed under 0.03 for over a thousand frames. The model never came close to deciding it was finished.

## What it was not

It was not the prompt, the instruction the model is given before the conversation starts. I asked the same 7 s question with no prompt at all, and with the one the model's own documentation says it was trained on, "Respond with interleaved text and audio." It failed both ways. The trained prompt is still worth sending, because replies are tighter with it: a median of 25 s against 38 s.

It was not the computer being busy, and it was not my changes. Llama Bro carries some small changes to llama.cpp's code, called patches. The original llama.cpp project, which I will call upstream, does the same thing with none of them applied. I checked on its build b12479.

It was not upstream's code either. Liquid AI make the model and publish their own reference code for running it, on Hugging Face, the site where open models are published. I read it, partly through a summary. It does what llama.cpp does: audio alone after the text ends, the end code ends it, and no cap but the caller's maximum token count. So I treat this as the model's behaviour, not as a llama.cpp bug.

## 600 seeded replies

One failure does not say how often this happens. To count it I ran the same question again and again, changing only the seed.

This ran on a Mac's CPU, with upstream's own server program, `llama-server`, and LFM3-Omni-2B at Q4_K_M. That last part names how the model file is compressed, and [another post](/blog/how-big-is-a-q4-k-m-file/) is about it. I ran one question per seed: seeds 13 to 212, each with and without the trained prompt. That is 400 replies. Another 200, seeds 213 to 312 both ways, came later as a check. In all, 10 of 600 lost their place. That is about 1.6%, or one reply in sixty ([F167](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f167)).

Not all ten played on for minutes. The [table of results from that run](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/research/voice/tail-guard-sweep.md#result) counts a runaway as a reply with over 80 s of audio, and 6 of the ten were that: one reply in a hundred. The other 4 lost their place and then ended by themselves.

```sketch
kind: stack
alt: Of 600 captioned replies, 590 were clean, 4 lost their place and then ended by themselves, and 6 ran away.
caption: LFM3-Omni-2B at Q4_K_M on a Mac's CPU, each seed run with and without the trained prompt. Drawn to scale.
unit: replies
parts:
  - { label: Clean, value: 590, tone: soft }
  - { label: Lost their place then ended, value: 4, tone: cool }
  - { label: Ran away, value: 6, tone: warm }
```

## What gives a lost reply away

To stop a lost reply, something has to notice it. The model itself gave no warning: it was no less sure of each sound it picked when it was lost. In the same trace of two seeds, the probability of its top choice of audio code was 0.22 to 0.29 in the clean reply and in the runaway alike.

The audio gave it away. Every clean reply had both of these, and every failure lacked at least one:

- **Quiet.** After its text ended, no clean reply fell quiet for 3 s. Failures fell silent within seconds of losing their place.
- **Length.** Clean replies used at most 0.37 s of audio for each token of caption, with a median of 0.28. The failures that did not fall silent ran long.

## The guard

The guard is a small check that listens to a spoken reply and ends it if the model has lost its place. It does not change what the model says and it does not touch the caption. It only decides that the sound has gone on past the reply, and stops it there.

It starts watching when the caption ends, because the failure counted here begins after that. From then on it applies the two signs above as two rules:

- **The quiet rule.** End the speech after 3 s of near-silence. Near-silence means audio frames whose average loudness (RMS) is under 0.004.
- **The length rule.** End the speech when the reply has used more than 5 audio frames for each token of caption, plus 13. Five frames is 0.4 s a token, just above the 0.37 s that was the most any clean reply used.

Either rule is enough.

```sketch
kind: flow
alt: Once the reply's text has ended, the guard ends the speech if it hears 3 seconds of near-silence, or if the reply has used more than 5 frames per text token plus 13.
steps:
  - { label: The text ends, note: Both rules apply only after this }
  - { label: "Quiet for 3 s, or too long", note: "Too long is over 5 frames per text token, plus 13", tone: warm }
  - { label: The guard ends the speech }
```

A rule tuned on a set of replies will always look good on that same set. So I chose the thresholds on the first 400 replies and tested them on the 200 fresh ones, which the rules had never seen. Across all 600 the guard stops all 10 failures and no clean reply. Seed 111 would have played 145 s of audio. The guard ends it at 34.4 s.

```sketch
kind: bars
alt: Seed 111 would have played 145 seconds of audio. With the guard it ends at 34.4 seconds.
caption: One runaway reply, seed 111, on the Mac.
unit: s
bars:
  - { label: Without the guard, value: 145 }
  - { label: With the guard, value: 34.4, tone: warm }
```

## Where the guard lives

The guard could have lived in Llama Bro's own code: in the SDK, the library a developer puts in their own app, in the part that runs a voice conversation. I put it one layer down instead, inside llama.cpp, in the code that produces this model's speech. It is one of Llama Bro's patches to llama.cpp, number 0008. That way everything that asks the engine for speech gets the guard, not only the voice conversation ([D96](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d96)). When a rule fires, the guard turns the next frame into the end-of-audio frame, the same signal the model would have given, and ends the reply. The caption is already complete by then. Ending the reply matters: when I only forced the end code and let the model continue, it started a new stretch of text and audio and looped silently until the context was full.

The cost is one more place where Llama Bro's llama.cpp differs from upstream, and I have to carry each of those forward as upstream changes. Clean replies do not pay for it. With the patch, seeds 13 and 50 give the same audio as without it, byte for byte.

## On the phone

The thresholds came from a Mac, and Llama Bro runs on phones. So I repeated a small version of the test on a OnePlus 13, on its NPU, the chip in the phone that is built for running neural networks. I ran twenty captioned replies, seeds 1 to 20, each from a freshly started server ([F171](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f171)). All twenty ended. The guard ended one of them, seed 4, on the length rule: 274 frames for 52 text tokens, where the limit is 273. Its caption was whole. I heard it speak the caption, then lose its place until the guard cut in.

The other nineteen spoke 0.30 to 0.43 s of audio per caption word. A word is often more than one token, so that is not the same measure as the 0.37 s a token above. The longest ran 20.9 s and was clear and steady to its end. One failure in 20 is above the Mac's 1.6%, but with so few seeds that is within chance.

## Other voices and languages

One English question, one female voice and one level of compression (quantisation) is a narrow base. So I replayed the guard over 500 new replies on the Mac, 100 seeds each ([F173](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f173)). I did not listen to these. whisper.cpp, a speech-to-text program, wrote down each stopped reply twice: the whole reply, and the reply up to where the guard stopped it. Comparing the two shows what a stop removed.

- **English, male voice:** no runaway and no stop.
- **English, Q8_0** (a larger, less compressed file of the same model): no runaway. Two replies were stopped, both already going wrong: one was looping, the other was at its garbled last sentence.
- **Spanish:** 11 of 100 ran away, against 6 of the 600 in English. The guard stopped all 11, ten of them at 16 to 58 s. The last was stopped at 115 s. Its caption itself looped, for 181 words, so the length limit was far away, and its garbled speech stayed loud. The guard stopped 9 more Spanish replies, all on speech that had already gone wrong. The most any of those stops removed was 4 caption words, after a loop.
- **German:** replies were one sentence, about 10 s, and never ran away. Four were stopped on the quiet rule. Two of those lost a last "bitte", said after a 3 s pause.
- **Japanese:** every reply read the misheard question back, 49 of 100 ran away, and the guard ended 98 of 100. The speech was unintelligible, stopped or not.

So the guard cut no clean reply early, beyond the two German replies that lost a last word. I tried a looser length rule. At 6 frames per token it spares 3 of those 9 other Spanish stops, and it misses two of the failures in the English 600. The thresholds stayed.

## What is still open

The guard bounds the failure. It does not fix it. The model still loses its place, and a listener still hears some quiet or noise before the reply ends.

A reply whose caption loops gets past the length rule, as the Spanish one did: the caption keeps growing, so the audio never looks too long for it. A maximum reply length is the bound for that.

If you use the voice mode in your own app, the SDK sets nothing in the conversation for you. Send a voice, a language, an instruction to answer, and a cap on the reply's length. This is the snippet from the SDK's guide:

```kotlin
val voice = model.voiceSession {
    voice = "female"
    language = "en"
    instructions = "You are a helpful voice assistant. Answer the user's spoken question in your own words."
    maxOutputTokens = 1024
}
```

That snippet does not send the prompt the model was trained on. Llama Bro's demo app, the ready-made app that comes with the SDK, does: it puts "Respond with interleaved text and audio." on its own line ahead of its answering instruction ([D189](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d189)).

The thresholds are LFM3-Omni-2B's. Another model needs its own measurement. As measured, the voice mode is fit for English and Spanish only: in this mode the model's German, French, Japanese and Chinese speech is barely intelligible, whatever the guard does. The phone check is twenty replies on one phone, and no language but English has been run on it.

The guard's code (patch 0008) and the scripts that ran these tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
