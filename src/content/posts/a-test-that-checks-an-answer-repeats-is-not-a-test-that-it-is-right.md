---
title: A test that checks an answer repeats is not a test that it is right
description: Two of my tests on a phone's graphics chip passed while the chip answered every question with a row of eights. Why checking that an answer repeats proves so little, and the one-line question that would have failed.
pubDate: 2026-12-06
type: opinion
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f71
  - docs/research/findings.md#f75
  - docs/research/findings.md#f65
  - docs/research/findings.md#f63
  - README.md#supported-hardware
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. A phone has several chips that can run a model, and I wrote tests to check that each one works. For a while, two of those tests said the phone's graphics chip was fine. It was answering every question with "8888888".

My claim is this: any test of what an AI model says must ask something that has one correct answer, and check for that answer. Checking that the model says the same thing twice is not a test of whether it is right.

## How a test can pass on nonsense

An AI model can be set to give the same answer every time it is asked the same question. That is useful for testing, because you can then compare one run with another. So I wrote tests that ran a question twice on the graphics chip and checked that the two answers matched. Both ran, both matched, both passed.

The answers matched because they were the same row of eights. The graphics chip on my OnePlus 13 does one small calculation wrongly, and some models run into it. For the model I was testing, the result was "8888888" in answer to anything. A chip that does that every time is perfectly consistent. The two earlier checks, one run while measuring the chip's speed and one run while testing how an app picks a chip, only compared the chip's replies with each other. In my own notes I wrote down the flaw as I found it: identical garbage passes both ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f71)).

The second of those checks is a test that ships with the SDK, the part developers put inside their own apps. Its name even said what it looked for: it checked that the graphics chip "loads and is deterministic", which means it loads and repeats itself. The story of how I found the real cause is in [another post](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/). This one is about the test.

## The question that fails

The rewritten test asks the model to finish "The capital of France is", and requires the word "Paris" ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f75)). Before the fix, the graphics chip answered "88888888", and the test failed, as it should. It is one short sentence. The test still checks that the answer repeats, but only once it has checked that the answer is right.

What makes it work is that a person can mark it. Nobody needs to know how a model works to see that "88888888" is not Paris. A test is only as good as its idea of a right answer, and "the same as last time" is not an idea of a right answer. It is an idea of a stable one.

This matters beyond my project. A green tick on a model test tells a manager that someone looked and it was fine. If the test only checks for repetition, the tick means that the thing is consistent, and nothing about whether it is useful. The two meanings feel the same on a dashboard.

## The fair objection

The strongest objection is that you cannot always ask for one correct answer. A model does not always give word-for-word the same answer on every chip. My plan for the graphics chip said to expect that. When I compared its answers with those of the phone's main processor for two models, one matched and the other did not, and I wrote that down as expected ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f63)). So an exact match against the main processor could fail on a chip that works. And long answers are open: there is no single right way to describe the sea.

I agree with the first part, but my own record is a warning about it. The answers that did not match were the rows of eights. I had explained away the fault as an expected difference ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f71)). Once it was fixed, that model's long answer on the graphics chip was word for word the main processor's. That is why my notes say that comparing the two chips is only a fair test for a model where I have seen them agree. It is a second check, not the first.

I do not agree that this lets you off. Comparing with the main processor is one way to find a right answer, and the question with one right answer is the simpler way. A short factual question has an answer every chip should get, whatever else differs between them. Open questions can be left to people reading the output. The test for the machine should be the narrow one that a wrong chip cannot pass.

## What it did not prove

This is an argument from one phone and one fault, so I will not stretch it. The "Paris" test is not a test of whether a model is good. A model could say "Paris" and still be wrong about the next question. It catches a chip that gives nonsense, and it would have caught mine. A bug that damages answers more quietly would need more questions.

I have also only seen the graphics chip fail this way on the OnePlus 13. I do not know how many other phones do it. That is a reason for more tests that look at the answer, not fewer.

## What I would do now

For every test that runs a model on a phone, I ask two things. Would this test fail if the model said "8888888"? And could I explain, to someone who knows nothing about AI, what the test thinks a right answer is? If either answer is no, the test is checking that the machine is steady, not that it works.

The tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro). A related post, on why I make a new test fail on purpose before I trust it, is [here](/blog/a-test-you-have-never-seen-fail-is-not-a-test/).
