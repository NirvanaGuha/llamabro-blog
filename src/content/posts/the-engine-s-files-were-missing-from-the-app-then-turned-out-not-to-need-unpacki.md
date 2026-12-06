---
title: The engine's files were missing from the app, then had to be copied out of it first
description: Llama Bro is a kit for putting an AI model inside an Android app. Its first build left out seven files the engine needs, and then every app had to copy all the engine's files out onto the phone's storage. How I fixed both, and why the file names now start with llamabro.
pubDate: 2026-12-06
type: breakdown
tags: [Android, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f25
  - docs/research/findings.md#f29
  - docs/research/findings.md#f61
  - docs/research/findings.md#f62
  - docs/research/findings.md#f76
  - docs/research/findings.md#f79
  - docs/decisions.md#d38
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets you run an AI model on an Android phone itself, with nothing sent to a server. It comes as a demo app anyone can install, and as a kit (an SDK) that puts the same thing inside another developer's app with a few lines of Kotlin. This post is about the kit's packaging: getting the compiled engine code that does the work into an app, and keeping it there.

It sounds dull, and it is the kind of thing that decides whether the kit works for anyone else. My first packaging build had two problems. Some of the engine's files were not in the package at all. Once they were, every file had to be copied out of the app onto the phone's storage before the engine would find them, and every app using the kit would have had to change a setting to allow that. Both are fixed. The second fix also removed the setting.

## The short version

- The engine is a set of compiled files. My first build left seven of them out of the kit, so the engine had no way to run on the phone's main chip.
- Once they were in, the app had to copy all of its engine files out onto the phone's storage before they could be found. Every app using the kit would have needed a special setting to allow that.
- Android can open these files straight from inside the installed app, if you ask for each one by name. So I did, and the copying and the setting are both gone.
- I also gave every file a name starting with `llamabro`, so an app that already carries another copy of the same engine does not get the two mixed up.

## The engine is not one file

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. On Android, that work is done by compiled code, shipped as files ending in `.so`. These are called native libraries, to tell them from the Kotlin and Java code that makes up the rest of an app.

There are a lot of them. The engine's main parts are separate files. And the part that runs the model on the phone's main chip, the CPU, comes in seven versions, each built for a different kind of phone chip. At start-up the engine asks each version how well it suits the phone it is on, and picks the best.

## Problem one: seven files were not there

The Android build tool packs into the kit only the files it was told to build, and the ones those files need in order to start. The seven chip versions are not needed in that sense. The engine finds them while it runs, rather than being built to depend on them, so the build tool never saw a reason to include them. They were missing from the first package.

The fix was to list all seven by name in the build settings. That one is simple, and it still holds. The settings name is in the details below.

## Problem two: every file had to be copied out

With the seven files in, the engine still could not find them. The reason was how it looks. It lists the contents of a folder on the phone's storage, and loads the chip versions it finds there.

Android, by default, does not copy an app's native libraries out onto storage. It leaves them inside the installed app, uncompressed. So the folder the engine listed was empty, and it found no chip version to run on.

There is a setting that makes Android copy everything out instead. I turned it on for the kit's own tests, and the engine loaded and chatted. But I wrote down that any app using the kit would need the same setting, or its model would not run. A requirement like that is easy to miss, and the failure it causes is a model that will not run.

For scale: the native code in the kit came to 21.6 MB at that point, and with that setting all of it is copied out onto the phone's storage.

I noted the way out as a question to settle before the kit was released: Android can open a library by name, straight from inside the installed app. Could the engine ask for each chip version by name, instead of looking in a folder?

## The fix: ask for each file by name

It could. The folder listing is only one way to find the chip versions. Underneath, the engine's own routine for loading one is a plain request to the system to open a named library, and Android can answer that request from inside the installed app.

So the kit now does the folder listing's job itself. It opens each of the seven chip versions by file name. It asks each one how well it suits this phone's chip, and loads the best. That is the same rule the engine uses when it lists a folder, written out by hand. The build passes the file names in. I changed no part of llama.cpp for this.

I checked it the plain way. The kit's test app and the sample app run with no copied-out folder at all. A crash report from one of them shows the kit's own library running straight from inside the installed app. The setting is gone from the kit and from the sample, and an app using the kit needs nothing.

The engine files for the graphics chip and for the AI chip now load the same way, by name. One part works differently, and it is worth being clear about. The AI chip's own helper file, which a separate piece of software on the phone reads, has to be read from a real file on storage. So it is shipped inside the app and copied out to a private folder, and checked on every start so that a damaged copy is replaced. The copying is gone for the engine itself, not for everything.

```sketch
kind: flow
alt: The kit opens each chip version by name from inside the installed app, asks each how well it suits this phone, and loads the best.
caption: How the CPU engine is now found. No folder on the phone's storage is involved.
steps:
  - { label: Open each version by name, note: from inside the app }
  - { label: Ask each how well it suits }
  - { label: Load the best one, tone: warm }
```

## Why every file is now called llamabro-something

The second change was a rename. On Android, the kit's libraries are now called `libllamabro-llama.so`, `libllamabro-ggml-base.so`, and so on, each with the same `llamabro-` at the front.

The reason is another app that carries its own build of llama.cpp. An app can contain only one library with a given name, and a second one with the same name causes either a duplicate-file error when the app is built, or the wrong library being used when it runs. With its own prefix, the kit's files cannot collide with anyone else's.

Support files that come with Android's developer tools, rather than from llama.cpp, keep their ordinary names. At the time there were two. One of them spread the engine's work across the chip's cores, and the engine's base part and every chip version used it, so they shared one copy rather than each carrying its own. Soon after, I turned that one off and took it out of the kit. The original llama.cpp's own build for these phones leaves it off, and in six rounds on the phone's main chip the typical speed was the same either way. The engine now spreads the work itself.

On a computer rather than a phone, the build keeps the original names. My own test sends the same requests to the original llama.cpp's server program and to the kit, and that program looks for its chip versions by their original names. After the change, 20 of 20 test requests still gave identical answers.

## A smaller cleanup in the same change

Each library publishes a list of the functions other code may call. My main library was listing far more than it should: 1,140 extra ones, from llama.cpp's server code built into it. They were never meant to be used from outside. I added a rule so the library lists only the kit's own functions and the one Android calls when it first loads the library. It shrank from 1,596,824 to 1,375,960 bytes. The kit's packaging check now tests the names and the list.

That rule turned out to be a little too strict. It also hid the labels one library uses to recognise an error raised in another, so on the phone two kinds of bad request got a general error back instead of the specific one the original llama.cpp gives. I later added those labels to the list. No code changed.

## What changed in size

Taking the copying away did not make the kit smaller. It means the files are no longer stored twice on the phone. By 2026-11-07 the kit's native code came to 20.5 MB, 1.1 MB less than before, mostly from dropping the support file above.

## The details, for engineers

The story above is complete without this section.

**Missing backends.** AGP packages only the CMake targets it is told to build, and what they link. The ggml CPU backends are loaded at runtime (`GGML_BACKEND_DL`), not linked, so they were missing from the AAR until the seven `ggml-cpu-android_*` targets were listed in `externalNativeBuild.cmake.targets`.

**Extraction.** ggml found the backends by listing `backend_dir` (`nativeLibraryDir`), which is empty when AGP stores `.so` files uncompressed inside the APK, the default. The first build set this, which covered the library's own test APK, and an app using the SDK would have needed it too:

```kotlin
packaging.jniLibs.useLegacyPackaging = true
```

The scan is `ggml_backend_load_all_from_path` in `ggml/src/ggml-backend-reg.cpp`. It is part of `ggml_backend_load_best`, not of `ggml_backend_load(path)`, which is a plain `dlopen`.

**The fix.** Android can `dlopen` a library by name straight from an uncompressed APK. The bridge (`load_cpu_backend` in `bridge/src/runtime.cpp`) opens each CPU variant by file name, calls its `ggml_backend_score`, and loads the best: a port of `ggml_backend_load_best`. CMake passes the file names in. No patch to llama.cpp. `useLegacyPackaging` is gone from the library and from the sample. The optional GPU and NPU backends are loaded by name too: `lb_runtime_init` calls `ggml_backend_load` on each file from the runtime config, before `llama_backend_init`, so the directory scan never runs.

**Names.** Android builds set `OUTPUT_NAME` so the libraries are `libllamabro-llama.so`, `libllamabro-ggml-base.so` and `libllamabro-ggml-cpu-android_*.so`. An app that also ships another llama.cpp build then gets neither a duplicate-file error nor the wrong library. Host builds keep upstream's names, because the contract test's `llama-server` scans for `libggml-cpu-*`. `libc++_shared.so` and `libomp.so` kept their standard names: `libggml-base` and every CPU variant used OpenMP, and linking it statically would have put several OpenMP runtimes in one process. Later `GGML_OPENMP` was turned off, as in upstream's Snapdragon preset, and `libomp.so` (0.97 MB) left the AAR; `check-aar.sh` fails if it returns.

**Exports.** A linker version script makes `libllamabro.so` export only `lb_*` and `JNI_OnLoad`. It had exported 1,140 more symbols, from the statically linked server-context. Later the script also exported type info (`_ZTI*`, `_ZTS*`): with it hidden, Android's libc++abi, which matches a `catch` by type info address, missed `common_json_error` thrown in `libllama-common.so`, so a named `tool_choice` and malformed JSON got a 500 instead of upstream's answer.

**Sizes before the change (release AAR, stripped).** `libllamabro.so` 1,596,824 bytes. All native libraries 21,641,712 bytes: the 7 CPU variants at 0.93-0.99 MB each, `libllama-common` 4.58 MB, `libllama` 3.84 MB, `libmtmd` 1.62 MB, `libc++_shared` 1.37 MB, `libomp` 0.97 MB, `libggml-base` 0.77 MB. Every `.so` has 16 KB LOAD alignment. On 2026-11-07, after `libomp.so` was dropped, the core AAR held 20.52 MB of native code.

**Evidence.** `check-aar.sh` failed (unprefixed libraries, 1,140 exports) and then passed. `NativeBridgeDeviceTest` failed without `backend_dir`, because no CPU backend loaded, and then passed 3 of 3. The contract test gave 20 of 20 identical answers after the change.

**The Hexagon NPU skeleton** is different: the DSP loader reads it from a file through `ADSP_LIBRARY_PATH`, which is why an earlier prototype extracted all its libraries. `llamabro-hexagon` ships the skeletons as assets; its installer copies them to `noBackupFilesDir/llamabro/htp/<set>/`, checks each against its SHA-256, and re-hashes them on every start.

The records are [the packaging finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f25) (the first build, now partly superseded) and [the finding that replaced its extraction requirement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f29). The project is at [github.com/whyisitworking/llama-bro](https://github.com/whyisitworking/llama-bro).
