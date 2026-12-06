---
title: Reading a picture took 16 seconds on the phone's main chip. Nineteen lines of code made it 3
description: A small AI model took 16 to 18 seconds to look at one picture on the phone's main processor. I blamed an update and was wrong. What the real cause was, and the short fix from another project that brought it down to about 3 seconds.
pubDate: 2026-12-06
type: breakdown
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f123
  - docs/research/findings.md#f126
  - docs/research/findings.md#f127
  - docs/decisions.md#d53
  - docs/decisions.md#d55
  - research/b12352/README.md#method
  - research/b12352/README.md#result
  - sdk/native/patches/README.md
  - sdk/native/patches/0002-bf16-neon-vec-dot.patch
  - research/b12352/encoder-time.sh
  - research/b12352/bf16-neon-ab.sh
  - research/b12352/red-blue.json
derived:
  - { value: "3.5", from: "18.1 / 5.2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. In its demo app you can attach a picture to a chat and ask the model about it.

On a phone's main processor, the CPU, one small picture took 16 to 18 seconds to read. That is a long wait for one picture. At first I put it down to a recent update to the free program Llama Bro is built on, which I thought had made it slower. I was wrong, and the way I was wrong is most of this post.

## The short version

- Before a model can answer a question about a picture, a separate step turns the picture into numbers. On the phone's main processor, that step took 16 to 18 seconds for one small picture.
- My first explanation was that an update had made it slower. It had not. I had compared two programs that were built differently.
- One build setting made the step faster, but it also changed some of the answers on text, with no speed gain there, so I did not turn it on.
- The real cause was a gap in the code: the phone's chip had no fast way to do one kind of sum. Someone else had already proposed a 19-line fix. With it, the same step took about 3 seconds, and the answers did not change.

## What I was timing

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. A model that reads text cannot read a picture directly. A second part, called the image encoder, turns the picture into numbers the model can work with. It has its own file, and that file stores its numbers in a format called BF16: each number written in 16 bits, a little less exactly than usual, to save space.

A phone has three chips that can run a model: the CPU, the graphics chip (GPU) and the AI chip (NPU), which is the one built for the job. If the model runs on the AI chip, the picture step normally runs there too ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d53)), and it takes 0.35 seconds ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f123)). So the slow case only matters in two situations: a phone with no AI chip, and an app that asks for the picture step to run on the CPU.

The test: Qwen3.5 0.8B, a small model, on a OnePlus 13. The model ran on the AI chip. The picture step ran on the CPU. The picture was 640 by 480, red on the left and blue on the right, and the phone was cool.

## The first conclusion, and why it was wrong

I had an earlier experiment in which this same step took 5.4 seconds. Then I upgraded llama.cpp to a newer version, and the step took 18.1 seconds. Same phone, same model, same picture. It looked as if the new version had slowed it down by more than three times. The obvious next step was to find which change in the new version did it.

Before I went looking, I built the old and the new version the same way and timed them back to back.

- The old version: 18.3 seconds.
- The new version: 18.1 seconds.

Two runs each. The versions were not the difference. The difference was how I had built them. The earlier experiment used the build recipe that llama.cpp publishes for Snapdragon phones. The upgrade used the plain recipe that Llama Bro's SDK uses. (The SDK is the part developers put into their own apps; the demo app is built on it.) So there was no slowdown to hunt for, and nothing to report to the llama.cpp team ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f123)).

I found the recipe's settings, and the one that looked responsible was a compiler setting called `-ffp-model=fast`. A compiler is the program that turns code into something the phone can run. This setting tells it that it may add up decimal numbers in a different order, which can change the last digits of a result. I rebuilt the new version with only that setting changed. The picture step took 5.2 seconds, twice, and the answer was the same. About 3.5 times faster.

## Why I did not turn the setting on

The setting does not stay in one place. It changes how the compiler handles every decimal sum in the CPU code, including the code that writes the model's text answers. So I measured that too.

Qwen3.5 4B, a larger model, on the phone's CPU, three rounds, alternating the two builds. It read an instruction of 2,071 pieces of words and wrote 128 pieces.

- Reading the instruction: 63.2 pieces a second with the plain build, 61.2 with the setting. No gain.
- Writing the answer: 14.7 pieces a second with the plain build, 14.3 with the setting. No gain.
- Five questions, with the model set to give its single most likely answer, so the same question gives the same answer: three of the five answers differed. The differences were small. The wording changed from the 15th word, a code block appeared instead of a sentence, a colon moved in or out of bold text. All five were still correct.

So the setting helped one step on one path and did nothing for text. And it would make this phone's CPU give slightly different answers from the standard build, everywhere ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f126)). A speed gain in one place is not worth different answers in every other place, so I did not take it. The record does not say why this setting speeds up that one step.

There was also a simple way around it. The same picture-reading file stored as F16, a similar 16-bit format, took between 1.8 and 2.5 seconds. But that needs a picture-reading file in that format to exist and to be the one the app downloads, which the record lists as an open choice.

## What was actually slow

I wanted to know why the picture step was slow at all, not only that one setting hid it. The answer was in llama.cpp's code for multiplying numbers.

Every step the picture reader takes is made of huge numbers of small sums: take a row of numbers, multiply it against another row, add up the results. llama.cpp has a fast version of that sum for BF16 numbers on several kinds of chip, among them the ones in PCs. The chips in phones, which are called ARM chips, had none. On a phone, those BF16 sums ran one number at a time, adding up in extra-high precision. It is correct and it is slow ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f127)).

The llama.cpp project already knew about this: someone had reported the problem, and there was an open proposed fix, pull request number 30432. A pull request is a proposed change, waiting for the project's maintainers to review and accept it. It was not mine. It is 19 lines. For each step it takes 8 numbers at once, converts them exactly to the usual 32-bit size, and keeps two running totals. Whatever is left at the end goes through the old slow loop.

I read every line of the change before I used it. Then I carried it as a patch, a small change Llama Bro makes to llama.cpp's code, and timed the picture step with and without it, three runs each, alternating, on a cool phone.

- Without the patch: 16.5 seconds (16.55, 16.54 and 16.59).
- With the patch: 3.1 seconds (3.16, 3.10 and 3.08).
- The F16 file, which the patch has no reason to change: 2.16 seconds both ways.
- The text answers on the CPU: identical, byte for byte. That was expected, because the text model's weights use a different format with no BF16 sums in them.
- The picture answer: still right.

```sketch
kind: bars
alt: With the picture step on the phone's CPU, in a first set of runs the plain build took 18.1 seconds and the same build with the fast-maths setting 5.2 seconds. In a second set, the plain build took 16.5 seconds and the build with the 19-line patch 3.1 seconds.
caption: "Qwen3.5 0.8B, one 640 by 480 picture, picture step on the CPU, a OnePlus 13. Two sets of runs: the plain build took 18.1 s in the first and 16.5 s in the second."
unit: s
bars:
  - { label: "First set: plain build", value: 18.1 }
  - { label: "First set: fast-maths setting", value: 5.2, tone: soft }
  - { label: "Second set: plain build", value: 16.5 }
  - { label: "Second set: 19-line patch", value: 3.1, tone: warm }
```

The plain build timed 18.1 seconds in the first set of runs and 16.5 in the second. From the second set on I had an external cooler on the phone. I did not test whether that explains the gap, so I only note that the two sets were not run under the same conditions. Both comparisons that matter, patch against no patch, and setting against no setting, were run within one set.

## What I decided

I ship the 19 lines as a patch, and drop it once the change is in the llama.cpp version I build on. It makes the picture step faster without changing a single answer, unlike the setting ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d55)). The speed is the llama.cpp contributor's work. All I did was find it, check that it did what it said, and use it. In the llama.cpp version I moved to on 4 December, the pull request had still not been merged ([the patch list](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md)).

What I tested: one phone, one small model, one picture, on a cool phone. I did not test other phones or other models' picture steps, or pictures of other sizes. The patch helps only where the picture step runs on the CPU with a BF16 file, which for most apps on a phone with an AI chip is not the default.

The lesson I would keep is the one about my first conclusion. The two numbers were true. The story I put between them was a guess. What worked was building both versions the same way before searching for a cause.

## The details, for engineers

The story above is complete without this section. This is the setup, for reproducing it.

- **Setup.** llama-server built by `build-at.sh` (upstream CMake, `GGML_CPU_ALL_VARIANTS`, as the SDK builds), model `Qwen3.5-0.8B-Q4_K_M` on `HTP0` with `-ngl 99`, projector on the CPU with `--no-mmproj-offload`, a 640x480 picture, timing taken from `prompt_ms`. The script waits for thermal status 1 or lower before each run ([the method](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/b12352/README.md#method)).
- **The two builds I first compared.** b12052 with upstream's `arm64-android-snapdragon` preset, which is one CPU library built with `-march=armv8.7a+fp16+dotprod+i8mm -ffp-model=fast -fvectorize -flto`: 5.4 s. b12352 with the SDK's build: 18.1 s.
- **The same build at both commits.** b12052 18.3 s, b12352 18.1 s. Then b12352 with only `-ffp-model=fast -fno-finite-math-only` on its CPU variants: 5.2 s, twice, thermal 0, answers unchanged. The Hexagon backend's CMake rejects those flags, so that build left the Hexagon backend out and its CPU libraries were copied over the default build's.
- **Text A/B.** `cpu-flags-ab.sh`: Qwen3.5 4B Q4_K_M, prefill of 2,071 tokens and decode of 128 tokens. Q4_K matmuls use integer dot products, which the flag does not touch.
- **The cause.** `ggml_vec_dot_bf16` in `ggml/src/ggml-cpu/vec.cpp` has SIMD paths for x86, RISC-V, POWER and s390 and none for ARM, so it runs a scalar loop summed in double. llamafile's `sgemm` has no ARM BF16 case either, and none of the Android CPU variants enables BF16 (`ggml/src/CMakeLists.txt`).
- **The patch.** `0002-bf16-neon-vec-dot.patch`, from upstream PR [#30432](https://github.com/ggml-org/llama.cpp/pull/30432) (head `cde3115c`, issue [#29917](https://github.com/ggml-org/llama.cpp/issues/29917)), applied at b12352. Its `vec.cpp` hunk, as carried:

```cpp
#elif defined(__ARM_NEON) && defined(__aarch64__)
    float32x4_t sum0 = vdupq_n_f32(0.0f);
    float32x4_t sum1 = vdupq_n_f32(0.0f);
    for (; i + 8 <= n; i += 8) {
        const uint16x8_t vx = vld1q_u16((const uint16_t *) (x + i));
        const uint16x8_t vy = vld1q_u16((const uint16_t *) (y + i));
        const float32x4_t x0 = vreinterpretq_f32_u32(vshll_n_u16(vget_low_u16(vx), 16));
        const float32x4_t x1 = vreinterpretq_f32_u32(vshll_n_u16(vget_high_u16(vx), 16));
        const float32x4_t y0 = vreinterpretq_f32_u32(vshll_n_u16(vget_low_u16(vy), 16));
        const float32x4_t y1 = vreinterpretq_f32_u32(vshll_n_u16(vget_high_u16(vy), 16));
        sum0 = vfmaq_f32(sum0, x0, y0);
        sum1 = vfmaq_f32(sum1, x1, y1);
    }
    sumf += (ggml_float) vaddvq_f32(vaddq_f32(sum0, sum1));
```

- **The A/B.** `bf16-neon-ab.sh`, three alternating rounds. Round 1 also ran the F16 projector and the greedy CPU text replies. The patch also adds `test-backend-ops` cases for short BF16 matmuls, which exercise the tail loop.
- **When to drop it.** When PR #30432, or another ARM BF16 path, is in the pinned build. At b12979 (4 December) it was not.
- **Not done.** I did not report anything upstream, because there was no regression, and the PR for the real gap already existed. I did not measure other phones, other projectors, or the cooler's effect.

The SDK and the demo app are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
