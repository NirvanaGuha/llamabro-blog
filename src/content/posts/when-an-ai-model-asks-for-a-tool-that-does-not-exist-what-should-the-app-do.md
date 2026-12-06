---
title: When an AI model asks for a tool that does not exist, what should the app do?
description: A chat app can give an AI model small tools to use, such as a weather lookup. Sometimes the model asks for one the app never gave it. Four libraries handle that four ways, and I changed mine to match the first.
pubDate: 2026-12-06
type: note
tags: [tools, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f140
  - docs/decisions.md#d62
  - docs/decisions.md#d83
  - sdk/README.md#tools
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. An app built with it can give the model tools: small pieces of the app's own code that the model can ask to run, such as a weather lookup. The model asks for a tool by its name, the app runs it, and the result goes back to the model so it can finish its answer. This note is about the day the model asks for a name the app never gave it. Small models do this: they sometimes make up a tool name.

The question is what the app should do next. Four well-known libraries (ready-made code that developers build chat apps with) answer it in four ways.

## What others do

- **llama.cpp's own web chat**, the chat page that comes with llama.cpp (the free program Llama Bro is built on), sends the model a short error, `Error: Unknown tool: <name>`, as the result of that request, and carries on. The model reads the error and can try again.
- **LangGraph** does the same, and its error also lists the names that do exist.
- **The Vercel AI SDK** stops with an error, unless the app adds a repair step of its own.
- **The OpenAI Agents SDK** stops the whole task with an error. A change to send the mistake back to the model instead was declined.

## What mine did

The part of Llama Bro that runs tools was copied from llama.cpp's web chat, but it missed this case. It found nothing to run for that name and took it for a tool the app means to run by hand. So the answer stopped, waiting for a result that was never going to come. To the person using the app, the chat just stalled.

## What I decided

I follow the web chat. An unknown name gets `Error: Unknown tool: <name>` as its result, and the model carries on with its answer. The reasoning is short ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d62)): a small model that invents a tool name can then recover instead of stalling the chat.

I did not copy LangGraph's list of valid names. That would be a step away from the web chat, and I want a measurement before I take it. I have not made one.

The same decision covers a tool asked for with details the app cannot read, such as a city name that is missing: the model gets `Error: invalid arguments`, usually with the reason, and can try again.

## What this note does not show

I read the four projects' code and documentation. I did not measure how often a small model recovers after the error, or how often it keeps asking for the same missing tool. So this note shows what each project does, not which choice works best on a phone. [The finding behind this](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f140) has the places in each project's code.

If you add tools yourself, the Kotlin side is described under Tools in the [SDK README](https://github.com/whyisitworking/llama-bro/blob/main/sdk/README.md#tools).
