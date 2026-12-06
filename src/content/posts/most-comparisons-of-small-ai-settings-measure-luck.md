---
title: My test of a small AI tweak was measuring luck, not quality
description: I wanted to know whether two small changes to how an AI picks its words made it worse at maths. Run again with only its random choices changed, the test already gave a different result on about 1 answer in 20. Here is why I stopped it.
pubDate: 2026-12-06
type: opinion
tags: [methodology, benchmarking, Llama Bro]
sources:
  - docs/research/findings.md#f13
  - docs/research/findings.md#f12
  - docs/research/findings.md#f21
  - docs/decisions.md#d18
  - research/p0/README.md#method
  - research/p0/README.md#result
derived:
  - { value: "4", from: "200 * 2 / 100" }
  - { value: "10", from: "200 * 5.2 / 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. While building it I wanted to change two small things about how the model chooses its words, and I wanted to know whether the changes made its answers worse. I set up a test. Then I measured how much the test disagreed with itself, and stopped it.

My claim is that a test of a small change is worth nothing until you know how much it disagrees with itself. Mine disagreed with itself by more than the difference I was looking for. I can only show that for my own test, on one model, but it is the first thing I would now check in any other.

## How a model picks a word

A chatbot writes one small piece at a time. These pieces are called tokens, and a token is roughly a word or part of one. For each piece, the model produces a ranked list of candidates with a chance beside each. Something then has to choose from the list, and it does so partly by rolling dice. That is why you can ask a chatbot the same question twice and get two different answers.

The rules for the choice are called the sampler. They are a series of steps applied one after another. One trims the list to the likeliest candidates. Another is a penalty that makes the model less likely to repeat a word it has already used. The dice are controlled by a number called a seed. The same seed gives the same rolls, so the same question gets the same answer again.

I was considering two changes. [llama.cpp](https://github.com/ggml-org/llama.cpp), the free program that does the work of running the model, runs those steps in one order, and another widely used program, vLLM, runs them in a different one. The first change was to use the other order. The second was inside the penalty: llama.cpp also counts the words of your question when it discourages repetition, and my candidate counted only the words of the answer. Both were small. Would either make the model worse?

## What the test said about itself

The test was a public set of maths word problems called GSM8K. I used 200 of them, on one model, Qwen3.5 4B, compressed to fit a phone, running on my Mac. Each problem was run with up to three different seeds. Before comparing anything, I ran the unchanged program to see what a normal score looks like. [The result](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f13):

- It got 91.8% right, over 487 answers to the 200 problems.
- 3.9% of the answers hit the length limit I had set, 2,048 tokens, and were cut off. The middle answer was 409 tokens long.
- When the same problem was run again with the next seed, it changed between right and wrong 5.2% of the time.

That last figure is the one that matters. Nothing about the model had changed between those runs. Only the dice had. Yet about 1 answer in 20 changed anyway. Across 200 problems, that is about 10 answers moving with each new seed, some from right to wrong and some the other way.

Now put the change I wanted to detect next to it. A difference of 2 percentage points in the score, on 200 problems, is 4 problems. With about 10 answers moving on the dice alone, a gap of 4 could easily come from a new seed rather than from the change. If one of my changes had scored 2 points lower on those 200 problems, it would have told me nothing.

## What it would take

To see a 2-point change reliably, my notes say you need on the order of a thousand problems, each run with several seeds. That is hours of computing. On the Mac, the model writes about 95 tokens a second in total with 16 answers going at once, and an average maths answer is about 400 tokens, so one run takes about 4 seconds. At that rate, 2,400 runs take about 3 hours.

For the first change, even that would have been wasted. At the model's recommended settings, two of the steps in the sampler do nothing at all, so the two orders come down to the same steps in the same order. [The note I wrote at the time](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f12) says a test at those settings only measures noise: any difference it found would be the dice.

For the second change, a big enough test could have given an answer. My conclusion at the time was that changes like this are not worth hours of testing unless something gives a reason to make them, and nothing had.

## The objection

The fair objection is that this was just a small test. Run enough problems and enough seeds and the luck averages out. That is true, and it is the point. A real comparison has to be big enough that the difference you are looking for is larger than the shake you get from the dice, and you only know how big that shake is if you measure it. A score on its own does not tell you. A gap of a point or two means something only next to how much the same test moves when nothing has changed.

There is also a cheaper way to ask the question, which my notes point to and I did not run. Skip the dice. Ask the model for its full ranked list of candidates before it chooses, and compare the lists from the two settings directly. A list does not change between seeds, so there is no luck in it.

## What I decided

I stopped the test and did not ship either change. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d18) is that Llama Bro keeps the original llama.cpp's choices, so it behaves the same as the original program does.

This was one model, one set of 200 maths problems and one Mac. The numbers will differ on other models and tests. What I would carry to any of them is the measurement I made first: how much the test disagrees with itself, before I trust it to compare anything.
