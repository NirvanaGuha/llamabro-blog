---
sources:
  - docs/research/findings.md#f7
  - docs/research/findings.md#f8
  - docs/research/findings.md#f6
  - research/p0/results/session1.md#t3-detail-npu-median-min-max-mtp-off-n4-rounds-mtp-on-n3
  - research/p0/results/session2.md#test-a-delta-net-patch
  - docs/decisions.md#d80
derived:
  - { value: "1.5", from: "564 / 388" }
  - { value: "0.9", from: "564 / 604" }
  - { value: "24", from: "9883 / 416" }
  - { value: "15", from: "9883 / 678" }
  - { value: "23", from: "(34.0 / 27.7 - 1) * 100" }
  - { value: "40", from: "(34.1 / 24.4 - 1) * 100" }
  - { value: "17", from: "(29.3 / 25.1 - 1) * 100" }
  - { value: "18", from: "(30.3 / 25.6 - 1) * 100" }
asides: ["3.5", "13"]
---

## How to read this report

This phone has three chips that can run an AI model. The NPU is the one built for AI, and the CPU is the general-purpose one. I ran one model, Qwen3.5 4B, on a OnePlus 13 through llama.cpp, the free, open-source program that does the work of running it. [Llama Bro](/projects/llama-bro/), my project for running open models on Android, is built on it.

The model works in tokens, small pieces of words, roughly a word or part of one. It does two things with them. Reading is taking in your question, and writing is producing the answer. Both are counted in tokens a second, so a bigger number is faster. A long question is mostly reading, so reading speed decides how long you wait before the answer starts.

Drafting is a speed-up for writing: the model guesses a few words ahead and checks the guesses together. The patch was a small change I made to llama.cpp's code to win back the reading speed that drafting cost. I have since replaced it with a simpler change, as the last section says.

The table has two parts. The AI-chip rows are the original llama.cpp only, with drafting off and on, from my first session. The CPU rows compare the original with the patched build, from my second session, one row per round. The patched build has no AI-chip rows because I measured its reading speed there but not its writing speed, only the change in it. Its reading figures are in the text below.

## What to look at

**Drafting nearly halved reading on the AI chip.** With drafting off, the original llama.cpp read a 564-token question at 724 tokens a second. With drafting on, it read at 377. The cause, in my notes, is that the chip's fast way of reading only works when each step deals with one token, and drafting makes each step deal with four: the next token and three guesses after it.

**The patch brought most of it back.** It read the first part of each question the fast way. With drafting on, the AI chip read 56%, 69% and 63% faster at 564, 2,368 and 9,883 tokens, in three rounds that ran the two builds by turns. For the shortest question the middle figures of the three rounds were 388 tokens a second for the original against 604 with the patch, or about 1.5 seconds of reading against about 0.9. For the longest they were 416 against 678, or about 24 seconds against about 15.

**With drafting off, nothing changed.** The patch's reading speed on the AI chip stayed between 1.7% slower and 2.3% faster than the original's, which is within the normal run-to-run spread.

**The CPU gained too, by more in one round than the other.** At 564 tokens the patched build read at 34.0 and 34.1 tokens a second in the two rounds, against the original's 27.7 and 24.4: 23% and 40% faster. At 2,368 tokens it read at 29.3 and 30.3 against 25.1 and 25.6: 17% and 18% faster. My notes sum these up as +38% and +18%, but the first of those does not match its own rounds, so read the rounds in the table.

**The answers stayed as close as before.** For each token it picks, the model gives a score for how sure it is. Over 19 test questions, 16 got the same answer, token for token, with and without the patch, and in 95% of cases the score moved by 0.038 or less. Switching drafting on and off in the original llama.cpp, which makes it read a different way, moved the same score by 0.041 or less in 95% of cases, and also left 16 of the 19 answers the same.

## What not to conclude

- This is one phone, one model and one build of llama.cpp. The speeds are not comparable with the [six-model report](/benchmarks/six-models-npu-gpu-cpu-oneplus-13/), which was measured through Llama Bro and timed once.
- The phone slows down after about four minutes of steady work on the AI chip, so only figures from the same round are comparable with each other. The two sessions here are separate: compare the AI-chip rows with each other and the CPU rows with each other, not across.
- The patch's writing speed on the AI chip is not in the table because it was not measured. I measured only the change, which was between a 2.6% loss and an 8.0% gain.
- I no longer ship this patch. I replaced it with a one-line change to the check that decides when the AI chip may use its fast way of reading. That change measured as fast, and its answers drifted less from the original's. The figures above show the problem the patch was written for, not what Llama Bro ships now.
