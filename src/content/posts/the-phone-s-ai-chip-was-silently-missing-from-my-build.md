---
title: Skip one step and the phone's AI chip quietly goes missing from the app
description: Llama Bro can run an AI model on the phone's AI chip. Making that part from its code needs a ready-made set of tools from Qualcomm and one extra step that is easy to miss. Miss it and the chip is simply not there, with no error to tell you.
pubDate: 2026-12-06
type: breakdown
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f18
  - docs/research/findings.md#f34
  - docs/research/findings.md#f62
  - docs/research/history.md#p0-the-spike
  - CONTRIBUTING.md#setup
  - sdk/README.md#faster-chips
  - sdk/native/scripts/build-backends.sh
  - research/p0/scripts/build-android.sh
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A phone has three chips that can run a model: the main chip (the CPU), the graphics chip (the GPU) and a chip built for AI work (the NPU). Llama Bro can use the AI chip, and a developer adds it to an app with one line. This post is about making that part yourself, from its code, which is harder than that one line suggests. Whether an ordinary app is allowed to use the AI chip at all is a separate story, told in [Can an ordinary app use the AI chip in a phone?](/blog/running-a-model-on-the-phone-s-ai-chip-from-an-ordinary-app/)

The trouble is a quiet one. If you leave out one step when you make it, you do not get an error. The making finishes, and the AI chip is simply not there. Nothing says it is missing.

## The short version

- The part that talks to the phone's AI chip can only be made inside a ready-made set of tools supplied by Qualcomm, the company that makes the chip.
- Inside it, one piece has to be asked for by name. It is not made unless you ask, and without it the AI chip is silently absent.
- I once believed Qualcomm's tools were a version behind the ones my app is made with, and that I would have to fix that. I had read an out-of-date note. The versions already matched.
- I now make the AI chip's part with one script inside Qualcomm's tools, and the script checks the version before it starts.

## What I was trying to make

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. Llama.cpp already knows how to use the AI chip in Qualcomm's Snapdragon phones. My work is getting that into an app and fixing what breaks on the way.

For the AI chip, llama.cpp has two pieces of code. One runs on the phone's main chip and hands work over. The other is a small helper program that runs on the AI chip itself, called the skeleton. The helper is a separate file, one for each generation of the chip. I make it for five generations: v73, v75, v79, v81 and v85. The only phone I have tested on is a OnePlus 13, whose chip is v79 ([Llama Bro's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips)).

Both pieces need tools that Qualcomm supplies in a package called the Hexagon SDK. Hexagon is Qualcomm's name for the AI chip's design. The first piece needs the package to write part of its own code. The second needs the package's compiler, the tool that turns code into something a chip can run, because the AI chip does not run ordinary phone code. In my notes I wrote that both "exist only in the Linux image" from Qualcomm ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f34)).

## The first surprise: a whole computer's worth of tools

An image here means a Docker image: a computer's worth of software packed into one download, so that everyone who works inside it has the same tools. Qualcomm's is called `ghcr.io/snapdragon-toolchain/arm64-android:v0.8`. It carries the Hexagon SDK, and it is about 10 GB, downloaded the first time you use it ([the project's setup notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#setup)).

It is made for Linux on an ordinary Intel-style processor. On an Apple Silicon Mac, the Mac has to pretend to be that kind of processor, and the setup notes warn that the first run takes a while.

This is the part of the project that asks the most of a newcomer. The rest of Llama Bro is made with the usual Android tools. The AI chip's part, and the graphics chip's, need Docker running as well.

## The second surprise: the missing piece does not fail

The original llama.cpp comes with ready-made settings for Snapdragon phones. They make three things: the code for the main chip, the code for the AI chip and the code for the graphics chip. They are the settings in the recipe that worked for me.

What they do not make by default is the helper, the program that runs on the AI chip. It is its own item in the list of things to make, named for the chip generation, and nothing asks for it unless you do. My record says it plainly: without it, the AI chip "silently isn't available" ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f18)).

So the result of forgetting is not a crash or a red message. It is one chip fewer than you thought you had.

The records do not say how or when I first noticed, so I will not make up a moment. I also never tried the finished Llama Bro on a copy made without the helper, so what follows is what its guide says it does, not something I watched. By default it tries the AI chip first, then the graphics chip, then the main chip, and skips any that fails. If that holds, a model would still load, and the only sign would be that it ran on another chip, more slowly. Llama Bro gives a report, `model.loadReport`, that says which chip a model ended up on and why the others were not used ([Llama Bro's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips)). If you make the AI chip's part yourself, that is the first place I would look.

## The third surprise: a version I thought was wrong, and was not

Llama.cpp is written in C++, not in the language most Android apps are written in, and code like that is made with a set of tools from Google called the NDK. Every such piece of an app is made with it, and at run time they all share one library from it. So the NDK version that makes the AI chip's part has to match the one that makes the rest of the app.

Llama.cpp's own notes said Qualcomm's image came with an older NDK, called r28b. My app uses NDK 29. I wrote down what I thought followed: I would have to add NDK 29 to the image, to make the two match.

I did not have to. When I came to make the AI chip's part for real, I found that the image's NDK is 29.0.14206865, the same version my app uses. The r28b came from an older line in llama.cpp's notes. I corrected my record ([the correction](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f62)).

What I kept from this is a check, not a fix. The script that makes the AI chip's part now confirms the NDK version before it starts, and stops with a message if the image's version is not my app's.

## What I do now

I make the AI chip's part with one script, inside Qualcomm's image, with the same settings the rest of the Android app uses. It makes the code for the phone's main chip and all five helpers together, and nothing else. The helpers are not an extra to remember, because the script's whole job is to make them.

The result is small. The AI chip's code for the main chip is 4.56 MB. Each helper is between 0.90 and 0.94 MB, and 4.6 MB for the five. The whole add-on an app depends on is 2.97 MB. An app gets the AI chip by adding that one add-on, and a test on the phone checks that the chip shows up, with the helpers in place.

What is still open is how far this goes. One phone is verified, a OnePlus 13. The other four chip generations are made and shipped, but not tested. An app that runs on a chip I have not tried should test that phone first, or choose a chip on purpose, because the fallback does not catch a chip that gives wrong answers on hardware I have not seen.

## The details, for engineers

The story above is complete without this section.

- **Image:** `ghcr.io/snapdragon-toolchain/arm64-android:v0.8`, run with `--platform linux/amd64`.
- **Preset:** `arm64-android-snapdragon-release`, from b12052's `docs/backend/snapdragon/CMakeUserPresets.json`. It builds the CPU, Hexagon and OpenCL backends.
- **Flags:** `-DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_SUBPROCESS=OFF`.
- **The skeleton target:** `htp-v79`, and its siblings for other chips, is not part of the default build. My first spike's build script lists `htp-v79` explicitly, in the `targets` it passes to `cmake --build`.
- **Why the image:** `libggml-hexagon.so` runs the SDK's `qaic` at build time, through `build_idl(htp/htp_iface.idl)`, to generate `htp_iface_stub.c`, which includes `${HEXAGON_SDK_ROOT}/incs`. The skeletons `libggml-htp-v73/v75/v79/v81/v85.so` are `ExternalProject`s built with the Hexagon toolchain.
- **The NDK:** the image's is 29.0.14206865, the SDK's own, so no NDK download is needed. All ARM libraries in one process share one `libc++_shared.so`, which is why it must match. My first note had it as r28b, from upstream's `docs/backend/snapdragon/README.md`; a later record corrected that. The build script checks `Pkg.Revision` against `sdk/native/ndk.version` and exits if they differ.
- **One more flag:** the Hexagon SDK's CMake needs `PREBUILT_LIB_DIR=android_aarch64`, which upstream's preset sets. Without it, configuration fails in `hexagon_fun.cmake:99`.
- **Shipped build:** `sdk/native/scripts/build-backends.sh` runs the SDK's `sdk/native/CMakeLists.txt` with `-DLB_BACKENDS=hexagon` in the image, with the Android settings AGP uses: API 29, `c++_shared`, Release. Output: `libllamabro-ggml-hexagon.so` (4.56 MB) and `htp-v73/v75/v79/v81/v85`, in a 2.97 MB AAR.
- **Fallback:** `DevicePolicy.Auto` tries NPU, GPU, CPU in that order, per `sdk/README.md`. I have not observed it after a build that lacks the skeletons.
- **Unsigned skeletons:** the skeletons are unsigned; whether a phone lets an app load them is covered in [the post on the AI chip from an ordinary app](/blog/running-a-model-on-the-phone-s-ai-chip-from-an-ordinary-app/).

The project is on [GitHub](https://github.com/whyisitworking/llama-bro).
