---
title: The usual models crashed on load, so I cut a second route to the phone's graphics chip
description: Llama Bro runs AI models on your phone, and I tried a second way of making it use the phone's graphics chip. On my phone the usual models shut the program down as they loaded, and the one that did load answered in nonsense. Why I cut it, what a later retry found, and what I kept.
pubDate: 2026-12-06
type: breakdown
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f64
  - docs/decisions.md#d31
  - docs/research/findings.md#f174
  - docs/decisions.md#d112
  - docs/research/findings.md#f63
  - research/p2/opencl-speed/results.md#vulkan-p2-t5-f64-2026-11-05
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio does on a computer, with nothing sent over the internet. You pick a model, it downloads, and you talk to it. The work can be done by three chips in the phone, and the graphics chip is one of them.

There are two common ways for an app to hand work to a graphics chip. One is called OpenCL. The other is called Vulkan. I built Llama Bro's support for Vulkan, tested it on my phone, and then cut it from the first release. On the phone I tested, loading the usual kind of model with Vulkan shut the whole program down every time, and the one model that did load gave nonsense. This post is about what happened, and why I cut it.

## The short version

- The phone is a OnePlus 13. Its graphics chip is made by Qualcomm and called the Adreno 830.
- With Vulkan, six loads of two ordinary models all ended the same way: the program running the model shut down on the spot, with no error it could catch and recover from.
- A smaller model did load, but when I said "Hello" it answered "edlyedlyedly" and kept going.
- Both faults are bugs in the chip's own driver, the software the chip maker supplies. Other people had reported them. When I looked, neither was fixed.
- I took Vulkan out of the first release and kept the graphics chip working through the other route, OpenCL. Later I got Vulkan working with patches, and it was slower than the processor.

## What I built

The speed of Llama Bro comes from llama.cpp, a free, open-source program that does the work of running the model. It already has a part that talks to Vulkan. My job was to get that part into an app and check that it works on a real phone. That is the same job I did for the phone's AI chip and for OpenCL.

The Vulkan part built cleanly. Once it was in an app, the phone listed the graphics chip as a device the app could use. Listing a device is not the same as running a model on it, so the next step was to load models and ask them things.

## What happened on the phone

I tested with llama.cpp's own server program, built from the same source as Llama Bro's, rather than through my app. I told it to put the whole model on the graphics chip.

I tried two models that many people run, Qwen3.5 4B and Llama 3.2 3B, in the usual compressed form. Compressing a model stores each of its numbers in fewer bits, so the file is smaller and fits in a phone. The form I used is called Q4_K_M. Six loads in all, and every one ended the same way. The program stopped dead.

```sketch
kind: flow
alt: "Loading a model with Vulkan on this phone: the driver refuses one of the small programs the model needs, reports only an unknown error, and the program running the model closes."
steps:
  - { label: The program loads a model }
  - { label: The driver refuses one program, note: It reports only "unknown error", tone: warm }
  - { label: The program closes, note: Nothing in it can stop this }
```

Here is what is going on in that picture. To run a model on a graphics chip, the app hands the driver a set of small programs, and the driver prepares each one for the chip. On this phone, the driver failed to prepare one of them, the one that multiplies the numbers of this compressed form. All it said was "unknown error". llama.cpp then passed that error up in a way nothing above it catches, and the whole program ended.

That last part is what made this serious. When Llama Bro loads a model, it tells the app where the model ended up running and why, and when a chip cannot be used it says so, so the app can carry on. This crash happens too deep for any of that: the program ends before Llama Bro can report anything. An app using Llama Bro that told it to prefer the graphics chip through Vulkan would have closed in the middle of loading, on a phone like mine.

I tried six settings in llama.cpp that turn off particular shortcuts the Vulkan code takes to go faster, one at a time and all together. None of them avoided the crash.

## The model that did load

A smaller model, Qwen3 0.6B, in a different compressed form called Q8_0, loaded without crashing. I said "Hello" and asked for 32 words back.

The processor answered with a sentence: "Question! I'm a bit confused about the problem. Let me try". Vulkan answered "edlyedlyedly" and went on in the same way. It was also slower. Models write in small chunks, roughly a word or part of one, called tokens. Vulkan wrote 34.8 tokens a second and the processor wrote 70.1, so the one model that loaded was both slower and wrong.

## Whose bug it was

I first suspected my own build. I had built the Vulkan part with the Android developer kit's own tools, and the tool that converts those small programs into the form a driver reads might have produced faulty code. That suspicion was wrong. People on llama.cpp's public list of reported problems had already checked: two different versions of that tool produced exactly the same code for the failing program, byte for byte, and the code passed the standard check for valid programs. The same crash had been reported on two other phones with the same graphics chip, and one of those reporters had traced it to the driver.

What the record says, as of when I looked:

- The crash happens only for this one compressed form. Other forms pass.
- It happens when one setting inside the program is 32 or more, and not below 32.
- Mesa's drivers, an open-source set of graphics drivers, compile the same program fine.
- The issue was open and marked stale, with no reply from a maintainer and no fix.

The nonsense in the smaller model matched a different known driver bug. The driver gets wrong a certain way of packing small numbers together. A Qualcomm engineer had written a fix for llama.cpp, but it was a draft and not merged, and it did not mention my chip or the crash.

So there were two bugs, neither mine, and neither fixed in the original llama.cpp project.

## Why I dropped it

The decision, in my own words from the record: Vulkan comes out of the first release, and the graphics chip is served by OpenCL. The reasons:

- The crash cannot be caught, so with Vulkan an app using Llama Bro could close in the middle of loading a model.
- It would need two fixes from other people, and neither was in sight.
- I already had a route to the same chip that worked. OpenCL on the same phone read prompts about three times faster than the processor ([how OpenCL did](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f63)).

I kept the recipe for building the Vulkan part, so that I could try again once the upstream fixes arrived. Llama Bro asks for a device by its kind, such as "the graphics chip", and not by the route it is reached through. So if Vulkan came back, nothing in the public interface would change.

## Trying again, and what I found

I did retry two weeks later, with a newer llama.cpp, on a driver newer than the one in the other people's reports. This time I used llama.cpp's own test program, which runs each of those small programs on the chip and checks its results. Vulkan was still broken, and in more places. Besides the original crash, the multiplying programs for five other kinds of model file also failed to prepare, and the few checks that ran before each crash gave wrong results.

Qualcomm's engineer had by then written three fixes for this driver, and I applied them. They cured every case except the original one, the crash for the Q4_K_M form. For that, I traced the cause down to one step in the program, where it reads a group of four numbers at once. Reading two at a time instead works. With that change, which is my own patch, every check passed and the models' answers made sense. On Llama 3.2 3B, Vulkan's answers matched OpenCL's word for word in all three rounds.

There was one more problem. When a big batch of work went to the chip at once, it took about 1.7 seconds, and the driver then gave up on the chip and reported it lost, which stopped the run. I fixed it by sending the work in smaller pieces.

So Vulkan can be made to work on this phone. It is not worth it. On Llama 3.2 3B, reading a long instruction took about four times as long as on the processor and about fourteen times as long as with OpenCL. Writing the answer was about 10% slower than the processor. The one gain is the load: 4 seconds, against about 6 on the processor and 13 to 15 on OpenCL (68 seconds the very first time).

My decision to leave it out held, now for speed and not for crashes. I then took the build recipe out of the live code and moved it, with the patches, into a research folder ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d112)).

## What this does not tell you

- It is one phone, a OnePlus 13, and one graphics chip. A newer chip, or a newer driver, could behave differently. Qualcomm's newer chips have extra hardware that may change the speed.
- It says nothing about Vulkan on other makers' chips. The faults here are in this chip's driver.
- Even after my patches, any failure to prepare one of those small programs still ends the whole program. A driver with a different bug would take an app down in the same way.

## The details, for engineers

The story above is complete without this section. These are the exact versions and numbers.

- **First test.** llama.cpp build b12052. The Vulkan library was about 31.4 MB, mostly precompiled shaders, and 6.1 MB inside the AAR. It built with NDK 29.0.14206865 and Vulkan-Headers and SPIRV-Headers 1.3.275.
- **The crash.** In the server log: `ggml_vulkan: compute pipeline creation failed for mul_mat_vec_q4_k_f32_f32: vk::Device::createComputePipeline: ErrorUnknown`, then `terminating due to uncaught exception of type vk::UnknownError`. ggml-vulkan re-throws the error at `ggml-vulkan.cpp:771-775`.
- **Switches tried.** `GGML_VK_DISABLE_INTEGER_DOT_PRODUCT`, `_F16`, `_COOPMAT`, `_MMVQ`, `_DOT2` and `_BFLOAT16`, alone and together. None helped.
- **The same bug elsewhere.** [llama.cpp issue 28635](https://github.com/ggml-org/llama.cpp/issues/28635), on a RedMagic 10 Pro and a Honor, driver 0.800.74. The failing variant is `mul_mat_vec_q4_k_f32_f32` in its `_subgroup_no_shmem` form. q5_k, q6_k, q8_0, iq* and f16 pass. It fails when the `BLOCK_SIZE` specialization constant is 32 or more. Mesa/Turnip and lavapipe compile it. NDK 26 and NDK r29 produce byte-identical SPIR-V for it, and it passes `spirv-val`. An older report of the same failure is [issue 12421](https://github.com/ggml-org/llama.cpp/issues/12421).
- **The Q8_0 bug.** It matches [pull request 30821](https://github.com/ggml-org/llama.cpp/pull/30821): the driver miscompiles 8-bit vector `pack32` and `unpack8`. The pull request adds a Qualcomm-only specialization constant, or `GGML_VK_AVOID_8BIT_VECTORS=1`.
- **Memory figure.** Vulkan0 reports 19 203 MiB total and free on a phone with 15.1 GB of RAM. For an integrated GPU ggml sums every heap the driver lists, and on a phone those heaps are views of the same RAM, so the figure is an overcount and free always equals total.
- **The retry.** llama.cpp b12479 with patches 0001 to 0008, driver `V@0800.77`. Now q4_K, f16, q4_0, q8_0, q5_K and q6_K all aborted on their own mat-vec pipelines. Qualcomm's [30824](https://github.com/ggml-org/llama.cpp/pull/30824) (merged after my pin), [30826](https://github.com/ggml-org/llama.cpp/pull/30826) and [30821](https://github.com/ggml-org/llama.cpp/pull/30821) became my patches `vk1` to `vk3`. With them, MUL_MAT passed every case for all but q4_K.
- **The q4_K bisection.** A body that reads only one `data_b_v4` element fails. Reading B as two `data_b_v2` loads, or as scalars, compiles, and q4_K then passes MUL_MAT 116 of 116 and MUL_MAT_ID 110 of 110. Patch `vk4` does that for every vendor.
- **Device loss.** Upstream submits every 200 GFLOP, about 1.7 s on this phone, and the driver then returns `ErrorDeviceLost`. `vk4` limits Qualcomm's proprietary driver to 20 GFLOP and 16 nodes a submission, and reports FLASH_ATTN_EXT as unsupported there, so llama.cpp's automatic setting runs attention as MUL_MAT and SOFT_MAX.
- **Speed after the patches.** Llama 3.2 3B Q4_K_M, three rounds, a 668-token prompt:

  | Arm | Ready | Prompt, tokens a second | Answer, tokens a second |
  |---|---|---|---|
  | CPU | 5.9 to 6.2 s | 82 to 84 | 18.1 to 18.5 |
  | OpenCL | 12.9 to 14.8 s (68 s on the first load) | 269 to 271 | 19.7 to 20.0 |
  | Vulkan | 3.9 to 4.5 s | 19.5 to 19.6 | 16.6 to 16.8 |

  One round each of the others, Vulkan against the CPU: Qwen3.5 4B prompt 14.5 against 62 and answer 10.9 against 13.3; Phi-4-mini Q8_0 prompt 12.5 against 82.5 and answer 7.5 against 10.9.
- **Where it is now.** The patches and the build recipe are in `research/vulkan-adreno/`, not in the live build. A retry is worth a look once 30821 and 30826 merge and the q4_K load is fixed upstream. [The full record of the first failure](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f64), [the retry](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f174) and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d31).

The rest of the work is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
