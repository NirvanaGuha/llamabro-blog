---
sources:
  - BENCHMARKS.md#two-models-on-each-chip
  - BENCHMARKS.md#six-models-230m-to-4b
  - research/bench/results.json
  - research/bench/README.md#what-each-arm-asks
  - research/bench/README.md#rounds-and-cooling
  - docs/research/findings.md#f225
  - docs/research/findings.md#f224
derived:
  - { value: "9", from: "1701 / 184" }
  - { value: "36", from: "1701 / 47.4" }
  - { value: "27", from: "4517 / 166" }
  - { value: "3", from: "17.7 / 5.8" }
  - { value: "1.2", from: "2000 / 1701.4" }
  - { value: "42", from: "2000 / 47.4" }
  - { value: "7", from: "128 / 17.4" }
  - { value: "11", from: "128 / 12.0" }
  - { value: "6", from: "1703.1 - 1697.2" }
asides: []
---

## How to read this report

A phone has three parts that can run an AI model: the main processor (CPU), the graphics chip (GPU) and a chip built for AI (NPU). This report runs two open models, Qwen3.5 4B and LFM3-Omni 2B, on each of them, on one OnePlus 13, with [Llama Bro](/projects/llama-bro/), my project for running open models on Android. It is like LM Studio, but for a phone.

A model works in small pieces called tokens, roughly a word or part of one. Each test hands the model a document and asks it to summarise it. Reading is taking the document in: about 2,000 tokens, a few pages of text (2,000 for Qwen3.5 4B, 2,019 for LFM3-Omni 2B). Writing is producing the summary, up to 128 tokens. Both are given in tokens a second, and higher is faster. Loading is the wait, in seconds, before the model is ready to use.

Each test ran three times, each time starting the model from scratch, and each figure is the median: the middle one when the three are put in order.

These are the same measurements as the "after" side of [the before-and-after report](/benchmarks/the-same-phone-the-same-models-before-and-after-one-software-update/), which asks what one software update changed. This report asks something else: with the newer software, which part of the phone does each job fastest, and how much does each one vary from one try to the next.

## What the numbers say

**Reading is where the three differ most.** Qwen3.5 4B reads at 1,701 tokens a second on the AI chip, 184 on the graphics chip and 47.4 on the main processor. That is about 9 times the graphics chip and about 36 times the main processor. For this document it is the difference between about 1.2 seconds and about 42 seconds. LFM3-Omni 2B shows the same gap: 4,517 on the AI chip, 485 on the graphics chip and 166 on the main processor, about 27 times.

**Writing differs far less.** Qwen3.5 4B writes at 17.4 tokens a second on the AI chip, 14.1 on the graphics chip and 12.0 on the main processor. For LFM3-Omni 2B the three are 42.5, 35.0 and 34.4. On the AI chip, Qwen3.5 4B takes about 7 seconds to write a full summary, longer than it took to read the document. On the main processor it is about 11 seconds of writing after about 42 of reading.

**Loading is slowest on the graphics chip.** Qwen3.5 4B takes 5.8 seconds to load on the AI chip, 8.2 on the main processor and 17.7 on the graphics chip, about 3 times the AI chip. LFM3-Omni 2B takes 2.3, 2.9 and 10.0.

**The AI chip is also the steadiest.** Over the three tries, Qwen3.5 4B's reading on the AI chip stayed between 1,697.2 and 1,703.1 tokens a second. On the graphics chip it ranged from 140.5 to 187.1, and on the main processor from 42.6 to 59.0. LFM3-Omni 2B on the main processor varied most: its slowest reading was 72.7 tokens a second against a middle figure of 166, and its slowest writing 3.5 against 34.4. The records keep only the slowest and fastest of each figure, not which try they came from, and they do not say why. This is why each figure here is the middle of three and not a single try.

## What not to conclude

- **These numbers are not the six-model report's, and the software is not the reason.** [That report](/benchmarks/six-models-npu-gpu-cpu-oneplus-13/) gives Qwen3.5 4B on the AI chip 985 tokens a second for reading. Here it is 1,701. Both come from the same run, on the same day, with the same software. The six-model test gave the model a shorter document, 532 tokens, and timed it once. Timing it once does not explain a gap that size: here the AI chip's three tries were within 6 tokens a second of each other. The length of the document is the difference that remains, but the records do not test it on its own. Compare figures only within one report.
- **One phone is one phone.** Nothing here says how another phone, or another generation of chips, behaves.
- **The main processor's figures move with heat.** Before each test the phone waits until it has cooled, but the main processor warms up during the test itself. In a separate check with Qwen3.5 4B and one version of the software throughout, it read at 58.6 tokens a second in one round and 42.2 in the next ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f224)). Treat its 47.4 as roughly that, not exactly that.
- **This is two models.** A model built differently can break the pattern, so measure the file you plan to ship.

## The details, for engineers

The report is complete without this section. The run is `bench.sh speed` with three rounds at llama.cpp b12979, SDK `20345348`, OnePlus 13 (SM8750, Android 17), 2026-12-04. Each arm (`qwen-npu`, `qwen-gpu`, `qwen-cpu`, `lfm-npu`, `lfm-gpu`, `lfm-cpu`) loads a Q4_K_M model on one backend with a context of 8,192 tokens and no prompt cache, sends "Summarise the document above." after the document with thinking off and greedy sampling, and records llama-server's own prompt and reply timings. Every arm starts from a fresh process, the arm order reverses each round, and each arm waits for thermal status 1 or lower. The figures are medians; the [min, max] range of each is in `research/bench/results.json`.
