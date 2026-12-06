---
title: Can an ordinary app use the AI chip in a phone?
description: Phones carry a chip built for AI, but it is not clear a normal app is allowed to use it. I tested a plain app on a OnePlus 13. It ran a whole AI model on that chip and gave the same answer, word for word, as a test run from a computer.
pubDate: 2026-12-06
type: breakdown
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f36
  - docs/research/findings.md#f19
  - docs/research/findings.md#f34
  - research/p2/htp-probe/README.md#result
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A phone has several chips that can do the work, and one of them was built for exactly this. This post is about whether an ordinary app, the kind you install from a store, is allowed to use it.

It was a real risk. The phone could have said no, and then the chip built for AI would have been closed to anyone shipping an app. It did not say no. A plain app ran a whole AI model on that chip, and the answer it gave was identical, character for character, to the answer from a test run from a computer.

## The short version

- Phones have a chip made for AI. It is called an NPU, and I call it the AI chip.
- To use that chip, an app has to hand it a small helper program that runs on the chip itself. The helper has no approval stamp, called a signature, that the phone recognises. A phone is free to refuse to run an unsigned helper for an app. I did not know whether mine would.
- On a OnePlus 13, it did not refuse. The app copies the helper into its own private folder, tells the phone where it is, and the AI chip starts it.
- The whole model then ran on the AI chip, and its answer matched, character for character, the answer from a developer's test run.
- I tested one phone and one chip generation. Another phone could still refuse.

## Why this was a question at all

A phone has three chips that can run an AI model. The CPU is the general-purpose one that runs everything. The GPU is the graphics chip. The NPU is the one built for AI work. Llama Bro uses a free, open-source program called llama.cpp, which does the work of running the model, and llama.cpp can use all three.

The AI chip is the awkward one. It does not run ordinary app code. The app has to hand it a helper program written for the chip, and a request goes through a part of Qualcomm's phone software called FastRPC to start it. The helper that llama.cpp uses is unsigned: it carries no approval stamp that the phone recognises. I read llama.cpp's build files and its code, and the helper is always requested as unsigned. If a phone refuses unsigned helpers to apps, there is no way round it short of getting the helper signed ([the finding on what each part needs](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f34)).

Before this test, I had only seen it work from a shell. A shell is a text window on a computer connected to the phone, where a developer types commands that the phone runs with more powers than an app has. A model is built in stages called layers, and an answer is made by passing through them in turn. From the shell, all 34 layers of the model, 2.86 GB in all, ran on the AI chip ([the finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f19)).

An app is not a shell. It runs with fewer powers, in its own sealed folder. Whether the AI chip would accept an unsigned helper from there was the first thing I had to learn, because the whole plan for putting the chip inside an app depended on it. I had planned fallbacks in case the answer was no.

## What I tried

I built a throwaway test app. It was never released. It has one job:

1. Copy the helper program out of the app's own package into a folder only that app can see.
2. Tell the phone to look for helpers in that folder, before anything else touches the model.
3. Start llama.cpp inside the app, and ask the model for a short reply.

The model was Qwen3.5 4B, compressed so that it takes less space, on a OnePlus 13. The 4B means it is made of about four billion numbers. The OnePlus 13 runs Android 16, on a Qualcomm chip ([the test's write-up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p2/htp-probe/README.md#result)).

I built it two ways. One is a debug build, the kind a developer makes, which lets a computer look inside the app. The other is a release build, which is what a user would install, with that looking-inside switched off. The second matters more. A phone might trust a developer's test build and refuse a real one.

## What happened

It worked in both builds.

The phone keeps a running log of what it does, and it showed the helper being opened from the app's own folder. The AI chip then started a new, separate working space for the helper, set up under the app's own user. The model loaded with all 34 of 34 layers on the AI chip, and the working notes the model keeps while it writes an answer lived there too.

```sketch
kind: flow
alt: The app copies the helper into its private folder, tells the phone where it is, and the AI chip starts the helper and runs all 34 layers of the model.
steps:
  - { label: The app copies the helper, note: into its own private folder }
  - { label: The app tells the phone, note: where to look for the helper }
  - { label: The AI chip starts the helper, note: "unsigned, for this app only", tone: warm }
  - { label: All 34 of 34 layers run, note: on the AI chip }
```

Then I asked for a 16-token reply. A token is the small piece a model works in, roughly a word or part of one. The reply was the same in three runs: the shell, the debug build and the release build. It was identical to the character. It was not a useful answer, only a short one, because the point was to prove the two routes do the same thing.

I also timed it, once each. Writing a reply ran at 15.2 tokens a second in the debug build and 16.5 in the release build, against 16.1 from the shell. Reading the question ran at 42.5 and 43.4, against 48.1 from the shell. These are single runs, so the small differences are not something to read much into. Reading was a little slower in the app. My notes do not say why.

```sketch
kind: bars
alt: Writing a reply ran at 16.5 tokens a second in the release app and 16.1 from the shell.
caption: Qwen3.5 4B on the OnePlus 13's AI chip. One run each.
unit: tokens a second
bars:
  - { label: From the shell, value: 16.1, tone: soft }
  - { label: In the release app, value: 16.5, tone: warm }
```

None of the fallbacks I had planned were needed.

## What this does not show

I tested one phone, with one generation of the AI chip. The helper is built for each generation, and I only tried the one in this phone. Another maker's phone could refuse an unsigned helper to an app, and I have no way to know until someone tries. If that happens, the plan is that the app says why it could not use the chip and carries on with the CPU. That is the design; this post does not test it.

Two lines in the log looked like errors, and are harmless. One is the phone looking for the helper in a subfolder first, finding nothing, and then finding it in the folder itself. The other appears in the shell run as well.

The test also needed some packaging: the app has to declare, in the file that lists what it needs from the phone, that it uses the phone's own code for talking to the AI chip, and the model file must be readable by the app. A file I copied across from a computer was not, until I changed its permissions.

The decision that followed: Llama Bro carries the helpers inside the app, copies them out at start-up, and sets that one path before the model loads. Whether your phone allows it is a question I can only answer for the one I have.

## The details, for engineers

Everything above is the whole story. This section is the exact setup.

- **The phone.** OnePlus 13, Snapdragon SM8750, Hexagon HTP v79, Android 16.
- **The model.** Qwen3.5-4B-Q4_K_M, run with `-dev HTP0 -ngl 99 -c 4096 -np 1`. The model buffer on HTP0 was 2,856.64 MiB, with the key-value cache and the recurrent state on HTP0 as well.
- **What the app does.** It copies `libggml-htp-v79.so` from its assets to `noBackupFilesDir/llamabro/htp/`. Before any ggml call, it sets `ADSP_LIBRARY_PATH` and the `CDSP*_LIBRARY_PATH` variants to that directory.
- **What FastRPC does.** It opens the skeleton from there and starts an unsigned protection domain, `/vendor/dsp/cdsp/fastrpc_shell_unsigned_3`, for the app's own user. The log shows `debuggable=false` for the release run.
- **Why it was uncertain.** llama.cpp's backend leaves `GGML_HEXAGON_HTP_CERT` empty and always requests `DSPRPC_CONTROL_UNSIGNED_MODULE`.
- **How the app ran the server.** The probe called upstream's `llama_server(argc, argv)` from a small native library, so the original server ran inside the app's process.
- **Packaging.** `<uses-native-library>` for `libcdsprpc.so`, a vendor public library on this phone, and for `libOpenCL.so` when the process links ggml-opencl. A model file pushed by adb into the app's external directory needed `chmod 644`.
- **The reply.** The same in all three runs, a 16-token greedy reply. The release run's log is not kept.
- **The speeds, again.** Decode 15.2 and 16.5 t/s (debug, release) against 16.1 from the shell. Prefill 42.5 and 43.4 against 48.1. Single runs.
- **Harmless log lines.** FastRPC looks in `<dir>/cdsp/` first (error 0x2) before `<dir>/`. A `dspqueue` invoke error 0x80000414 also appears in the shell run.

The code that set this up is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro). For why a speed figure like this one is not the whole picture, see [the speed number everyone quotes](/blog/tokens-per-second-is-the-least-interesting-number/).
