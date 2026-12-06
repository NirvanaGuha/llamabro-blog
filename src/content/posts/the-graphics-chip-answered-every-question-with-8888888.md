---
title: The phone's graphics chip answered every question with 8888888
description: On one phone, asking an AI model a question on the graphics chip got a row of eights back, or nothing at all. It took six rounds of switching parts off to find the cause, which was one small calculation that the chip does wrong. Why only some models were hit, and why the app's safety net did not notice.
pubDate: 2026-12-06
type: breakdown
tags: [GPU, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f71
  - docs/research/findings.md#f75
  - research/pf/backend-sampling/opencl-check/bisect/results.md#answer
  - sdk/README.md#faster-chips
  - README.md#supported-hardware
  - docs/research/findings.md#f153
  - docs/research/findings.md#f80
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A phone has more than one chip that can do the work. The main chip is the CPU. The graphics chip, the GPU, is built to do many small calculations at once, which is what an AI model needs. Llama Bro can use both, and a third chip built for AI, which this post comes back to near the end.

On my OnePlus 13, whose graphics chip is called the Adreno 830, I asked a model a simple question and made it run on the graphics chip. The answer was "8888888", and it carried on like that. Another model, Gemma 3, gave me an empty answer. Asked the same question, the main chip answered both models correctly.

This post is about finding out why. The cause was one small calculation on the graphics chip that comes out wrong for some inputs, and it took six rounds of switching things off to pin it down.

## The short version

- On one phone, the graphics chip gave a row of eights, or nothing, as the answer to every question for two models. The main chip answered the same questions correctly.
- The cause was one calculation that the graphics chip gets wrong, but only when it is given a small batch to work on: two to four pieces of words at a time. (A model reads and writes in small pieces, roughly a word or part of one each.)
- Only some models send the chip a batch of that size, which is why a third model I tried was fine.
- Turning that one calculation off fixed both models. The cost in speed is not measured yet.
- The app's safety net, which moves to another chip when one fails, could not help. The graphics chip did not fail. It worked, and gave wrong answers.

## What it looked like

I asked Qwen3.5 4B, an open AI model with about four billion numbers in it, a question. On the phone's main chip it answered correctly. On the graphics chip it answered "8888888" and kept going. Whether the question was 19 pieces of words long or about two thousand, the same eights came back ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f71)).

With a different setting I got a different kind of nonsense: "otareotare" over and over. So the chip was not just stuck on one character. It was wrong in several ways.

Llama 3.2 3B, a different model of about the same size, answered correctly on the graphics chip. That was the first clue. The chip was not simply broken. Something about Qwen3.5 set it off.

## Why I did not catch it sooner

I had already tested the graphics chip, twice, and both tests passed. This is the embarrassing part.

Those tests asked whether the chip gave the same answer each time. It did. A chip that says "8888888" every single time is perfectly consistent, so the tests passed. They checked that the answers repeated, not that the answers made sense.

The SDK is the part of Llama Bro that a developer puts inside their own app. Its own test for this had the same flaw: it compared two answers with each other, and it passed. That test now asks the model to finish "The capital of France is" and requires the word "Paris" from the graphics chip, and the same from the main chip ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f75)).

## Six rounds of switching things off

When something is wrong somewhere in a big program, you can find it by switching parts off, one group at a time, and watching whether the fault goes away. Engineers call that bisecting. Each round makes the search area smaller. Mine ran on the same phone, with the same short question, and asked for the most likely next word every time, so the same question always gave the same answer.

1. **Round 1.** I tried the original llama.cpp, the free, open-source program that Llama Bro is built on, with none of my changes. Same eights, so my own changes were not the cause. Qwen3.5 has some parts that Llama does not, and those looked guilty. I sent every one of them to the main chip. Still eights.
2. **Round 2.** I sent all of the multiplication to the main chip, and the answer came back as a normal sentence. So the fault was in how the graphics chip does multiplication of big grids of numbers. No single group of numbers in the model was to blame, though.
3. **Round 3.** I kept some groups on the main chip and tried others on the graphics chip. Each arrangement gave a different kind of nonsense, so several groups were affected.
4. **Round 4.** I put only one kind of group at a time on the graphics chip. Several of them broke it, and one kept working.
5. **Round 5.** A model's numbers are stored compressed, each one in fewer bits, and there is more than one way to do it. The groups that broke it shared one: they were stored in the form called Q4_K. The groups stored in the other two forms in this model, Q5_K and Q6_K, were fine. I wrote about [what that compression means](/blog/how-big-is-a-q4-k-m-file/) before.
6. **Round 6.** The graphics chip has more than one way to multiply Q4_K numbers. I switched off the one used for reading a long message, and the eights stayed. That one was innocent.

By then the fault was down to one calculation for one kind of number. The next step was to stop testing a whole model and test only that calculation, over and over.

## The test that named it

llama.cpp comes with a test program that runs one calculation on the graphics chip and on the main chip, and compares the two results. I gave it the multiplication shapes that Qwen3.5 and Llama use, in 240 cases: each shape in each of the three compressed forms, at batch sizes of 1, 2, 3, 4, 8, 19, 64 and 512 pieces of words at a time.

The graphics chip passed 210 and failed 30. The failures were not scattered. They were exactly the Q4_K cases with a batch of 2, 3 or 4. A batch of 1, 8, 19, 64 or 512 passed. Every case in the other compressed forms passed. The shapes Llama uses failed too, when given a batch of 2 to 4.

```sketch
kind: stack
alt: Of 240 test calculations on the phone's graphics chip, 210 gave the right result and 30 gave a wrong one.
caption: Test calculations run on the OnePlus 13's graphics chip, compared with the main chip. The 30 failures were the Q4_K cases with a batch of 2 to 4.
unit: cases
parts:
  - { label: Right result, value: 210, tone: soft }
  - { label: Wrong result, value: 30, tone: warm }
```

A small program that a graphics chip runs to do one kind of calculation is called a kernel. The one at fault was added to llama.cpp on 19 October 2026. llama.cpp uses it only for a batch of 2 to 4 pieces of words, and only on this family of graphics chips. llama.cpp has its own setting that turns it off. With that switch set, the same 240 cases all passed.

## Why Qwen3.5 and Gemma 3 were hit and Llama was not

The fault only appears with a batch of 2 to 4. Why would a model ever send one?

When the part of llama.cpp that Llama Bro runs reads your message, it sends it to the chip in big pieces. For some models it does something extra. It saves a checkpoint, a copy of the model's working state at that point, so that when the next message comes it can start from there instead of reading the whole conversation again ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153)). To do that it sends the last 4 pieces of the message on their own. Qwen3.5 and Gemma 3 are built in a way that makes the server do this. Llama 3.2 is not, so for a plain question its batches are always one piece at a time (when it writes) or the whole message at once (when it reads).

So for Qwen3.5 and Gemma 3, every Q4_K multiplication in that last batch of 4 came out wrong. The very first word was wrong, and the model's working state carried the error into everything after it.

The same fault would catch any Q4_K model that uses speculative decoding. That is a speed-up where the model guesses a few words ahead and checks them in one go, and each check is a batch of 2 to 4. In practice that speed-up does not run on this graphics chip at all: it stops llama.cpp outright there, for a separate reason, so Llama Bro never uses the graphics chip when it is turned on ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f80)).

## The fix, and what it costs

With the one calculation switched off, Qwen3.5 on the graphics chip answered "The sea is a vast, ever-shifting expanse of blue…". Its answer to a long prompt matched the main chip's answer word for word. Gemma 3 went from an empty answer to a correct one. Llama did not change.

I decided to use the switch rather than change llama.cpp. The SDK sets it before it loads the graphics chip's support. That uses a setting the project already provides, so there is no change of my own to carry from one llama.cpp version to the next. The plain cost is that those batches of 2 to 4 now take a slower route. I have not measured how much slower.

Two other ways were on the table. One was a patch that turns the calculation off only on this phone's exact graphics software. That is narrower, but it is code to carry. The other was keeping the graphics chip away from these models, which is too coarse, because the fault is in the calculation and not in the model. It would also have left speculative decoding on Llama exposed.

When I looked, on 6 November 2026, nobody had reported it to the llama.cpp project, and no later change there touched that code. The option I chose also includes a report to llama.cpp's developers with the test program's cases, and dropping my setting once a fixed version of llama.cpp passes them.

## Why the safety net did not help

Llama Bro tries the chips in order: the AI chip first, then the graphics chip, then the main chip. If one fails to load, it skips to the next.

```sketch
kind: flow
alt: The SDK tries the AI chip first, then the graphics chip, then the main chip, moving on only when one fails to load.
steps:
  - { label: AI chip, note: tried first, tone: warm }
  - { label: Graphics chip, note: "loaded fine, answered wrongly" }
  - { label: Main chip }
```

That helps when a chip is broken. It does nothing when a chip is wrong. The graphics chip loaded the model without a complaint and produced an answer quickly. Nothing failed, so nothing was skipped. On a phone with no AI chip, the graphics chip would be the first one tried, and before the fix it would have handed these two models eights.

That is why the project's README says it plainly: on a chip I have not tested, the fallback does not catch wrong output, so test your target phones or pin them to the main chip ([the supported-hardware note](https://github.com/whyisitworking/llama-bro#supported-hardware)).

## What was tested and what was not

One phone. The OnePlus 13 is the only one I tested. Its graphics chip is the Adreno 830, running its maker's graphics software at a particular version. I do not know whether other Adreno chips, or other versions on the same chip, do the same thing. I tested three models: Qwen3.5 4B, Gemma 3 4B and Llama 3.2 3B. The fix was checked on all three, with answers read by me, not only compared with each other.

## The details, for engineers

The story above is complete without this section. These are the exact figures.

- **Where.** OnePlus 13, Adreno 830, driver 0800.77, compiler E031.47.18.56. llama.cpp build b12052. The delta-net patch is not involved: the unpatched build gives the same `8888…`.
- **The kernel.** `kernel_gemm_coopk_q4_k_q8_1_dp4a`, a cooperative-K DP4A matrix multiplication for Q4_K weights, added to ggml-opencl in ggml-org/llama.cpp#30741. `ggml_cl_coopk_dp4a_narrow_on` turns it on when a multiplication has `ne1 >= 2 && ne1 <= 4` activation rows, on Adreno A8X and X2E unless the compiler is E17.
- **The switch.** `GGML_OPENCL_COOPK_DP4A=0`. The SDK's `OpenClInstaller` sets it. Turning off only the next kernels in line (`GGML_OPENCL_COOPK_Q4_K_BIN=0` and `GGML_OPENCL_Q4_K_BIN_DP4A=0`) did not help: the n = 2 to 4 failures stayed.
- **The test.** `test-backend-ops`, OpenCL against the CPU, with extra Q4_K, Q5_K and Q6_K by F32 cases in Qwen3.5's and Llama's shapes, at n = 1, 2, 3, 4, 8, 19, 64 and 512. Default: 210 of 240 pass. The 30 failures are every Q4_K case at n = 2, 3 and 4, with NMSE from 0.63 to 0.98. With the switch: 240 of 240.
- **The checkpoint batch.** `tools/server/server-context.cpp`, "process the last few tokens of the prompt separately", with offsets `{4 + n_ubatch, 4}`. It applies to models with recurrent state, as in Qwen3.5, and to models with sliding-window attention, as in Gemma 3.
- **Ruled out.** The delta-net patch. The gated delta net, the SSM conv and every other op only Qwen3.5 has, all moved to the CPU, still `8888…`. Fusion. The tiled GEMVs. The prefill GEMM. Overflow of the Q8_1 block sums to half precision: the largest block sum was 149 for Qwen3.5 and 630 for Llama, far below the limit.
- **What the replies were.** With backend sampling on, Qwen3.5 gave `otareotare…`. In the bisection, groups on the GPU gave `3`, `nih`, `back`, `pare` and half-coherent text. Gemma 3 4B gave an empty string by default and "The vast, restless sea stretches out to the horizon, a mesmerizing blend of blue and green." with the switch.
- **The SDK's device test.** `DeviceChoiceDeviceTest#onlyGpuLoadsAndIsDeterministic` passed with `Only(Gpu)` answering `"8888888888888888"`, because it only compared two replies. It is now `onlyGpuLoadsAnswersRightAndIsDeterministic` and also needs "Paris" from "The capital of France is": without the fix it gets `"88888888"`.
- **Why speculative decoding is exposed.** It verifies 2 to 4 tokens per step, so any Q4_K model takes the same kernel.
- **Upstream.** `gemm_coopk_q4_k_q8_1_dp4a.cl` has one commit upstream, and none of the seven ggml-opencl commits after b12052 touches it. I found no issue, searching "coopk" and "opencl qwen3.5 garbage".

If you ship the graphics backend, the SDK's guide has the setting for pinning a phone to one chip:

```kotlin
llama.loadModel(ModelSource.file(path)) {
    devicePolicy = DevicePolicy.Only(DeviceKind.Gpu)   // or Prefer(…); Only throws DeviceUnavailable instead
}
```

The code, and the scripts that ran each round, are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the whole write-up of the bisection is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/pf/backend-sampling/opencl-check/bisect/results.md#answer).
