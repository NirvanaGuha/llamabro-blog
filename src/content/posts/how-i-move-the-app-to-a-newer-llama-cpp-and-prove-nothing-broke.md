---
title: How I move the app onto a newer engine and check that nothing broke
description: Llama Bro is built on llama.cpp, a free program that runs the AI model. I moved it to two newer versions in eleven days, 500 changes in all. The 76 test requests both must answer alike, the changes of my own I could delete, what I did not re-measure, and one thing I found on the way.
pubDate: 2026-12-06
type: breakdown
tags: [methodology, llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f180
  - docs/research/findings.md#f218
  - docs/decisions.md#d137
  - docs/decisions.md#d256
  - docs/research/findings.md#f153
  - docs/research/findings.md#f162
  - sdk/native/patches/README.md
  - CONTRIBUTING.md#upgrading-llamacpp
  - docs/research/findings.md#f149
  - docs/decisions.md#d262
derived:
  - { value: "11", from: "30 - 23 + 4" }
  - { value: "500", from: "174 + 326" }
  - { value: "7", from: "6 + 1" }
  - { value: "4", from: "6 - 2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Under it sits llama.cpp, a free, open-source program that does the work of running a model. Llama.cpp is not mine and it never stands still. Every so often I move Llama Bro onto a newer version, to get their fixes and their speed.

That is the risky part of the job. A person who uses the app should notice nothing except that things got better. I moved twice in eleven days, onto the versions llama.cpp numbers b12653 and b12979. The first brought 174 separate changes by its developers, the second 326. This post is how I check that none of those 500 changes broke something I rely on, what I was able to delete from my own code afterwards, what I do not re-check, and one odd thing I found along the way.

## The short version

- I keep a list of 76 test requests. For each, I compare what the original llama.cpp answers with what the app answers. After both upgrades they matched on every one, on a Mac and on the phone's AI chip.
- Llama Bro carries a handful of small changes of its own to llama.cpp. At each upgrade I ask of every one whether the original has now done the same thing. Three were deleted that way, so the app now carries fewer changes than it did.
- I write down what I did not measure again. After the second upgrade that includes every speed.
- On the way I found that telling the model to use one particular tool does not make it use only that tool. The original behaves the same, so that is how this model is, and not a mistake in my code.

## Why a newer version is a risk

The new version is not something I wrote, and 174 or 326 changes are far more than I can read one by one. What I can do is ask the same questions of the old and the new version and see whether the answers change. If I have a long list of questions that cover what the app depends on, then any change that matters should show up as an answer that differs.

## The 76 requests

llama.cpp comes with a program called llama-server, which other programs can send questions to. Llama Bro does not run that server as it is. It builds the server's own code into the app. I explained that, and how I know the copy answers like the original, in [an earlier post](/blog/does-the-app-s-version-of-llama-server-answer-exactly-like-the-real-one/). The list works the same way: a set of requests, and a rule that the app must give the same answer as the original server to each one. I call it the contract.

After each move to a new version I run that list of 76 requests again. I send each request to the original llama-server, built from the new version, and to the app, then compare. Both the Mac and the phone's AI chip have to match.

After the first upgrade, with a model called Qwen3.5 4B and its picture-reading part, all 76 were identical. Llama 3.2 3B, a second model, matched 75 of 75, and a model made for audio matched 12 of 12. On the phone, a OnePlus 13, the AI chip matched on all 76 as well.

After the second upgrade the Mac and the phone's AI chip again matched on all 76.

The list is only one of the checks. The same script also runs the app's own unit tests, a test that loads a model on the phone, and a few saved copies of things the app produces, such as the text of its chat page. If one of those saved copies changes after an upgrade, that is a list of what llama.cpp changed that the app shows, and I read it before I accept the new copy.

### When the original changes its own answer

There was one result in the second upgrade that a weaker check would have hidden. Two tests that run a model on the phone's AI chip compared the app's reply with the original's reply, and both failed. The stored replies they compared against were from the first upgrade.

The test that decides who is right is to run the original server from the shell, with the same settings and the same requests, on the new version. It gave exactly the app's new replies. One of them: a story the model writes, limited to 16 pieces of words, now starts with "The fog rolled in off the Atlantic". (Pieces of words, called tokens, are what a model reads and writes in.)

So the app had not drifted. llama.cpp's own new version gives a different answer on the phone's AI chip, because the new version does the chip's arithmetic in a different way. I re-took the stored replies from the original at the new version. Whether the new answers are better or worse than the old ones I have not yet measured. That is a step of the upgrade I had not reached. The comparison cannot tell me an answer is good, only that the app and the original agree.

## Checking my own changes

Llama Bro changes llama.cpp's code in a few places. Each change is a patch, a small file that is applied to llama.cpp every time the app is built. The patches live in [one folder with one table](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md). For every patch the table says why it exists and, in a last column, a condition I call "drop when": the thing that would make the patch unnecessary, such as the original having fixed the same problem.

At every upgrade the first step is to read that column, patch by patch, and ask whether its condition is now true. A patch that no longer applies stops the build, so I find out about those. A patch that still applies but no longer does anything would not announce itself, which is why the checking is by condition and not by whether the build passes ([the steps I follow](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#upgrading-llamacpp)).

This is the full effect of the two upgrades on the patches:

```sketch
kind: bars
alt: The number of llama.cpp patches Llama Bro carried went from 7 before the first upgrade, to 6 after it on 23 November, to 4 after the second on 4 December.
unit: patches
caption: Patches Llama Bro applies to llama.cpp when it builds.
bars:
  - { label: Before the first upgrade, value: 7, tone: soft }
  - { label: After the first upgrade (23 November), value: 6, tone: soft }
  - { label: After the second upgrade (4 December), value: 4, tone: warm }
```

Later on 4 December I added one new patch, for an unrelated fault with a different model, whose fix has been proposed to llama.cpp but not yet accepted, so the table now lists five.

### The first upgrade removed one

I had a patch for a fault that showed up on the models of one family, the LFM3 models. When you carry on a conversation, a model can reuse what it has already read instead of reading it again, which saves time. On these models the original's reuse rule turned that down every time, so each new message made the model read at least the whole previous message again, and in a chat of short messages the whole conversation, from the beginning. With my patch, the fourth message of a test chat took 149 ms to read instead of 1,815 ms, on a Mac.

llama.cpp's developers then fixed the same fault themselves. Their fix applies a different rule in a different place, so I did not assume it was the same. The two rules agree for every model I ship, and the tests that fail without a fix passed without my patch. The patch is gone.

### The second upgrade removed two more

One patch let the phone's AI chip read long instructions faster when the model was set to guess ahead. In the new version, the code path the patch was written for is no longer taken. Llama.cpp now does the job with a different method that replays the guesses it kept. An earlier measurement on the phone, of a test version of that method before llama.cpp adopted it, found it faster than my patch; I have not timed it again in the new version. The patch still applied, and nothing complained, but it could no longer do anything. Deleting it was the right move even though the build never asked me to.

The other patch was about noise. While a model was loading on the AI chip, a library from the chip's maker wrote about 82,000 error lines to the phone's log in a few seconds, so many that the phone began dropping the app's own lines as well, including the one that says the model is loaded. My patch stopped that. The new version of llama.cpp now does the same thing itself.

## What I do not re-measure

An upgrade changes how fast the app runs as well as what it answers. Re-timing everything on the phone takes a long time, and I do not pretend it has been done.

After the first upgrade I had not re-measured the speed gain of one of my patches, nor the effect of several changes the original made to the code for the graphics chip and for the ordinary processor. After the second I wrote down that I had re-measured no speed at all, and that four things are still to do: the new settings the AI chip now starts with, how often the app checks the chip for finished work, guess-ahead mode on the AI chip, and guess-ahead on the graphics chip.

There is a speed number from the second upgrade, because one test needs it. In a speech test, where the app reads a passage aloud, it produced 19.12 s of audio in 11.45 s on the phone, which is 1.67 times faster than real time. The first upgrade measured 1.91. Each is one run, and I did not control the phone's temperature, so I do not call this a slowdown. A speed measured on one version does not carry over to the next until it is measured again. Writing the list down means anyone reading the record can see which of my claims are about the old version and which about the new.

## One thing found on the way: naming a tool does not force it

An app can give the model a set of tools, for example one that looks up the weather and one that gives the time, and the model can ask to use them. The app can also say which tool the model must use. That is a setting the SDK calls the tool choice, and it can mean "use any tool" or "use this one".

The new version of llama.cpp changed how it reads a named choice, as "a tool call is required, and only this tool". So I tested it. On the Mac, with Qwen3.5 4B at temperature 0, which removes the randomness, I asked "Tell me something about Cairo." and gave the model both tools:

- With thinking on, which is the model's default, neither "a tool is required" nor the named choice made a call. The model reasoned, then answered in plain prose.
- With thinking off, both settings made two calls, the weather and the time. Naming the weather tool did not narrow it to that one.

The app and the original gave the same replies (that was one of the 76 requests), so the app asks for what llama.cpp offers, and llama.cpp does not enforce it on this model. I changed the comment that documents the tool choice setting in the SDK. It said "Call this tool". It now says what the SDK asks for, and it points to the record of this test ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f218)).

I tested one model, one request and one phrase. A different model may follow the name. The lesson I take from it is a smaller one: the contract shows the app answers like the original, and a feature can equal the original and still not do what its name says.

## The details, for engineers

This section is for anyone who wants the build numbers and the exact conditions. The story above is complete without it.

- **The pins.** b12653 is `7d9b931df`, upstream's tag of 2026-11-23, 174 commits after b12479. b12979 is `c59af87cb`, the tag of 2026-12-04, 326 commits after b12653 ([the first decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d137), [the second](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d256)). I chose b12979 over b12977, the last tag before upstream split ggml-opencl by operation.
- **Patch 0004** (dropped at b12653). Upstream #32434 (`52975342f`) gives `server_prompt::get_reuse` an `n_swa_reuse` of 0 for recurrent and hybrid models, where 0004 passed 0 for memory that cannot be partly removed. The 0004 "drop when" named `get_reuse`'s threshold, which was unchanged: the fix sits at the call, so reading the condition literally would have kept the patch. The five `hybrid_swa_cache_*` native tests, which fail without the fix, pass without 0004 ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153)).
- **Patch 0001** (dropped at b12979): Hexagon's fast delta-net kernel only ran at K == 1, and the patch let it take longer batches with MTP. Every gated delta-net call now passes K = 1 (`src/models/delta-net-base.cpp:36`, `:268`), and with MTP Qwen3.5's delta-net replays the kept tokens instead (#31669, `src/llama-context.cpp:193-194`), It still applied; it could not take effect. On the phone, the open PR's head gave 847 t/s NPU prefill with MTP against 672 t/s with 0001's gate, measured before the PR merged and not re-measured at b12979 ([the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f149)).
- **Patch 0007** (dropped at b12979): `dspqueue_read` with a zero timeout logged an error for every empty poll, and a zero-timeout read now goes to `dspqueue_read_noblock` wherever the symbol loaded (`ggml-hexagon/htp-drv.cpp:190-191`). The patch no longer applies. The 82,000 lines came from `libcdsprpc` ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f162)).
- **Still carried**: 0002 (an ARM BF16 dot product, upstream #30432, still open), 0003 (a hook to stop a load, which the server still lacks), 0005 and 0008 (LFM3-Omni's speech). They apply unchanged at b12979. Patch 0009, upstream's open #30722 for Gemma 4's schema grammar with thinking off, was added the same day ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d262)).
- **The gate.** `sdk/scripts/check.sh` on the host, every step PASS: build, native, the contract, server-contract, tools-ui, cformat, hub-golden, api, quality, lint, jvm, e2e, aar and scripts. On the phone, `--device`: the device contract 76/76 identical on `HTP0`, every module's tests, acceptance full 30 of 31 (the 31st is a tolerated known failure), the cpu, gpu and noskel builds 5 of 5, and the three minified builds each load a model. The OnePlus 13's thermal status was 0 at the start.
- **NPU output change.** `GGML_HEXAGON_MM_SELECT=2` or `GGML_HEXAGON_OPLOWER=0` on its own brings b12653's story back, and `GGML_HEXAGON_FA_SELECT=2` does not. Hexagon 2.0's 8-bit matmul and f16 lowering are therefore what changed NPU greedy output. NPU polling is also new underneath `npuPolling = false`: upstream now polls up to 50 ms before blocking when `GGML_HEXAGON_OPPOLL` is unset, and b12653 blocked.
- **What the bridge copies is checked by a diff, not by the contract.** The code the bridge copies or ports (`server.cpp`'s `ex_wrapper` and `server_prepare_params`, the backend loader, `is_audio_file`) was compared between builds. At b12979 it was unchanged.
- **Tool choice.** Upstream's reading comes from #31564 (`common/chat.cpp`); the contract case is `x-12-tool-choice-named`, SAME, and `ToolChoice.Required` and `ToolChoice.Function` ask for what upstream offers.

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
