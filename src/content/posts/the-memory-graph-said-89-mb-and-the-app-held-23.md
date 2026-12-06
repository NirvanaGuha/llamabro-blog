---
title: Android's test tool said my app took 89 MB of memory, but it was holding 23 MB
description: Android's standard performance test tool reported my app taking 56 to 89 MB of memory while the app itself held 10 to 23 MB. The gap was spare room Android sets aside, and it is a good reason to decide what a number means before you set a limit on it.
pubDate: 2026-12-06
type: opinion
tags: [testing, memory, methodology, Android]
sources:
  - docs/research/findings.md#f108
  - docs/testing.md#performance-budgets-perf
  - demo/benchmark/src/main/kotlin/com/suhel/llamabro/demo/benchmark/HeapSampler.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet, and it comes with a demo app anyone can install. Before I called the demo app finished, I gave it performance limits: how fast it starts, how smoothly a long chat scrolls, how much memory it may use. This post is about the memory limit, and about which memory number it should be set on.

My claim is simple. A memory figure on a graph is not one thing. Before you put a limit on it, or tell a manager it is going up, decide which of several things it is measuring.

## Two numbers for the same app

I tested on a OnePlus 13, with the same build of the demo app that people install, ten runs of each test. The test I care about here opens a chat of 300 messages and then writes a reply into it, piece by piece, at 60 tokens a second for 20 seconds. A token is the small piece a model works in, roughly a word or part of one, so that is a fast, steady trickle of text onto the screen. A fake AI model produced the text, so the figures are the app's own and the memory a real model takes is not in them.

Android's standard performance tool, Macrobenchmark, has a memory reading for this. Its middle reading (the median) was 56 to 89 MB, and it reached 139 MB at the end of the full set of tests. During a single reply the line did not sit still. It climbed from 19 MB to somewhere between 50 and 75 MB, dropped back, and climbed again, like the edge of a saw.

I also read it a second way, by asking the phone every half second how much of that memory the app was actually holding. That figure held at 10 to 23 MB. The middle of the highest readings across the runs was 21.2 MB.

So one reading put the app's typical figure as high as 89 MB, and the other said 23 MB at most. Neither was wrong. They were answering different questions.

## What the first number counts

The part of an Android app written in ordinary code keeps its working data in a block of memory called the heap. Android's runtime tidies it with a program called a garbage collector, which finds data nobody needs any more and frees it. That collector does not hold the heap at exactly the size of what is in use. It sets aside extra room on top of it, several times what is in use. The extra room grows while a reply streams in, and shrinks back after the next tidy-up. That is the saw.

Macrobenchmark's heap figure is the size of that set-aside block. The second figure, which Android's own `dumpsys meminfo` report calls Heap Alloc, is what the app holds inside the block. The first is a bigger and more jumpy number, and it is not the app getting hungrier.

What settled it for me was the flat line underneath. If the app were leaking, the lowest point of each saw would creep upwards from one run to the next. It did not. The ten runs happened without restarting the app, and the starting point stayed the same for all of them, so there was no leak, only the collector's spare room.

## What I did about it

The limit is 64 MB, and I decided on 11 November 2026 that it applies to what the heap holds, not to the set-aside figure. The app passes it at 21.2 MB. The test still reports the larger set-aside figure alongside it, so nobody has to take my word for the difference. Put on the larger figure, a limit of that size would have been a measurement of the collector's habits.

## The strongest objection

The set-aside memory is memory too. The phone's total is finite, and room the runtime has reserved is room nothing else can use at that moment. If a person has many apps open, a number that swings between 19 MB and 75 MB is not nothing, and a limit on only the smaller figure could hide that.

I agree with the first half of this, and it is why the larger figure is still reported. I do not have a measurement that says how much the headroom costs in practice, for example whether it ever contributes to Android closing an app. My records do not say, so I will not either. What I will say is that the two figures answer different questions, and each one is a fair limit for its own question: how much does the app hold, and how much room does it ask the phone for. Setting a limit on the second and reading it as the first is how you end up chasing a leak that is not there.

## What I would do again

Ask what the number is a count of before it becomes a limit, and read it a second way. Here the second way was a plain request to the phone, every half second, for the number I actually cared about. Then check that the floor of the graph stays flat across runs, because a saw whose bottom rises is a leak, and one whose bottom stays put is housekeeping.

The same care applies to other measurements I make: a speed that does not say what it was timed over is as ambiguous as a memory figure that does not say what it counts. The [speed-number post](/blog/tokens-per-second-is-the-least-interesting-number/) is the same argument about a different number.

Two limits on what I tested. This was one phone, with a fake model, so the memory the real model takes is a separate question that these figures say nothing about. And the full record, which also covers the other performance limits I checked, is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f108).
