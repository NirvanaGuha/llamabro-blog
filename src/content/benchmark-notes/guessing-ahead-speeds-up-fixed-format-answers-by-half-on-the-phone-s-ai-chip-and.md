---
sources:
  - docs/research/findings.md#f68
  - docs/research/findings.md#f67
  - research/p2/mtp/README.md#method
  - research/p2/mtp/README.md#result
derived:
  - { value: "1.5", from: "21.7 / 14.4" }
asides: []
---

## How to read this report

A model writes its answer one small piece at a time, roughly a word or part of one, called a token. Normally each piece needs one full pass through the model. Guessing ahead is a way to skip some of that work. The model has a small extra part that guesses the next few pieces at once, and the main model checks all the guesses in a single pass. Every guess that is right saves a pass. Every guess that is wrong is thrown away, and the work for it was wasted. The setting is called MTP in the project's notes, short for multi-token prediction.

The phone is a OnePlus 13, running [Llama Bro](/projects/llama-bro/), my project for running open models on Android. The model is Qwen3.5 4B, a model of four billion numbers, in a compressed form (called Q4_K_M) that makes it small enough for a phone. I ran it on two of the phone's chips: the NPU, the one built for AI, and the CPU, the main chip. Each row of the report is one chip, writing one kind of text, with guessing off, guessing 3 pieces ahead and guessing 4 pieces ahead. The number to read is writing speed, in pieces a second, so bigger is faster.

Llama Bro is built on llama.cpp, the free, open-source program that does the work of running a model. I ran this test through the server program that comes with llama.cpp, on the phone, rather than through Llama Bro itself, because that is where the setting could be switched on. Each figure is the median of three rounds.

## What to look at

**On the NPU, the same trick helps one kind of text and hurts another.** Writing JSON, a rigid data format that apps use to pass information around, went from 14.4 pieces a second to 21.7 with 4 guesses ahead, about 1.5 times as fast. About 84 to 88% of the guesses were right, because JSON is so predictable. Writing ordinary prose went from 14.7 to 11.6, which is 21% slower, and only 32 to 44% of the guesses were right.

**On the CPU, being right does not pay.** Even with 85 to 88% of JSON guesses right, the CPU gained almost nothing: 9.5 to 10.2. For prose it was much worse, 9.6 down to 5.5. On the CPU, checking a batch of four pieces in one pass costs nearly as much as four ordinary passes, so the saving disappears.

**The NPU also reads the question more slowly.** With guessing loaded, it read a long prompt 5 to 13% more slowly, for example 842 to 736 pieces a second on the first request. The extra part has to read the prompt too.

## What not to conclude

- It is not "guessing ahead is good" or "guessing ahead is bad". It depends on what the model writes, and on the chip. For a chat app, whose answers are mostly prose, Llama Bro leaves it off. An app whose answers are mostly JSON, such as an assistant that hands its answers to other apps to act on, should switch it on for the NPU, with 4 guesses ahead.
- The table shows prose at the model's default settings and JSON with the greedy setting, which takes the likeliest next piece every time. The other two combinations I ran point the same way: prose with the greedy setting is still slower with guessing, and JSON with a little randomness on the NPU reaches 21.9.
- The phone's third chip that can run a model, the GPU (the graphics chip), is missing because guessing ahead crashed the program on it, in all five rounds of an earlier test, while the same test with guessing off ran cleanly. The crash is in llama.cpp's own code for the graphics chip, not in anything I wrote.
- One model, one phone, three rounds. On the NPU each setting varied by less than 1 piece a second between rounds, so those differences are real. The CPU's figures were noisier in an earlier run, so I would trust the NPU rows more.
- Llama.cpp's server cannot switch the setting per answer, so an app picks it once when it loads the model.
