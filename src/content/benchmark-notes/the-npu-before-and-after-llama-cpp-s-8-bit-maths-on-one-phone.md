---
sources:
  - docs/research/findings.md#f225
  - docs/research/findings.md#f224
  - docs/research/findings.md#f219
  - docs/research/findings.md#f178
  - docs/decisions.md#d258
  - docs/release-notes.md#221-alpha
  - BENCHMARKS.md#every-number
derived:
  - { value: "1.8", from: "1701 / 934" }
  - { value: "1.9", from: "4517 / 2358" }
asides: []
---

## How to read this report

An AI model runs on a program, and the program gets updated. This report asks one question: when the program was updated, did the same models on the same phone get faster, and did anything get worse?

The phone is a OnePlus 13, running [Llama Bro](/projects/llama-bro/), my project for running open models on Android. The program is llama.cpp, a free, open-source program that does the work of running a model. I ran two models on each of the phone's three chips (CPU, GPU, and the NPU, the one built for AI) with an older version of llama.cpp, then with a newer one. One of the two models, LFM3-Omni 2B, can also answer out loud.

A model works in tokens, which are about a word or part of one. Reading is taking in your message and anything sent with it, such as a document. Writing is producing the reply. Both are in tokens a second, so a bigger number is faster. Load time is the wait after you pick a model.

## What changed

**The AI chip reads much faster.** Qwen3.5 4B reads a message of about 2,000 tokens at 1,701 tokens a second where it read 934, about 1.8 times as fast. LFM3-Omni 2B went from 2,358 to 4,517, about 1.9 times. In practice, a long document or a long chat history is taken in in roughly half the time.

**Writing on the AI chip is a little faster.** Qwen3.5 4B writes 17.4 tokens a second against 15.3, and LFM3-Omni 2B 42.5 against 36.3. Reading is where this update helps most.

**The GPU loads Qwen3.5 4B in less than half the time**: 17.7 seconds against 40.3. What caused that has not been worked out.

## What it cost

The new version does most of the AI chip's arithmetic with coarser numbers (8-bit whole numbers instead of 16-bit ones), which is faster and slightly less exact. To see how much less, I compared Qwen3.5 4B on the AI chip with the same model on the CPU, which does not take this shortcut. One measure is perplexity, a score for how well a model predicts a sample of text, where lower is better: it gets worse by 0.8%. Another is the next word: at each step the model picks its likeliest next word, and the new arithmetic picks the same word as the CPU 95 to 96% of the time, against 98% when the AI chip uses 16-bit numbers. The eight chat messages I tried all gave sensible replies, and where a reply first differed from the CPU's, the two words had been almost equally likely.

The model's voice paid for something else, a second change that keeps some of the numbers worked out along the way in 16 bits. LFM3-Omni 2B speaks at about 1.8 times real time, meaning it makes about 1.8 seconds of speech for every second it works. Without that change it speaks at about 2.0, so the change costs about 13%. I do not know why. Llama Bro keeps llama.cpp's settings as they are shipped: I chose that after seeing four settings side by side, with their speed, quality and speech numbers.

## What not to conclude

- The faster reading on the AI chip comes from new code by llama.cpp's engineers, used with their settings unchanged. What caused the other changes between the two versions has not been pinned down.
- The two columns are not the same kind of run. The before figures are one round; the after figures are the middle of three rounds, on a different day and a different build of Llama Bro.
- The CPU's reading looks slower, 47.4 tokens a second against 64.5, but that is most likely the phone, not the update. The CPU slows by up to a third as it heats up during a run, so a single round can catch it warm or cool. When I ran the new version and one from between the two on the CPU, taking turns, they were level. I did not run that test against the older version itself.
- I have not looked into the GPU's small changes in reading and writing.
- This is one phone and two models. I did not measure the quality cost on the GPU or CPU.
