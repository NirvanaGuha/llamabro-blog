---
title: A small AI model on a phone should be given a few jobs to choose from, not many
description: Other people's papers say small AI models pick the right job less often as the list gets longer, and that a shorter list saves time and power. I have not tested that on a phone. Here is why Llama Bro gives a model only a few jobs at a time anyway.
pubDate: 2026-12-06
type: opinion
tags: [tools, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f141
  - docs/research/findings.md#f139
  - docs/research/findings.md#f135
  - docs/decisions.md#d61
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. An app built on it can give the model jobs it may ask for, such as looking up the weather. These are called tools. The model asks, the app does the job and hands back the result, and the model writes its answer.

My claim is that a phone app should give a small model few tools, each described well, and should choose them before the conversation starts. The more the app offers, the worse a small model chooses. That part rests on other people's published tests, not on mine: I have not tested it on a phone.

## What the papers say

Everything in this section is other people's work, which I read and did not repeat.

- One paper tested models running on small devices. Giving the model fewer tools, chosen to fit the question, made it pick better and cut its run time by up to 70% and its power use by up to 40%.
- Several tests report that accuracy falls as the number of tools grows, and that it falls most for small models. In one of them, every model got worse somewhere between fewer than 10 tools and 20 tools, and the small ones got worse most.
- One recent paper argues the cause is not the count itself but the length of the text the tools add. Every tool is written out in the model's instructions, so a long list is a long text to read. If that is right, a short list with long descriptions might be no better than a long list. That last step is my reading, not the paper's.

What the model chooses by is the tool's description. A developer guide asks for each tool to be described, and one of the papers found that a description's length and quality matter. Another test, with 158 tools, found that long descriptions across that many tools hurt.

## What I found in the code

The papers give a reason to offer fewer tools. My own work gives a reason to settle the list early. None of it is a test of tool choice.

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. I read how it passes tools to the model. It hands over the tool's name, its description and what information the tool takes. Anything else the app attaches to a tool never reaches the model. For Qwen3.5, a family of small models, the tools are written at the very start of the model's instructions, before anything else.

That placement has a cost. The program keeps what the model has already read of a chat, so the next message only needs the new part read. That only works if the start has not changed. Change the tools in the middle of a chat and the start changes, so the phone reads the whole chat again from the beginning.

I have not timed a tool swap. I have timed that same re-read in another test, on my phone's AI chip: a chat of 3,074 pieces of words (a few pages) [took 3.5 seconds to read again from the beginning](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f135). A longer chat costs more.

So fewer tools help the model choose, and changing them mid-chat makes the phone re-read the chat. The way to have both is to pick a small set when each conversation starts, and keep it.

## What Llama Bro does

That is what [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d61) says: tools are registered for one conversation at a time, not swapped during it. A tool must have a description, because that is what the model chooses by. A description for each piece of information the tool takes is optional, because a clear name often says it already, and every description is more text the phone has to read before it can answer.

It also means the result of a tool has no description the model sees. What a result means has to go in the tool's own description.

## The strongest objection

An app with twenty useful tools would be a better app than one with five. If I tell developers to offer few, I am telling them to build less.

I think that is partly right. The papers do not say tools are bad. They say a small model chooses worse as the list grows, and the one paper that tested a shorter list found it helped. That is about how many are offered at once, not how many exist. An app can have twenty tools and show the model the four that fit this conversation. That is more work for the app, and it means someone has to decide which four. I would still rather do that than hand a small model all twenty and hope.

The other weak spot is mine. The papers used other models and other devices, and one of them blames the length of the text rather than the count. I have not run a test on my phone with five tools against twenty. Until I do, this is a design choice built on other people's measurements, plus my reading of the code and one timing that says re-reading a chat is not free.

## The details, for engineers

The story above is complete without this section.

- Parsing a request's tools keeps `name`, `description` (default empty), `parameters` and `defer_loading`. Anything else on a function, such as the `response` declaration Gemma 4's template can render, never reaches the model. Most templates write each tool as JSON, so a missing description is simply absent; Gemma 4 writes an empty one. [The record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f139) has the file and line references, read at llama.cpp build b12352.
- Qwen3.5's template writes the tools before the system message, so a change to the tools changes the first tokens.
- The 3.5 seconds is a full prefill of 3,074 tokens on Qwen3.5 4B on the NPU (906 t/s, context 8192), timed after a reload in the slot-restore test, not during a tool swap. A swap that changes the first tokens leaves no cached prefix, so it costs the same full prefill.
- The papers: arXiv 2411.15399 (fewer, relevant tools), 2603.11495 (degradation from under 10 to 20 tools), 2605.24660 (prompt length rather than count), 2510.24563 (158 tools), 2412.15660 (description ablation). [The summary record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f141) says: not measured on the phone.
