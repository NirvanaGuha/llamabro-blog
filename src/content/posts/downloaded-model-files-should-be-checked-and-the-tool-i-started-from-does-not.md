---
title: Downloaded AI model files should be checked, and the downloader I started from does not check them
description: An AI model is a file of several gigabytes, and a phone can stop a download halfway. The downloader in the free program Llama Bro is built on does not check that the file it fetched is the file it asked for. Llama Bro does, and on my phone the check cost about three quarters of a second per gigabyte.
pubDate: 2026-12-06
type: opinion
tags: [downloads, security, Llama Bro]
sources:
  - docs/research/findings.md#f83
  - docs/decisions.md#d40
  - docs/research/findings.md#f89
derived:
  - { value: "2", from: "2042 / 1000" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. Before a phone can run a model, it has to fetch the model's file, and that file is several gigabytes. My claim is that any app which fetches a file that big should check it afterwards. The downloader in the program I started from does not, and Llama Bro's does.

That program is llama.cpp, a free, open-source program that does the work of running the model. Llama Bro is built on it, and nearly all the speed in my other posts is its work. Its downloader is a small part of it, and this post is only about that part.

## What a fingerprint is

Every model file on Hugging Face, the website that hosts open models, has a fingerprint: a 64-character code worked out from the file's contents. Change one byte of the file and the code changes completely. Anyone can work the code out again from the file they received and compare. If the two codes match, the file is the one that was published.

llama.cpp's downloader knows each file's fingerprint. It uses it as the name of the file it saves on the phone. But when I read its code (the version I read is build b12052), I found that it never works the fingerprint out from what it received. The name says what the file should be. Nothing confirms it is. When the download ends, the file is renamed to its final name, and from then on it is treated as correct. See [the record of what I found](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f83).

## The case that worries me more

A big download is the kind a phone interrupts, so a downloader has to be able to carry on from where it stopped. I wrote about [how Llama Bro does that, and how I tested it](/blog/pulling-the-plug-on-a-1-5-gb-download-twice-and-watching-it-pick-up-where-it-lef/). llama.cpp's downloader carries on too. It looks at how many bytes of the half-finished file are on the phone, a byte being the smallest unit a file is measured in, and asks the server for the rest.

That is where it decides by size alone. The bytes already on the phone are assumed to be the right bytes, because nothing reads them back. If they had been damaged or changed, the downloader would finish the job on top of them and keep the result. I am not reporting a damaged file. I am saying that, in the code I read, nothing in that path would notice one.

## What Llama Bro does instead

Llama Bro's downloader works out each model file's fingerprint while the file is being written. When a download carries on, it first works out the fingerprint of the part already on the phone, then fetches the rest. Only a file whose fingerprint equals the published one is kept. If it differs, the half-finished file is deleted and the download fails with a clear error. I made [that decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d40) on 7 November 2026.

I would argue the claim this way. A model is the one file in the app that the app does not control: someone else made it, a server sent it, and a phone's storage held it for a while in between. The app is about to run it. A person cannot check several gigabytes by eye, and the point of a check is that nobody has to find out the hard way what a damaged file would do.

## The strongest objection: it costs time

The check is not free. Reading back a half-finished file to fingerprint it takes time before the new bytes arrive. I measured it on one phone, a OnePlus 13. A half-finished file of 2,735,111,724 bytes, a little under three gigabytes, took about 2 seconds to fingerprint before the download carried on, which is about 0.75 seconds per gigabyte. That is [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f89). It is one figure from one test I wrote for it, so I would treat it as the right size of cost on this phone, not a promise for yours.

That figure covers only the read-back when a download carries on. My records have no figure for what fingerprinting adds to a first download, where it happens while the file arrives. Two extra seconds when a download carries on seems small to me beside fetching several gigabytes. But I would not argue against someone who says that a wait is a wait. The honest answer is that I chose to spend it, and that a phone user who has already waited for a download should not then find out afterwards that the file was wrong.

## What I am not saying

This is not a judgement of llama.cpp. Downloading is a small part of it, and I have looked at one thing only: what each downloader does with a file once it has arrived, in the version I read. My measurement of the cost is from one phone.

If you are building a feature that downloads a model, the ask is small: work out the file's fingerprint, compare it with the published one, and throw away the file when they differ. [Llama Bro](https://github.com/whyisitworking/llama-bro) does it for you, and its code is there to copy.
