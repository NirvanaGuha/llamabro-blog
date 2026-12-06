---
title: Five broken AI files, and the one line that says what is wrong with each
description: When an AI model fails to open on a phone, the error used to say only "failed to load". The reason was in a log nobody reads. Here is what five different broken files say, and how Llama Bro now puts that line where an app can show it.
pubDate: 2026-12-06
type: breakdown
tags: [llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f51
  - docs/decisions.md#d28
  - docs/decisions.md#d33
  - sdk/README.md#errors
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A model is a file, often several gigabytes, that you download and then open. Sometimes it will not open. The file may be missing, half downloaded, the wrong kind of file, or too big for the phone.

When that happens, the person holding the phone wants one thing: a sentence that says which of those it was. This post is about where that sentence comes from, because llama.cpp, the free, open-source program that does the work of running the model and that Llama Bro is built on, knows the answer and does not hand it over.

## The short version

- When a model file fails to open, llama.cpp writes the reason in a log, a running list of messages meant for developers. The error that comes back to the app says only that the load failed, and where the file is.
- I tried five different broken files. Each one gave a different line in the log, and each line says plainly what is wrong.
- Llama Bro now copies the first of those lines into the error, so an app can show it to the person.
- I could not make a phone-sized "out of memory" failure happen on a Mac, so that one I only know from reading the code.

## What the error said

Llama Bro hands a model file to llama.cpp and asks it to open the file. If that fails, llama.cpp answers "no" and writes the reason to its log. It does not pass the reason back with the "no".

So the error an app received was, in effect, "failed to load model" and the path to the file. That is true and no help at all. A missing file, a damaged file and a file the program does not understand all looked the same.

The original llama.cpp server, the one you run from a terminal on a computer, is no better. It prints the line and quits. On a computer, a developer reads it. On a phone, nobody is looking at the log, and the person who tapped "open this model" sees nothing useful.

## Five files, five lines

I gave llama.cpp one bad file at a time and read what it said first. This was on a Mac, using version b12052 of the original server, not on a phone.

**A file that is not there.** The line says it failed to open the file and gives the reason the computer gave: "No such file or directory". This is the easy case, and the one a person can fix at once.

**A plain text file.** Model files start with four fixed letters, GGUF, that say what kind of file they are. The line says the opening characters are wrong: it found "hell" where it expected "GGUF". A text file renamed to look like a model fails here.

**A file three bytes long.** There is not even room for the four opening letters. The line says it failed to read them.

**A model that is cut short.** I took the first 20 MB of the Qwen3.5 4B model file, just the start of it. This is what a download that stopped early looks like. The line says that a named piece of the model "is not within the file bounds" and that the model is "corrupted or incomplete". That is the most useful of the five, because it points straight at the fix: download the file again.

**A model of a kind llama.cpp does not know.** Every model file says what design it follows. I wrote a file that claimed the design "notanarch". The line says: "unknown model architecture".

Each of these is one line, and each tells a person something true about what went wrong.

```sketch
kind: flow
alt: The app asks to open a model file, llama.cpp writes the reason in its log, and Llama Bro copies the first error line into the error the app receives.
caption: Where the reason now travels.
steps:
  - { label: The app opens a file }
  - { label: llama.cpp writes the reason to its log, tone: soft }
  - { label: Llama Bro copies it into the error, tone: warm }
```

## What Llama Bro does now

Llama Bro listens to llama.cpp's log while a model is loading. It keeps the first error line that arrives during the load, and adds it to the error that goes back to the app. If the app has set up its own log, the line still reaches it.

One case gets more than the log line. Before it tries to open a model file, or the extra file a model uses to read pictures, Llama Bro checks that the file can be opened. If it cannot, the error carries its own label, "file not found". An app can tell that case apart without reading any text.

The reasons in the five lines above, apart from the missing file, get the label "other", with llama.cpp's line in the message. I could have sorted damaged files, unknown designs and so on into labels of their own. I decided against it. Such a table would depend on the exact wording of llama.cpp's log, and that wording is not a promise: it can change in the next version of llama.cpp and quietly break the table. I kept the change small, and said in my notes that more labels can be added if the demo app shows an app needs them ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f51)).

## The one I could not make fail

The last reason I wanted a line for is a model that needs more memory than the phone has free. I could not get one.

A Mac does not refuse a request for memory when the request is made. It hands out more than it has and only objects later, if the memory is really used. I asked for room for a very long conversation, and for 64 conversations at once, and the model still opened. So no out-of-memory line came out of the Mac.

What I have instead comes from reading llama.cpp's code. There are two places where it fails to get memory, and the messages contain "unable to allocate" and "failed to allocate buffer for". I have not seen either on a screen. If I tell you what they say, it is only what the code says it will say.

Llama Bro does now have a separate label for the low-memory case, "insufficient memory". It comes from a check Llama Bro runs on its own before loading, which works out whether the model will fit, not from a log line ([how the SDK reports errors](https://github.com/whyisitworking/llama-bro/blob/main/sdk/README.md#errors)).

## What I tested and what I did not

Five bad files, one Mac, one version of the llama.cpp server. The lines in the table below are what that version printed. I have not run these five files on a phone, and a different version of llama.cpp may word them differently. That is also why I did not build labels on top of them.

## The details, for engineers

This section is for readers who want the exact lines and where they come from. The story above is complete without it.

llama.cpp's `server_context::load_model` returns `false`, and `llama_model_load` logs the reason as an `LLAMA_LOG_ERROR` line beginning "error loading model:". The C API's own error was only `failed to load model: <path>`. The bridge, the small piece of native code between Kotlin and llama.cpp, now catches ERROR lines logged on the loading thread, in a thread-local capture inside its log trampoline, and appends the first one. `lb_runtime_init` always installs that trampoline, and it forwards to llama.cpp's default logger when the app has none. A model or mmproj file that cannot be opened is checked before the load and gets `"code": "file_not_found"`.

What upstream llama-server b12052 printed first, one bad file each, on stderr:

| File | First error line |
|---|---|
| missing | `gguf_init_from_file: failed to open GGUF file '/nonexistent.gguf' (No such file or directory)` |
| text, not GGUF | `gguf_init_from_reader: invalid magic characters: 'hell', expected 'GGUF'` |
| 3 bytes | `gguf_init_from_reader: failed to read magic` |
| first 20 MB of Qwen3.5 4B | `llama_model_load: error loading model: tensor 'token_embd.weight' data is not within the file bounds, model is corrupted or incomplete` |
| GGUF with `general.architecture = notanarch` | `llama_model_load: error loading model: unknown model architecture: 'notanarch'` |

For the out-of-memory attempt I used a context of 262144 and 64 slots, f32 KV and `-fit off`. macOS overcommits, so the model loaded anyway. From source, the failure reads `unable to allocate … buffer` (`src/llama-model.cpp:1972`) or `failed to allocate buffer for …` (`src/llama-memory.cpp:84`). The capture point is `src/llama.cpp:374` and `tools/server/server-context.cpp:1311`.

The tests are `model_load_missing_file_fails` and `model_load_bad_file_has_reason` in `lb_tests`, and `loadReasonFileNotFound` and `loadFailureCarriesUpstreamReason` in `HostNativeTest`.

In the SDK, `ModelLoadFailed.reason` is `FileNotFound` or `Other`, with a further `InsufficientMemory`, added later, that comes from the SDK's own fit check before the load (below 4096 tokens of context the load fails with it), not from the log ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d33)). The message is what an app shows.
