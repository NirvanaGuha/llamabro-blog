---
title: "Making a phone read text aloud with a local model: clear, but slower than talking"
description: I tried a 1.7-billion-number speech model on a phone, with nothing sent over the internet. The voice was clear, but eight seconds of speech took 18 to 40 seconds to make, so it could not read aloud live. What worked, what crashed, why I left it out of version 1.0, and what changed after.
pubDate: 2026-12-06
type: breakdown
tags: [voice, NPU, llama.cpp]
sources:
  - docs/research/findings.md#f74
  - research/pf/tts/results.md
  - docs/decisions.md#d37
  - docs/decisions.md#d95
  - docs/decisions.md#d139
  - docs/research/findings.md#f154
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing I wanted it to do is read text aloud: you give it a few sentences and the phone speaks them, in a voice you pick. For that I tried a speech model called Qwen3-TTS. It is a model made of 1.7 billion numbers, and it turns written text into spoken words.

It worked, in the sense that it spoke. The voice was clear. But it spoke slower than a person talks. Eight seconds of speech took 18 to 40 seconds to produce, on the phone's main chip. If the phone tried to read aloud as it went, you would hear a stretch of speech, a pause while it caught up, then another stretch, and so on. Nobody would call that reading aloud.

This post is what I measured on three of the phone's chips, what crashed, and why I left text to speech out of version 1.0 of the SDK, the library a developer puts in their own app.

## The short version

- The voice was clear, though not very human-sounding.
- No chip on the phone made speech as fast as it plays. Heard live, it would stall about once a second.
- It would be fine for speech made ahead of time and saved, because waiting is then invisible.
- One chip crashed the speech program on the first request. Another took 19 minutes over two sentences.
- Separately, the SDK could not hand the finished sound back to an app at all. That was a gap in my code, and it was small to fix.
- So I left it out of 1.0. This was an early November decision, and it did not stay that way. The end of this post says what changed.

## What I tried

The speech model comes as two files. The main one holds the model that decides how the words should sound, and is 1.04 GB. A second, 446 MB, turns what the model works out into actual sound. I call that second file the sound maker. (Its proper name is a codec.) Both are compressed so they fit in a phone's memory.

I ran them through llama.cpp's own server program. llama.cpp is a free, open-source program that does the work of running a model, and Llama Bro is built on it. I gave the model a short recording of a voice to copy. It was a synthetic voice from a Mac, since this model imitates whatever voice it is given. Then I asked it to speak two sentences, which come to 7.9 seconds of speech, and a five-sentence paragraph of 22 seconds.

A phone has three chips that can run a model. The CPU is the general-purpose one. The GPU is the graphics chip. The NPU is the one built for AI. I tried all three, with one load each and one round of requests. That is a small test. It is one phone, and a single round.

## How slow was it

The plain way to say it is how long the phone took for each second of speech. A voice that keeps up with playback takes one second to make one second of speech. The numbers below are all worse than that.

```sketch
kind: equation
alt: On the phone's main chip, 8 seconds of speech took 18 to 40 seconds to make.
caption: Two sentences, on the CPU, one round.
parts:
  - { shape: box, inside: 8 s of speech, tone: soft }
  - "->"
  - { shape: box, inside: 18 to 40 s of work, tone: warm }
```

- **On the CPU**, the two sentences took 18 to 40 seconds. The longest was the very first request, which also had to get the model ready. The paragraph took 44 to 48 seconds for 22 seconds of speech. The first sound came after about 2.4 seconds.
- **On the NPU**, with the sound maker kept on the CPU, the two sentences took 16.9 to 21.1 seconds, and the paragraph 37 to 39. That is a bit faster. The first sound came much sooner, after 0.3 to 0.5 seconds. So on the NPU speech starts almost at once, and then falls behind.

Engineers write this as a real-time factor: seconds of speech made per second of waiting. It was 0.20 to 0.52 on the CPU and 0.37 to 0.59 on the NPU. Anything under 1 means the speech cannot keep up, and nothing reached it.

Memory was not the problem: 2.3 to 2.7 GB on the CPU and the NPU, and about 3 seconds to load.

## What crashed

**The NPU, with the sound maker also on the NPU.** The server normally puts both files on whichever chip the model is on. On the NPU, the speech program stopped on the very first request. Its error message said the main program could not read what came back from the NPU. Nothing was spoken. The way round was to keep the sound maker on the CPU and the main model on the NPU, which is the NPU result above.

**The GPU.** This was the odd one. Two sentences took 19 minutes, and what came out was 41 seconds of audio, where the text should have made 8. The model carried on speaking past the end of the text. I stopped it by hand.

My notes do not say why, and I would not guess. What I can say is that it ran past the end, and that the GPU also took 11.7 seconds to load, against about 3 seconds on the other chips.

## How it sounded

I did a listening check on what the CPU produced. The verdict was "perfectly clear, although not very human like". That is a fair summary. Every word came through. It sounded like a voice reading, not a person talking.

One caveat: the voice I gave it to imitate was itself a synthetic Mac voice. A real recording of a person might have sounded different. I did not test that.

## The other problem: the SDK could not return sound

This one was not about speed. Even if the speech had been fast, an app using the SDK could not have received it.

The SDK has a general way to send a request to the model's server and read the reply. It hands the reply back as text. Sound is not text. A sound file is a long run of numbers, not letters, and when it is forced into text, anything that does not read as a character is swapped for a placeholder. I checked what that does to a real speech file. It went in at 376,364 bytes and came back at 677,981, with 154,247 placeholder characters. The sound was gone.

I should say how I checked: I did the same round trip on the Mac, not through the SDK on the phone. The SDK's code does the same text conversion, but I have not run this through the SDK on the phone.

The fix would be a request that returns bytes, and it is small. A second small change is also needed. The SDK also puts the sound maker on the same chip as the model, which is exactly what crashed on the NPU. So there would have to be a setting that keeps it on the CPU. I counted both as small, and put them in the plan for a later phase.

## Why I left it out of 1.0

The decision record gives three reasons:

- It could not read aloud live on this phone, since every chip was under playback speed.
- Its sound maker crashed on the NPU, the chip I most want to use.
- The SDK could not return audio at all.

It could still be useful for making audio ahead of time, on the CPU or on the NPU with the sound maker on the CPU. Waiting is invisible when the sound is made ahead of time and played later. In a live conversation it is not.

So the decision was to leave text to speech out of 1.0, and to revisit it after a change in llama.cpp or in the hardware ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d37)).

## What changed afterwards

That decision has since been replaced, and it would be wrong to leave it standing.

Later that month I tested a different model, one that can both listen and talk. It spoke faster than playback on the phone: 1.7 times faster, with the main model on the NPU and its speech part on the CPU ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f154)). I made that faster still, as [another post](/blog/how-a-voice-that-spoke-at-1-7-times-real-time-reached-2-4-on-the-phone-s-ai-chip/) describes. Speech came into the SDK first through a spoken conversation with that model ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d95)). Then I added a plain way for an app to have text read aloud, which hands the sound to the app in pieces as it is made ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d139)).

So the finding that stands is narrow. This speech model, at this size, on this phone, was clear and slower than playback. A faster model, speaking a sentence at a time, made the live case possible.

## The details, for engineers

The story above is complete without this section. These are the exact figures and settings.

- **What ran.** Upstream's `llama-server`, the server from the original llama.cpp project, with `ggml-org/Qwen3-TTS-12Hz-1.7B-Base-GGUF`: the model at Q4_K_M (1.04 GB) and the `mmproj` at Q8_0 (446 MB). The `mmproj` is the file I called the sound maker. Requests were `POST /tts` with `lang: en`, `seed: 42`, `response_format: wav`, and the reference voice (7.3 s, macOS `say -v Samantha`) sent as `speaker_ref_b64`. One load per chip, one round.
- **Results, per chip.**

| Chip | Load | Memory | 2 sentences (7.9 s) | Paragraph (22 s) | First audio |
|---|---|---|---|---|---|
| CPU | 3.3 s | 2336 MB | 18.1 to 39.7 s | 44 to 48 s | 2.4 to 2.5 s |
| NPU, codec on the NPU | 2.7 s | 2731 MB | aborts | none | none |
| NPU, codec on the CPU (`--no-mmproj-offload`) | 3.2 s | 2349 MB | 16.9 to 21.1 s | 37 to 39 s | 0.3 to 0.5 s |
| GPU (OpenCL) | 11.7 s | 3563 MB | 19.4 minutes for 41 s of audio | none | none |

- **Real-time factor.** On the CPU 0.20 to 0.44 for the two sentences and 0.48 to 0.52 for the paragraph. On the NPU with the codec on the CPU, 0.37 to 0.46 and 0.56 to 0.59. The CPU's first request (39.7 s) includes warm-up.
- **The abort.** `ggml-hexagon.cpp:1734: dspqueue_read failed`, in `clip_encode`, called from `mtmd_gen_audio_process`, on the first request with the `mmproj` on the NPU.
- **Request settings.** `llama-server` takes every speech setting per request: `input`, `lang`, `voice`, `speaker_ref_b64`, `response_format` (`wav` or `pcm`), `stream`, sampling, `n_predict`. The `--tts-*` flags belong to the `llama-tts` tool only, so no load settings are needed.
- **The byte problem.** `Model.rawRequest` returns replies as UTF-8 strings (`Model.kt:216`). The SDK also sets the `mmproj` onto the model's device, which on the NPU is the one that aborts.
- **The proposed change.** A `rawRequestBytes` returning `Flow<ByteArray>`, useful for any binary endpoint, and a `ModelConfig` option mapping to `--no-mmproj-offload`.
- **What replaced it.** [Voice mode](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d95) through upstream's `/v1/realtime`, then [`Model.speak`](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d139), which returns a cold `Flow<SpeechAudio>` of 16-bit PCM pieces through upstream's `/v1/audio/speech`.
- **The record.** [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f74) and [the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/pf/tts/results.md) are in the Llama Bro repo.
