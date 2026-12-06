---
title: The same code passed its test on a Mac and failed three requests on an Android phone
description: Llama Bro's engine gave the same replies as the original server on a Mac. On a real phone, 3 of 75 test requests got a "server broke" error instead. The cause was one hidden label, the fix made it visible, and it is why I test on the phone itself.
pubDate: 2026-12-06
type: breakdown
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f76
  - docs/testing.md#device-steps---device
derived:
  - { value: "75", from: "77 - 2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Under the hood, an app talks to the model through an engine, and the engine takes requests in the same format as the well-known server that comes with llama.cpp, the free, open-source program that does the work of running the model.

To check that my engine behaves like that original server, I send both the same list of 77 requests and compare what each one says back. On a Mac the two matched. On a phone, three requests did not. Two were ordinary requests that the original server answered. The third was deliberately broken, and the original server politely said so. My engine answered all three with a "server broke" error. Nothing was wrong with the model. A single hidden label was.

## The short version

- I test the engine by sending it a fixed list of requests and comparing its replies with the original server's.
- On the Mac, everything matched. On a OnePlus 13 phone, 72 of 75 requests matched and 3 did not.
- All 3 went wrong in how the engine deals with errors. One app setting that names which helper the model must use failed with a "server broke" error, and so did a request that was badly written.
- The cause was not in the model or the phone's AI chip. Two parts of the program disagreed about what a particular error was, because I had hidden most of the names inside my part of the program from the rest of it.
- The fix exports one hidden label and no code. After it, 75 of 75 matched.
- The Mac could not have shown this, which is why the comparison also runs on the phone.

## What I compare, and where

The comparison has a name in my notes: the contract. It sends the same list of requests to two programs, the original llama.cpp server and my engine, and checks that the replies are the same. 77 requests go in, 2 are skipped by design, and that leaves 75 ([the test steps](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)).

On the phone, both programs run the model on the phone's AI chip, the part of it built for this work. I use Qwen3.5 4B, a model with four billion numbers inside it. Both programs' logs showed the whole model placed on that chip, so neither had quietly fallen back to the main processor. The replies also read correctly: "Tokyo", a list of the four inner planets, and a small block of structured data. That matters because two programs can agree with each other and both be wrong.

## What went wrong

Before the fix, 72 of the 75 matched. The other three all went wrong in how my engine deals with errors.

```sketch
kind: stack
alt: Of 75 requests sent to the phone, 72 got the same reply as the original server and 3 did not.
caption: The contract on a OnePlus 13, before the fix.
unit: requests
parts:
  - { label: Matched, value: 72, tone: soft }
  - { label: Different, value: 3, tone: warm }
```

First, an error code needs a word of explanation. A server answers every request with a number. A 400 means "your request was wrong". A 500 means "I broke". A good server blames the sender when the sender is at fault, because that tells the app what to fix.

Two of the three requests used an option called a named `tool_choice`. Some apps let the model call helper functions, which are called tools. A named `tool_choice` tells the model exactly which helper it must use. The original server accepted this and replied. My engine answered 500 with the message "type must be string, but is object". Any app that named the helper the model must call got an error on Android.

The third request was badly written on purpose: its structured data was malformed. The original server answered 400, telling the app its request was wrong. My engine answered 500, a server error.

Three requests out of 75 is a small number. But the first two mean that every app which names the helper gets an error instead of an answer, and the third means an app cannot tell its user what was wrong with what they sent.

## Why the Mac never saw it

The mistake was not in the model's output. The phone's AI chip produced the right text. It was in how the engine reacts when something goes wrong.

When a program meets a bad request, it raises an error and passes it up until some other code says "I handle that kind of error". That second step is called a catch. The catch is told which kind of error it handles, and the system has to compare the kind of the error raised with the kind the catch asked for.

My engine is made of several libraries, which are files of code loaded together. One of them, called `libllama-common.so`, is where this particular error is raised. Its kind is called `common_json_error`. My own library, `libllamabro.so`, has catches for that kind, because it includes the original server's code.

Here is the trap. Each library carries its own copy of the error's label, the small record that says "this is a `common_json_error`". I had set my library to make only a short list of its own names visible to the other libraries and hide the rest. My notes do not say why the list was that short. The list hid my library's copy of the label, so the program held two copies instead of one.

Android's system matches a catch to an error by comparing where the two labels are stored in memory. Two copies are in two places, so they do not match, and the catch lets the error go by. The error then reaches a general catch, whose job is "something unexpected happened", and that one replies 500.

```sketch
kind: flow
alt: The error is raised in one library, but the catch in another library holds a different copy of its label, so the catch misses and the general catch answers 500.
steps:
  - { label: A library raises the error }
  - { label: The catch compares labels, note: Android compares where they are stored }
  - { label: "Two copies, so no match", tone: warm }
  - { label: The general catch answers 500 }
```

A Mac compares those labels by name, not by place. Both copies have the same name, so the catch works and the error is handled as intended. The Mac tests were not wrong. They were checking a system that behaves differently.

The original server did not have the problem either, because it is built with everything visible, so its libraries end up sharing one copy.

## The fix

I told the linker, the tool that stitches the libraries together, to also show these labels. That is a list of names, with no change to any code. The system then gives both libraries one shared copy, as it does for the original server.

I also made the packaging check fail if that one label is ever hidden again. After the fix, the same run on the same phone gave 75 of 75 identical replies.

## What this does and does not cover

This was one phone, a OnePlus 13, and one model run on its AI chip. The device comparison is built for that chip only. It does not run the main processor or the graphics chip.

The rule behind it is general: any kind of error that is raised in one library and caught in another needs its label shared. The exported labels cover all such errors at once. But I only saw this one fail on the three requests above. A test that runs only on the Mac cannot find this class of mistake. That is why the comparison runs on the phone as a separate step in my test script.

## The details, for engineers

The story above is complete without this section. These are the exact things I changed and checked.

- **Phone and model.** OnePlus 13, Qwen3.5 4B with its multimodal projector file, run with `-dev HTP0 -ngl 99`. Both logs show `offloaded 34/34 layers` and `HTP0 model buffer size = 2856.64 MiB`. The runs were on 2026-11-07.
- **Which programs.** `llama-server` and `lb-run` are both built in the Snapdragon Docker image from the same tree and CMake file, using `build-device-tools.sh`, and run from `/data/local/tmp`. The script is `sdk/native/tests/device-contract/run.sh`.
- **The three diffs.** `x-12-tool-choice-named` and `x-36-error-bad-tool-choice` (`tool_choice` as an object): original server answers, SDK returned 500 `type must be string, but is object`. `x-31-error-bad-json`: original server 400 `invalid_request_error`, SDK 500 `server_error`.
- **The cause.** `libllamabro.so` exported only `lb_*` and `JNI_OnLoad` through `exports.map`, so its copy of `common_json_error`'s type info was local. `llvm-nm -D` showed `V _ZTI17common_json_error` in `libllama-common.so` and `d` in `libllamabro.so`. Android's libc++abi matches a `catch` by type info address. The catches hit were `json_value`'s `catch (const common_json_error &)` in `server-common.h`, whose fallback reads an object `tool_choice`, and the 400 branch of the exception wrapper in `bridge/src/upstream.cpp`, which is copied from `server.cpp`. Both fell through to `catch (const std::exception &)`, that is, 500. macOS compares type info by name.
- **The fix.** `exports.map` also exports type info (`_ZTI*`, `_ZTS*`) and no code. `check-aar.sh` allows those symbols and fails if `_ZTI17common_json_error` is not exported.
- **Where it runs.** `check.sh --device`, the `device-contract` step. It passes only on "N/N identical", with a narrow exception for a streamed reply that splits at a near-tie. The script also prints the first replies, so two identical wrong answers cannot pass ([the test steps](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)).

The full record of this finding is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f76), and the code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
