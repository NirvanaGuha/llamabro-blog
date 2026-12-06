---
title: One reply in thirty-four went off course, and I could not make it happen again
description: Once, on my phone, a faster way of running an AI model gave a different answer to the same question. I ran the test 28 more times and it never did it again. What I tried, what I ruled out, why I left the question open, and how I would handle a fault like this in a team.
pubDate: 2026-12-06
type: breakdown
tags: [NPU, methodology, testing]
draft: true
sources:
  - docs/research/findings.md#f95
  - docs/research/findings.md#f98
  - docs/research/findings.md#f99
  - docs/research/findings.md#f73
  - research/p3/f95-dflash-repeat/README.md#method
  - research/p3/f95-dflash-repeat/README.md#result
derived:
  - { value: "34", from: "6 + 28" }
  - { value: "33", from: "6 + 28 - 1" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. One thing it can do is switch on a faster way of writing an answer, where a second, smaller model guesses ahead and the main model checks the guesses. This post is about one test of that mode, in which the answer came out different from the reference answer, once, and then never again.

I still do not know why. I could not make it happen a second time, and I did not want to close the question with a guess. This is how the search went, and what I think a team should do with a fault like this.

## The short version

- The test asks a model the same question, set up so that it must give the same answer every time. Out of the 34 answers I collected in the end, one was different. The other 33 were identical to the reference, letter for letter.
- The odd one came out on the first run after I reinstalled the test app on the phone. Everything after the point where it went wrong was different too.
- I ran the same test again in a different program, and again in the app after fresh installs, 28 times in all. It did not go wrong again.
- I have three guesses at the cause and have tested none of them. So the honest status is open: it happened once, and I cannot say why.
- A bug you cannot reproduce still deserves a plan: write down what you checked, what you did not check, and what to keep if it comes back.

## What the faster mode is

A model writes its answer in small pieces, each roughly a word or part of one. These are called tokens. Normally it writes them one at a time, and each takes a full round of the model's work.

The faster mode is called DFlash. A small second model, the draft, guesses the next several pieces. The main model then checks all the guesses in one round and keeps the right ones. Because every guess is checked, the answer should be the one the main model would have written on its own. The guessing only changes how quickly it gets there. That is the claim this test is meant to hold to.

It pays off on one kind of answer. On my OnePlus 13, with a model called Qwen3.5 4B running on the phone's AI chip, a tidy structured reply (a list in a format called JSON) came out at 32.6 to 36.0 pieces a second with DFlash, against 14.6 to 14.9 with it off. On ordinary prose it was slower than off, and it needs extra memory ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f73)).

## What "the same answer" means

A model makes some of its choices at random, so asking twice normally gives two different answers. You can turn that off. With the randomness set to zero, the model always takes its single most likely next piece, and a fixed starting number, called a seed, does the rest. After that the same question should give the same answer every time, and a program can compare two answers character by character.

So the test is simple. It gives the model a long piece of project text and asks for a list of every backend it mentions, as JSON. It runs on the phone's AI chip with DFlash on. It compares the reply with a reference reply, recorded earlier with the original llama.cpp, the free, open-source program Llama Bro is built on. If one character differs, the test fails.

## The one run that failed

I ran this test six times in a row. Five matched the reference. The first did not, and it was the one right after I had reinstalled the test app.

The reply went off at a single point. Where the reference had a short note pointing to another file, the phone's reply had a line of build instructions, and from there to the end of the reply every piece was different. Each of the next five runs matched the reference letter for letter ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f95)). Earlier runs, including four full runs of the project's own check script, had all matched too.

What did I take from that? Not much. Greedy answers from this mode are usually the same and not always. It did not stop the work I was doing, because the guessing only decides which pieces get tried. What gets accepted is still decided by the main model. So a different answer points at the phone's chip doing its sums slightly differently, rather than at a mistake in my code. That was a hypothesis, not a finding, and the next two tests do not support it.

## Trying to make it happen again

**Test one: the original program.** I took the original llama.cpp's server and ran it on the phone, in the same mode, with the same question and the same settings. I started it fresh 8 times and asked 3 times each, 24 answers in all. Every one matched the reference, character for character. Each ran at 31.8 to 32.8 pieces a second when writing ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f98)).

That test has a gap, and I wrote it down. The original program runs from the phone's command line. It is not Llama Bro's app, so there is no fresh install before the first run, which is the situation the odd answer came from.

**Test two: the app, after fresh installs.** To cover the gap I wrote a script that did the whole thing four times. Before each run it removed the test app, copied the model files to the phone, and let the build tool install the app again. So each run was the first after an install, as the odd one had been. All four matched the reference letter for letter ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f99)).

Add the two together and it is 28 more runs with no difference. With the first six, that is the 34 in the title.

```sketch
kind: stack
alt: Of 34 test answers, 33 matched the reference and 1 differed.
caption: Answers to the same fixed question on a OnePlus 13, from three test setups. The one that differed was the first run after a reinstall.
unit: of 34
parts:
  - { label: Matched, value: 33, tone: soft }
  - { label: Differed, value: 1, tone: warm }
```

Two notes on the counting. First, the 34 come from three different setups, so it is not one clean experiment of 34 identical tries. Second, I threw away two attempts along the way, and said so in the records. One launch overlapped a second copy of my script on the same phone, and its output was garbled. In another attempt the build tool never started, so the results it printed were old files from an earlier run. I fixed the script to clear old results before each run.

## What I did not conclude

When a bug will not repeat, the easy move is to pick the most likely cause and call it fixed. I did not, for two reasons.

The first is that my first hypothesis lost. If the phone's chip were doing its sums slightly differently in this mode, the original program should have shown it too, and in 24 answers it did not. That does not prove the chip is innocent. It only means the chip is no longer the obvious answer.

The second is that I have three guesses and no test of any of them:

- **The first build of the chip's working plan after an install.** The odd run was the first after an install, so this is the build that had just happened.
- **A helper model loaded earlier in the same run.** In the six runs, the test first tried an automatic loading step, with and without the draft, before the real one. In the earlier runs that all matched, that automatic step had refused to load the draft, so the real load was the first time the draft was loaded in that run.
- **A near-tie.** The draft's guesses are accepted or refused by a check on numbers, and a very close call there could tip either way.

The fresh installs in the second test did not bring the difference back, which makes the first guess less likely, though I have not tested it by itself. The next test I wrote down is to repeat the app's test right after reinstalling, with and without that earlier automatic loading step. Until it runs, the status is open. It did not block the work it came up in, because the test passes, and the records say so.

## What a team could do with a fault like this

This section is opinion, and it follows from what I did above, not from a measurement.

1. **Write the odd result down while it is fresh.** The record of the single run carries the exact reply and the log lines. Without them, later runs have nothing to be compared to.
2. **Say how often it happened, out of how many.** "Once in six" and "once in thirty-four" are different statements, and both are true here. The second is the better estimate of how rare it is, with the three setups caveat.
3. **Try to reproduce it where you can.** Reproduce in the same setup, then in a simpler one. Here the simpler setup (the original program) came back clean, which is itself information.
4. **List what your tests did not cover.** The original-program test did not include a fresh install. Say so, then build the test that does.
5. **Do not close it with a guess, and do not ignore it either.** Keep it as an open question with named candidates and a next test.
6. **Say what to keep if it comes back.** If the test fails again, keep that run's result file and the phone's log, and compare them with the first. Without them, a second sighting adds almost nothing.

## The details, for engineers

The story above is complete without this section. These are the exact settings and figures.

- **The phone and model.** OnePlus 13, running on the NPU (Hexagon v79), Qwen3.5 4B, with the DFlash draft (`Qwen3.5-4B-DFlash-Q8_0.gguf`).
- **The settings.** `ContextSize.Fixed(8192)`, `Speculative.DFlash()`, seed 42, temperature 0. Upstream's flags were `-dev HTP0 -ngl 99 -c 8192 -np 1 -b 512 -ub 512 --cache-ram 1024 --ctx-checkpoints 8 --load-mode none --fit off -md Qwen3.5-4B-DFlash-Q8_0.gguf --spec-type draft-dflash --spec-draft-n-max 15 -fa on`, with `cache_prompt` false and thinking off.
- **The test.** `DflashDeviceTest`, which asserts that the reply equals upstream's. The prompt is the first 2,048 tokens of a project text, with a request to list every backend as a JSON array.
- **The odd run.** It differed at one token: `"cmake_flag": "-DGGML_BLAS=ON -DGGML_BLAS_VENDOR=BLIS"` where upstream had `"[See BLIS.md"`. The five runs after it matched, with `draft_n` 435 and 32.6 to 33.2 tokens a second.
- **Upstream run.** `llama-server` build b12052, 8 fresh starts, 3 asks each. Every ask: `draft_n` 435, 225 accepted, 31.8 to 32.8 tokens a second writing, 565 to 604 reading. The phone's thermal status was 2 to 3. The script waits for status 2 or lower before a load, and does not start one at status 3 or higher.
- **SDK runs.** Four trials, each after `uninstall`, a fresh push of the model files and a Gradle install of the test app. All passed, with `draft_n` 435, 32.7 to 33.5 tokens a second writing, and `MemAvailable` of 6.9 to 8.1 GB before the load and 1.3 to 1.5 GB after the reply.
- **A separate, repeatable difference.** Replies with any drafter on differ from replies with it off at the same two places on the NPU, every time, and DFlash's replies are identical to those of another drafter, MTP. That comes from how the main model checks guesses in batches, not from the draft ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f73)). It is not the one-off in this post.
- **Kept and not kept.** The four SDK logs and result files are in the repo. The upstream run's output and replies were not kept, nor was the reference reply, so that script cannot be re-run without regenerating it ([the experiment's notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p3/f95-dflash-repeat/README.md)).

DFlash ships as an opt-in, not a default ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d41)). The code and all of these scripts are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
