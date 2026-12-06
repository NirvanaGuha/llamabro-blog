---
title: I fixed a second way to run AI on my phone's graphics chip, and it was the slowest
description: A second way of using a phone's graphics chip to run an AI model crashed the app or gave wrong answers. I got it to give right ones, and it was still the slowest of the three ways I tested. What I measured, and why I left it out.
pubDate: 2026-12-06
type: breakdown
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f174
  - docs/decisions.md#d31
  - research/vulkan-adreno/README.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A phone has three chips that can do the work: the processor (the CPU), the graphics chip (the GPU), and a chip built for AI (the NPU). This post is about the graphics chip in my test phone, a OnePlus 13.

Software hands work to a graphics chip in one of a few standard ways, and the software that runs the chip, called its driver, carries the work out. On this phone the driver comes from Qualcomm, who make the chip. I will call each of these ways a route. The phone has two routes that can run an AI model: one called OpenCL, which Llama Bro uses, and one called Vulkan. Vulkan did not work. The app closed in the middle of loading a model, and where it did get as far as answering, the answers were wrong. I took it out of the plan.

Then I went back and made it work. This post is what that took, and what I found when it did.

## The short version

- The second route crashed the app, or gave wrong answers, for every way of storing a model's numbers that I tried.
- Three fixes written by an engineer at Qualcomm, who make the chip, plus one patch of mine, made it work. Its answers now make sense, and for one model they match the other graphics route word for word.
- Working was not the same as worth using. When I gave the model an instruction to read, it was the slowest of the three ways. It was slower than the processor at writing the answer too.
- Its one win is that it starts quickest: about 4 seconds, against about 6 on the processor and 13 to 15 on the other graphics route.
- So I left it out. And one thing did not change: a fault in a graphics driver can still close the whole app.

## What was wrong

A model does its work as a long run of small calculations, and the chip has to be set up for each kind before it can run it. On the OnePlus 13, with the driver it has now, that setup failed for the calculation that carries most of the work. A failure there is not an error the app can catch and handle. The whole app stops.

That calculation comes in a separate version for each way a model's numbers can be stored, more or less compressed. I tested six of these versions one at a time, with a test program that runs each on the chip and compares the result with the processor's. Every one failed, in one of two ways:

- **One version stopped at its very first test.** It is the one used by model files compressed to the size called Q4_K_M, as two of the three models in this post are. The driver refused to set it up.
- **The five other versions ran a few tests and then stopped.** The few that ran before the stop were wrong. The test allows an error of 0.0005, and these were off by 0.6 to 2.1.

I had already seen this on an older version of llama.cpp (the free, open-source program Llama Bro uses to run models), and it was why I took the route out of the plan. The newer version was worse, not better.

## Three fixes from Qualcomm

A Qualcomm engineer had written three fixes for this chip and sent them to llama.cpp. All three applied cleanly to my copy.

- One changes how a normalising step is written. It has since been merged into llama.cpp.
- One stops the code using a shortcut for adding up a group of numbers at once, which Qualcomm's driver does not handle. It is approved and waiting to be merged.
- One stops the code packing and unpacking small 8-bit numbers in bulk, which the driver also does not handle. It is waiting for review.

With these in, five of the six versions passed every test: 298 cases for one, 104 for another, 105, 85 and 63 for the rest. The sixth, the one that stopped at its very first test, was still refusing to start.

## The one that would not start

Finding out why took a lot of cutting. I took the code for that one calculation, removed a piece at a time, and tried to set it up each time. Taking out the scale, the number unpacking, the minimum, even the loop unrolling made no difference. It failed. An empty version worked. A version that read only one of the two inputs worked. A version that read just the second input, and did nothing with it, failed.

So the driver choked on how the code read that input: four numbers in one go. Reading it as two pairs, or as one number at a time, worked. The same calculation for a neighbouring compression size already reads its input as pairs, so I changed this one to match. That change is the first part of my patch. After that the sixth version passed all its tests too, 116 of 116 and 110 of 110.

I am calling this a driver bug and not a mistake in the code, because others had found the same code works in other setups. It works on a newer Adreno chip (Adreno is the name of Qualcomm's graphics chips) with a newer driver, and with an open-source driver written for these chips. It is a fault in this version of the driver on this chip.

## Then the chip gave up

With every calculation passing, I ran a real model. The first prompt ended with the graphics driver giving up on the chip partway through. It reports this as "device lost", and the model stops.

The cause was how much work I handed over at once. llama.cpp sends the chip work in batches, and its limit for one batch is far more than this chip can do quickly. This chip does about 115 to 145 billion calculations a second here. A batch at the usual limit takes about 1.7 seconds, and the driver gives up on anything that takes that long.

So the second part of my patch makes llama.cpp hand the chip smaller batches: at most 20 billion calculations, and at most 16 steps. A step count turned out to matter because some steps in one model, Qwen3.5 4B, do real work that llama.cpp does not count. For that model, batches of 100 steps made the driver give up, and batches of 64 did not. The third part of the patch turns off a faster way of working out which words to pay attention to, because it ran past the limit inside a single step.

## Is it right now?

Correct is easy to say and hard to show, so I compared the actual words. Models read and write text in small pieces, roughly a word or part of one. I gave each model one instruction of 668 pieces and asked for a reply of up to 128 pieces, with the model set to always pick its likeliest word so that the same instruction gives the same answer.

- **Llama 3.2 3B:** on the second graphics route, the reply was identical to the first graphics route's, all three times I ran it. Both kept the processor's first 26 words, then chose other words that made equally good sense.
- **Qwen3.5 4B:** coherent, and the same as the processor's first 38 words. The first graphics route writes a stream of eights for this model, which I wrote about [in another post](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/).
- **Phi-4-mini:** coherent, and the same as the processor's first 37 words. The garbled stream I had seen from this route earlier is gone.

So the second route now gives right answers. That was the goal, and it was met.

## How fast, by each route

I measured Llama 3.2 3B three times on each route, on the OnePlus 13, with the phone reporting itself only lightly to moderately hot. The table is the range over the three runs.

| Route | Ready to start | Reading the instruction | Writing the reply |
|---|---|---|---|
| Processor | 5.9 to 6.2 s | 82 to 84 pieces a second | 18.1 to 18.5 a second |
| First graphics route (OpenCL) | 12.9 to 14.8 s | 269 to 271 a second | 19.7 to 20.0 a second |
| Second graphics route (Vulkan) | 3.9 to 4.5 s | 19.5 to 19.6 a second | 16.6 to 16.8 a second |

The first graphics route took 68 seconds the very first time it loaded the model. The figure in the table is for the loads after that.

```sketch
kind: bars
alt: Reading the instruction, in the slowest of three rounds each, the second graphics route managed 19.5 pieces a second, the processor 82 and the first graphics route 269.
caption: Llama 3.2 3B on a OnePlus 13, reading a 668-piece instruction. The slowest of the three rounds for each.
unit: pieces/s
bars:
  - { label: Second graphics route, value: 19.5, tone: warm }
  - { label: Processor, value: 82, tone: soft }
  - { label: First graphics route, value: 269, tone: soft }
```

Reading the instruction is where it falls furthest behind: about 4 times slower than the processor, and about 14 times slower than the first graphics route. Writing the reply is closer, but it is about 10% slower than the processor, and the first graphics route is ahead of both.

I ran one round each of the other two models, against the processor. Qwen3.5 4B read at 14.5 against the processor's 62 a second, and wrote at 10.9 against 13.3. Phi-4-mini read at 12.5 against 82.5, and wrote at 7.5 against 10.9. Those are single rounds, so they show the direction and not a measured range.

## Why I did not ship it

A route that is correct but slow on the thing people notice first is a route nobody should be sent to. It is slower to read and slower to write than the processor, and far slower than the other graphics route. The one gain is starting quickest, and that is lost on the first long instruction.

The decision I made in November still holds, but for a different reason. It was made because the route crashed. It now holds because the route is slow. Bringing Vulkan back would add a third choice that the app's automatic setting should never pick on this chip.

There is a second reason. Even with every fix in, any failure while setting up a calculation on this route still stops the whole app, with no way to catch it first. A driver with another bug would still close the app in the middle of someone's chat.

## What this does not show

One phone, one chip, one driver version. The Qualcomm driver on this phone is newer than the one the original bug report described, and the same code works on a newer Adreno chip with a newer driver. So a newer phone, or a newer driver, could change the speed, and a newer chip has hardware for this kind of arithmetic that this one lacks. The rounds in the table also ran before I added the 16-step limit. It costs about 1% of the writing speed. I re-ran with it, and the replies did not change, but the phone had overheated by then and slowed the processor's writing to between 3.4 and 7.7 a second, so I did not use those rounds.

The patches are kept in the repository, outside the build, for a retry once the two Qualcomm fixes still waiting are merged and llama.cpp itself fixes how that one calculation reads its input. Nothing has been sent to llama.cpp from my side.

## The details, for engineers

Everything above is the whole story. This section is the exact setup, for anyone who wants to repeat it or build on it.

- **Phone and driver.** OnePlus 13 (CPH2649, Android 16), Adreno 830, driver `V@0800.77`, which is newer than the 0.800.74 in [the original report](https://github.com/ggml-org/llama.cpp/issues/28635). ggml reports `int dot: 0 | matrix cores: none`.
- **Build.** llama.cpp at b12479, with Llama Bro's own patches 0001 to 0008. Three builds were compared: `vk-base` (that, with no changes), `vk-qc` (plus Qualcomm's three, `vk1` to `vk3`) and `vk-fix` (plus mine, `vk4`).
- **Qualcomm's fixes.**
  - [#30824](https://github.com/ggml-org/llama.cpp/pull/30824): RMS_NORM with a runtime loop count. Merged after the pin.
  - [#30826](https://github.com/ggml-org/llama.cpp/pull/30826): no subgroup arithmetic on Qualcomm's driver. Open and approved.
  - [#30821](https://github.com/ggml-org/llama.cpp/pull/30821): no 8-bit vector pack or unpack. Open.
- **The failure.** In `test-backend-ops -o MUL_MAT`, q4_K aborts at its first case when `mul_mat_vec_q4_k_f32_f32` pipeline creation returns `ErrorUnknown`, ending in an uncaught `vk::UnknownError`. The others (f16, q4_0, q8_0, q5_K, q6_K) abort after a few cases. After `vk1` to `vk3`, MUL_MAT passes for f16 (298), q4_0 (104), q8_0 (105), q5_K (85) and q6_K (63).
- **The q4_K bisection.** `mul_mat_vec_q4_k.comp`. Variants without the scale unpack, quant unpack, `smin` or `sx..sw`, and with 16-bit A loads, still fail. An empty body, or one that reads only A, compiles. A body that reads one `data_b_v4` element of B fails. Reading B as two `data_b_v2` loads, or four scalars, compiles. Then q4_K passes MUL_MAT 116/116 and MUL_MAT_ID 110/110. The same SPIR-V compiles with a workgroup size below 32, on Mesa/Turnip, and on an Adreno 840 with a newer driver.
- **Lost device.** Large matmuls run at about 115 to 145 GFLOPS (about 0.5 s for m=4096, n=512, k=14336). Upstream submits every 200 GFLOP, about 1.7 s here, and the driver returns `ErrorDeviceLost`. Llama 3.2 3B loses it on a 512-token batch. `-ub 128` works, and so does `-ub 512` with at most 4 nodes per submission. ggml counts only matmul FLOPs, and the gated delta net counts as none, so for Qwen3.5 4B a 20 GFLOP cap is not enough: at `-p 512`, 100 nodes per submission lose the device and 64 do not. Decode for 32 tokens: 13.26 t/s at 100 nodes, 13.16 at 16, 11.76 at 1. A prompt-sized FLASH_ATTN_EXT, 32 to 64 queries over 1 to 2K keys, fails 12 cases and then loses the device. A decode-sized one takes 0.35 ms.
- **Patch `vk4`.** The q4_K mat-vec reads B as two `vec2` loads, for every vendor. On Qualcomm's proprietary driver only: at most 20 GFLOP and 16 nodes per submission, and FLASH_ATTN_EXT reported unsupported, so llama.cpp's automatic setting runs attention as MUL_MAT and SOFT_MAX. Every other op a Llama or Qwen3.5 graph uses passes all its cases.
- **Speed method.** The server runs with `-c 4096 -np 1 -b 512 -ub 512 --load-mode none`, plus `-dev none` (CPU), `-dev GPUOpenCL -ngl 99` or `-dev Vulkan0 -ngl 99`. Each run times the wait for `/health`, then sends one 668-token prompt and asks for a 128-token greedy reply. The arms rotate within each round. Three rounds, phone at thermal status 1 to 2.
- **What the patch costs.** On a Qualcomm driver, flash attention is off, so a quantised V cache cannot be used there, and a forced `-fa on` runs attention on the CPU. Vulkan's memory figure is still too high: 19 203 MiB on a 15.1 GB phone.

The full steps, counts and scripts are in [the experiment's write-up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/vulkan-adreno/README.md), and the finding is [recorded here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f174). The decision to take Vulkan out of 1.0 is [recorded here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d31).
