---
title: Why my phone answers other devices exactly as the original program would, not better
description: Llama Bro can let other devices on the same Wi-Fi send questions to the AI model on a phone. I made it answer exactly as the well-known original program does, and here is why that beats making it better, and the few places I broke the rule.
pubDate: 2026-12-06
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f189
  - docs/research/findings.md#f201
  - docs/decisions.md#d165
  - docs/decisions.md#d205
  - README.md#server
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One part of it turns the phone into a small server: a program that other devices on the same Wi-Fi can send a question to and get an answer back from. I built that part to answer exactly like the server that ships with llama.cpp, the free program that does the work of running the model, called llama-server. My claim is that an exact copy is worth more than a server that does the same job a little better.

I have written about two neighbouring questions before: how I checked that the app's own copy of the original's code [answers the same as the real one](/blog/does-the-app-s-version-of-llama-server-answer-exactly-like-the-real-one/), and why I [reused that code instead of rewriting it](/blog/run-the-maintained-server-code-instead-of-rewriting-it/). This post is about something else: the part that other devices talk to over Wi-Fi, and why I chose to make it match the original even where I could have made it better.

## What an exact copy gets you

Other programs already know how to talk to llama-server. Many of them are written with ready-made code libraries published by OpenAI and Anthropic, the companies behind two well-known chatbots. A developer points one of those libraries at a different address and it works. The less the new server differs from the original, the fewer of those programs break.

I tested that directly. I sent the same 27 requests to the original llama-server and to Llama Bro's server, both running the same model file, and compared what came back. All 27 matched: the short code at the top of each reply that says whether the request worked, and every word of the answer, apart from the random ids and timings each server makes up. I did the same for a second kind of request, which turns text into numbers for searching, on a model built for that. All 5 matched. Then the official OpenAI library and the official Anthropic library each made one call that waits for the whole answer and one that streams it in as it is written, and every call worked. When I gave each library the wrong key, the password a program sends to be let in, each raised its own "not allowed" error, the way it would against the real service ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f189)).

That is the first reason. Someone with an app that already works against llama-server can try mine by changing the address, and for the requests I tested, nothing else. The one change some will need, for pictures, comes below.

## Why not make it better

The second reason is about me, not about them. If my server answered a little differently on purpose, I could not use that test. Every difference would be a question to judge: is this one an improvement, or a bug? With an exact copy the question is one a computer can answer: did the two replies match?

That matters most when the engine underneath changes. llama.cpp is updated often, and I will want its new versions. My server adds nothing of its own to what the engine answers. So if an upgrade leaves my earlier checks of the engine unchanged, the server's answers stay unchanged too, and the same 27 requests will say so. If one of them stops matching, I know exactly where to look.

The same habit shows up in smaller places. When the original turns a request down, that short code says why: one for "not found", one for "not permitted", one for "wrong key". A program can read it and decide what to do next. My server used to answer all three with the general code for "bad request". I changed it so each keeps the original's code ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d205)). Then I checked the original's code, at the version I use, for where those three refusals come from. The first two come only from features my server does not offer, and the wrong-key refusal comes from a check that Llama Bro's own code does instead. So the old way changed no reply anyone could get, and the fix changes none today ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f201)). I made it anyway, so the server stays faithful if a later version of llama.cpp starts refusing requests that way on a part my server does offer.

## Where I broke the rule

An exact copy is not an absolute one. I made a few deliberate differences, and the reason for each is written down ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d165)).

The reason is that a server on a phone is not a server in a data centre. The original lets a request name a picture by a web address or by a file on the machine. On a phone, that would let any device on the Wi-Fi ask the phone to read another chat's pictures, or to fetch addresses on the home network. So Llama Bro's server refuses both. A picture has to be sent inside the request itself. A request over 32 MiB, a little more than 32 megabytes, is turned away, so a device cannot make the phone hold more than that. A request that is not valid JSON, the format these requests are written in, gets the server's own error message instead of the original's, with the same code and the same kind of error. That one follows from the picture check: to look for pictures, my server has to read every request itself first.

Those differences cost something. A program that sends a picture by web address has to change to send the picture inside the request. That is a real cost, and I chose it.

The not-valid-JSON case shows how I keep the rule honest. It is the one place where the two servers say different words, so it is left out of the 27 and tried once by hand. The set of compared requests stays strictly "identical", with no exceptions hidden inside it.

## The strongest objection

The objection is that copying a server means copying its faults. If the original has a strange habit, the copy inherits it, and a copy that never improves on anything is just a copy.

I accept most of this. The copy does inherit the original's habits, and I would rather inherit them knowingly than fix them on a guess about what a client expects. The place I do break away is the place where the phone's situation is different, where being exact would be unsafe, not merely imperfect. That is the line: a difference needs a reason that comes from running on a phone, and it goes in writing next to the test that leaves it out.

## What this does not show

This is one set of requests, run on a Mac, with one chat model and one search model. The comparison ignored the random ids and the timings that the servers make up for each reply, and it did not compare the headers that travel alongside a reply. It says nothing about every request a program could send. It shows that for these, a person using the official libraries would not see a difference.

The server is part of the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the check that compares it with the original runs from the same place.
