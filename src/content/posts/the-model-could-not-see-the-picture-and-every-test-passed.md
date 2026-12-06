---
title: The phone's AI chip misread pictures, and every test still passed
description: In Llama Bro, a small AI model on the phone looked at a red and blue picture and said it was blue and black. Every test I had said all was well. Why they could not notice, what I changed, and what it cost until the cause was fixed.
pubDate: 2026-12-06
type: breakdown
tags: [NPU, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f119
  - docs/research/findings.md#f120
  - docs/decisions.md#d51
  - docs/research/findings.md#f121
  - docs/decisions.md#d53
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing you can do in its demo app is attach a picture to a chat and ask the model about it, the way you would with a chatbot online.

I did that, and the answers made no sense. When I narrowed it down, a small model on the phone was looking at a picture I had made, the left half red and the right half blue, and answering, "The left half is blue and the right half is black."

It was wrong, and it said so with confidence. And I had a whole set of tests for pictures, and every one of them passed.

## The short version

- A small model on the phone was shown a picture that is red on the left and blue on the right. It said "blue and black".
- The fault was in the code that runs one step of reading the picture on the phone's AI chip. That step came out wrong, for some models and not others.
- My tests passed anyway. Some only checked that an answer arrived. The others checked that my code gave the same answer as the free program it is built on, which has the same fault.
- Every picture test now checks that the answer names the right colours. As a workaround, I moved the picture-reading step off the AI chip. That cost about 4.6 s per picture until that program fixed the cause.

## What I saw

I found it by reading the demo app's answers during an automatic run through the app, a test that sends a picture and only checks that some answer comes back. The test passed. The answers did not. It had sent a solid blue picture to a small model called Qwen3.5 0.8B. The model replied that it was a text-based AI model and did not see images in this conversation, and asked me to share the picture.

A bigger model, Gemma 3 4B, was no better. It called the blue picture "Multicolored", and for the red and blue picture it told me it was a classic joke about jelly beans, "White on the left, Brown on the right". It made that up.

The app was not at fault. The picture files it had saved were the right ones, the chat showed the right thumbnail, and the app handed the picture's bytes to the SDK correctly. (The SDK is the part developers put into their own apps; the demo app is built on it.)

## How a model sees a picture

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. A model that reads text cannot read a picture directly. A second part of it, the image encoder, turns the picture into numbers the model can work with. Then the model answers using those numbers.

If the encoder gets the numbers wrong, the model never had a chance. It answers about a picture it was not really shown, and sounds just as sure as it does when it is right.

## Finding the cause

A phone has three chips that can run a model: the CPU, the graphics chip (GPU) and the AI chip (NPU), which is the one built for the job. Llama Bro picks one automatically, and on this phone, a OnePlus 13, that is the AI chip. The image encoder ran on the same chip as the rest of the model.

I tried each chip in turn for the encoder, using Qwen3.5 0.8B and the same red and blue picture.

- With the encoder on the AI chip, the answer was "blue and black".
- With the encoder on the CPU, "Red and blue".
- With the encoder on the graphics chip, "Red and blue".

The rest of the model stayed on the AI chip in every case. So the model itself was fine. The encoder's maths came out wrong on the AI chip. The code that does that maths there is part of llama.cpp, not Llama Bro's own.

The AI chip did not get every encoder wrong. Qwen3.5 4B, a larger model, read the same picture correctly on the AI chip. That is part of why the problem stayed hidden. It also means I cannot say how many other models are affected: the Gemma 3 wrong answers fit the same cause, but I did not rerun them.

I also checked what it was not. The format the encoder's file is stored in was not the cause: converting it to another format gave the same wrong answer. Moving the encoder's matrix arithmetic off the chip, or switching off two of its shortcuts for speed, did not help either. Moving other groups of operations off it crashed the program, so I never isolated which exact step was wrong.

## Why no test noticed

Three kinds of test existed, and none of them could have caught it.

- **The end-to-end test** sent a picture and a question, then waited for an answer. It checked that an answer arrived. A wrong answer is an answer.
- **The comparison test** ran the same request through my SDK and through llama.cpp, and checked that they agreed. The two did agree. They agreed because llama.cpp puts the image encoder on the same chip as the model, as mine did, so both were wrong in the same way. A test that compares two things can only tell you they match, not that either is right.
- **The comparison test on the phone** used Qwen3.5 4B, whose encoder happens to be right on the AI chip. Even a test that read the answer would have passed there.

The demo app was the first thing in the whole project that looked at an answer and asked whether it made sense. The smaller model that shows the problem only reached the phone late in the work, which is part of the reason.

I considered at first that a code clean-up had broken pictures. I checked: the picture-handling code was the same before and after, and the fault appeared in llama.cpp on its own, with none of my code in it. It was not something I had broken. On this phone, the demo app had always read pictures on the AI chip, so for this model it had never worked.

## The workaround, and what it cost

My fix was to keep the image encoder on the CPU whenever the rest of the model is on the AI chip. On the graphics chip it stays with the model, because that chip reads pictures correctly.

The cost was time. For Qwen3.5 0.8B, taking in one 640 by 480 picture took 0.38 s with the encoder on the AI chip and 5.0 s on the CPU. About 4.6 s more, per picture, for every model, including ones the AI chip reads correctly, because the SDK cannot tell which are affected ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d51)).

```sketch
kind: bars
alt: Taking in one picture took 0.38 seconds with the encoder on the AI chip, and 5.0 seconds with it on the CPU.
caption: Qwen3.5 0.8B, one 640 by 480 picture, on a OnePlus 13. The fast one was wrong.
unit: s
bars:
  - { label: Encoder on the AI chip, value: 0.38 }
  - { label: Encoder on the CPU, value: 5.0, tone: warm }
```

I preferred slow and right to fast and wrong. And I decided it was a workaround to remove: the decision says to revisit it when the original llama.cpp fixes the encoder.

## The new tests

Each picture test now reads the answer and checks that it names the picture's colours. There are three: the end-to-end test on the Mac, a test on the phone with the 0.8B model running on the AI chip, and the demo app's own end-to-end run. The phone test fails without the fix, with "the left half is blue and the right half is black", and passes with it, with "red and blue" ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f120)).

That is the lesson I would keep. A test that checks something arrived is not a test of whether it was right. A test that compares with another program is only as good as that program. And a check that reads the answer needs a case that breaks it, here a model that gets the colours wrong, or it proves nothing.

## What happened next

A later version of llama.cpp fixed the AI chip's handling of these encoders. Qwen3.5 0.8B now answers "Red and blue." and "Green and yellow." from the AI chip, taking in a picture in 0.35 s. I did not work out which change in that release did it. So the picture-reading step goes back to following the model, and the 4.6 s is gone ([the upgrade record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f121), [the new decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d53)).

What I tested: one phone, a OnePlus 13, and a handful of pictures. I did not test other phones or other AI chips, so I cannot say whether they have the same fault.

The tests that read the colours stay. They are what would have shown the fault on day one. The demo app is on the [Llama Bro page](/projects/llama-bro/).

## The details, for engineers

Everything above is the whole story. This section is the exact setup, for anyone who wants to reproduce it or run into it.

- **The first sighting.** The demo app's end-to-end run, step 3, sent a picture to Qwen3.5 0.8B and asserted only that a reply arrived. The picture files in `files/images/` were the right 640x480 JPEGs, with pixels (220,30,30) and (20,60,220) in the red and blue one. The app passes them on as `Content.Image(bytes, "image/jpeg")`.
- **Where it was reproduced.** Upstream llama-server at b12052, on the NPU device `HTP0` (ggml-hexagon, Qwen3.5 0.8B, Q4_K_M). The same wrong answer came from my SDK.
- **The chips compared.** `--device none` (CPU), `--device HTP0 -ngl 99` (NPU) with and without `--no-mmproj-offload`, and `--device GPUOpenCL` with `GGML_OPENCL_COOPK_DP4A=0`, all at temperature 0 with thinking off. The files were `Qwen3.5-0.8B-Q4_K_M.gguf` and `mmproj-BF16.gguf` from `unsloth/Qwen3.5-0.8B-GGUF`, as the demo downloads them.
- **Ruled out.** The BF16 projector converted to F16 gave the same wrong answer on the NPU. `GGML_HEXAGON_OPFILTER=MUL_MAT`, op fusion off, and the HMX paths off did not change it. Filtering other op groups crashed the server.
- **Why it had always been on the NPU.** Since P2, `DevicePolicy.Auto` picks the NPU and puts the encoder on the model's device, which is what upstream does. The demo has always used `Auto`.
- **The 4B.** Qwen3.5 4B with `mmproj-F16.gguf` was right on the NPU. Its prompt time for one picture was 1.0 s on the NPU and 5.6 s on the CPU.
- **The workaround.** With the model on the NPU, the multimodal projector runs on the CPU. On the GPU it stays on the model's device. This departs from upstream for correctness, not speed.
- **The tests.** `VisionTest.seesAPicture` in the acceptance app (full flavor, NPU) fails without the fix and passes with it. The host end-to-end test and the demo's step 3 assert the colours too. The contract case `t2-14-image` stays a comparison with upstream.
- **The fix.** Upstream fixed it in b12352. At b12352 the SDK matches upstream llama-server on every contract case on the Mac and on the phone's NPU. I did not bisect the fix; the likely candidates are the precision work in `d6be065` or `494d0f4`. A newer decision replaced the workaround: `ModelConfig.encoderDevice` is unset by default, so the encoder follows the model's device, and an app can still move it with `Only(kind)`, `Prefer(kind)` or `Auto`.
- **Not recorded.** The record says to report the fault to ggml-hexagon with these steps. It does not record that a report was made before the fix landed.

The tests and the SDK are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
