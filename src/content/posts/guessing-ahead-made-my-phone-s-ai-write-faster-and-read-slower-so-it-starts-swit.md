---
title: Guessing ahead made my phone's AI write faster and read slower, so it starts switched off
description: Letting an AI model guess its next words made it write faster on a phone's AI chip and read the question more slowly. The whole request took 8.2 seconds against 8.6. I still ship the setting switched off, and this is the rule I am following.
pubDate: 2026-12-06
type: opinion
tags: [speculative decoding, methodology, NPU, GPU]
sources:
  - docs/research/findings.md#f221
  - docs/research/findings.md#f222
  - docs/research/findings.md#f67
  - docs/research/findings.md#f68
  - docs/decisions.md#d261
  - docs/decisions.md#d256
  - research/ph/hexagon2/results-2026-12-04.md
  - research/ph/gpu-drafting/results-2026-12-04.md
derived:
  - { value: "0.4", from: "8.6 - 8.2" }
  - { value: "5", from: "(8.6 - 8.2) / 8.6 * 100" }
  - { value: "14", from: "(1 - 0.86) * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. It has a setting that lets the model guess ahead, and I ship it switched off. My rule is that a feature which wins one measurement and loses another starts off, and an app has to ask for it.

The setting is a good test of that rule, because the newest numbers make it look close.

## What guessing ahead does

A model normally writes one small piece at a time, roughly a word or part of one. These pieces are called tokens. Each takes a full round of the model's work. Guessing ahead means the model proposes the next few pieces and then checks them all in one round. Right guesses are kept, so the answer can arrive sooner. The usual name for this is drafting.

A model does two jobs for every request. It reads what it was given, your question and anything that comes with it. Then it writes its answer. Nothing appears on screen until the reading is done. Drafting changes both jobs, and not in the same direction.

## The phone's AI chip: faster to write, slower to read

I measured this on my OnePlus 13, on the chip built for AI, with a model called Qwen3.5 4B. The request was 2,048 tokens to read, which is a few pages, and an answer of up to 128 tokens. I ran it twice, the second time in reverse order. Before each run the phone had cooled down.

| | Guessing ahead off | Guessing ahead on |
| --- | --: | --: |
| Reading, tokens a second | 1,625 to 1,631 | 1,396 to 1,407 |
| Writing, tokens a second | 17.4 | 19.1 |
| The whole request | about 8.6 s | about 8.2 s |

Writing is 10% faster. Reading is about 14% slower: 0.86 of its normal speed. That is already better than what I shipped before. On an older build of llama.cpp, the free, open-source program Llama Bro is built on, I used a small change of my own to make guessing work at all, and reading with guessing on ran at 0.74 of normal. The newer build handles the case properly. That is other people's work, and it is good.

The whole request also comes out ahead, 8.2 seconds against 8.6.

## The objection

So why not switch it on? Faster overall is faster. That is the strongest case against my rule, and I will put it at full strength: the one number a person feels is the wait, and the wait got shorter.

My answer is that it got shorter by 0.4 seconds, about 5%. That is two rounds of one request on one phone. I would not stake a default on a gap that small. The two halves also tell different stories. The reading half got worse, and it is the half where the screen shows nothing at all. The writing half got better, and by then words are already appearing. That is my reasoning about how it feels, not something I measured. What I did measure is that the test has a winner and a loser inside it, and I measured it at one size of question and one length of answer.

## The graphics chip: slower to write, every way

On the phone's graphics chip the picture is simpler. Without a fix, every kind of drafting crashed the app before the answer was written. The developers of llama.cpp have proposed a fix that they have not yet accepted. I copied it into my build to test it, and it stops the crash. With it, every kind of guessing writes slower than not guessing.

Asked to summarise about 3,000 characters of text, plain writing ran at 16.2 tokens a second. With the model's own guessing it managed 8.4. With a second, smaller helper model doing the guessing, which I [wrote about separately](/blog/a-helper-model-that-guesses-the-next-words-sped-up-one-kind-of-answer-and-needed/), it managed 6.8. For a request that asks for an answer in a fixed data format, plain writing ran at 15.8, and the three kinds of guessing I tried ran at 14.3, 12.5 and 12.0.

```sketch
kind: bars
alt: Writing a summary on the graphics chip runs at 16.2 tokens a second with no guessing, 8.4 with the model's own guessing and 6.8 with a helper model guessing.
caption: Qwen3.5 4B on a OnePlus 13's graphics chip, one request per case.
unit: tokens a second
bars:
  - { label: No guessing, value: 16.2, tone: soft }
  - { label: The model's own guessing, value: 8.4, tone: warm }
  - { label: A helper model guessing, value: 6.8, tone: warm }
```

Nothing wins there. I decided to keep skipping the graphics chip when an app asks for drafting, and to leave the fix in my research notes rather than in Llama Bro, so there is no extra change to llama.cpp to keep up for a feature that loses on that chip. The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d261) has the reasoning.

## Why a default should work this way

A default is what someone gets who never chose. They did not read my benchmark, and they do not know whether their app is about long documents or short chats. If the setting is on and loses, they pay for it without knowing. If it is off and would have won, they lose a little and can fix it with one line, because the setting is there for any app that knows its own workload.

So the rule is about who bears the risk. The app developer who has measured their own requests can switch it on. Nobody should have it on by accident. A feature has to win both reading and writing before it earns the default, and this one wins one of the two.

I am not saying it never pays. An earlier test, on an older build and with the model guessing four pieces at a time rather than the three used above, found writing about 1.5 times faster when the answer was in a fixed data format, the kind one app hands to another to act on. The [report on that test](/benchmarks/guessing-ahead-speeds-up-fixed-format-answers-by-half-on-the-phone-s-ai-chip-and/) has the figures. I have not repeated it on the newer build, so it is not a like-for-like comparison with the numbers above. If your app mostly asks for that kind of answer, measure it and turn it on.

## What would change my mind

Reading has to stop losing on the AI chip, and drafting has to stop losing on the graphics chip. I will test both again at the next move to a newer llama.cpp. Until then, the setting stays off.
