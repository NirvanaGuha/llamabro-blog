---
title: The phone said it was cool. The battery was hot, and my speed tests came out too slow
description: Android's own heat reading told me my phone was cool enough to test. It was not, the phone read text aloud more slowly than it really can, and I lowered a pass mark on that result. Here is what I check now, and why.
pubDate: 2026-12-06
type: opinion
tags: [benchmarking, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f219
  - docs/decisions.md#d258
  - docs/decisions.md#d260
  - docs/research/findings.md#f224
  - research/ph/hexagon2/cpu-ab.sh
  - docs/research/findings.md#f6
  - docs/research/history.md#working-method
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. I test it by timing things on a real phone, and a phone slows itself down when it gets hot. So before each test I wait for it to cool.

My claim in this post is that the heat reading Android gives you is not enough to decide when a phone is cool. I relied on it, it let a hot phone through, and I changed a pass mark because of the numbers that followed.

## What happened

Android reports a heat level for the whole phone, a small whole number. My tests waited until it said 1 or lower before each run. That seemed careful.

The test in question made the phone read text aloud with a speech model, running on its AI chip. The measure is how fast it speaks, counted in "times real time". At 1.5 times real time it makes one and a half seconds of speech for every second it works. My automatic check for this had a pass mark of 1.5.

I had just moved to a newer version of the free program Llama Bro is built on, and the speech came out slower: 1.50 to 1.59 times real time. On a slightly warmer phone that would fail the check. I took the whole drop for a real slowdown in the newer version, accepted it, and lowered the pass mark to 1.4 ([the decision I took](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d258)).

The same evening I looked again. Android's heat level said the phone was cool, but its battery was still hot. I waited until the battery was at 40 °C or less as well, and ran the same build again. Now it spoke at 1.76 to 1.83 times real time ([my note on the correction](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f219)).

So the first numbers were wrong, and I had already acted on them. The pass mark went back to 1.5, and my checks now wait for the battery to cool too, for up to ten minutes before giving up ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d260)).

## It is not only the AI chip

The phone's ordinary processor does the same thing. I compared the older and the newer version of the program on it, with the same model, in two rounds. In each round both versions ran once, taking turns, and each run started only after Android's heat level was 1 or lower and the battery was at 40 °C or less. The test times how fast the phone reads a document, counted in tokens a second, a token being the small piece a model works in, roughly a word or part of one. The older version read it at 60.9 tokens a second in the first round and at 42.2 in the second: the same software, a third slower. Taken across both rounds, the two versions were level ([the note](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f224)).

The cause is that long, steady work heats the processor during the run itself, which no reading taken before the run can see. A figure from a single run is partly a measure of how hot the phone happened to be. That is why the speed in my README is now the middle of three rounds.

## What I do now

I had a rule for this from early on: the phone slows down under long, steady work, so the two things being compared take turns inside each round, and only numbers from the same round are compared ([the first note](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f6)). Taking turns keeps a comparison between two versions fair, and in these tests the order reversed in the second round, so neither version always got the cooler turn. It does not protect a single number held up against a fixed pass mark, and that is the kind of number that went wrong here.

What I add is a second check before each run, on the battery's temperature as well as Android's heat level. If I publish a speed, or set a pass mark from one, I want to know the phone was cool by two different measures.

## The fair objection

The objection is a good one. A real person's phone is warm too: after a long chat, for one. A speed measured on a cooled phone flatters what you will see.

I agree: because I wait for the phone to cool, my numbers are better than what you will see in ordinary use. But the alternative is worse. A warm phone gives an answer that depends on how warm it happened to be. The first speech result made the newer software look much slower than it is. Part of the drop is real: one of the newer version's default settings costs about 13% of the speech speed, measured with the battery cool. The rest was heat. A figure you cannot repeat tells a reader nothing, including about a warm phone.

So the cool figure is the repeatable one, and it is the best case. What a reader should ask of any phone benchmark is how the author knew the phone was cool, and whether the versions took turns inside a round. I did not ask the first question of myself, and a pass mark moved because of it.

I tested one phone, a OnePlus 13. I do not know how other phones report their heat, or whether the battery is the right second thing to watch on them.
