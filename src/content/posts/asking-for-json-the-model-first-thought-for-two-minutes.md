---
title: I asked a phone's AI to fill in a form and it thought for nearly two minutes first
description: An app often needs the AI to answer in a fixed form, such as a name and an age, so the app can read it. On my phone the small models did that cleanly, unless they were left to think without a limit. What happened, why, and the two settings that avoid it.
pubDate: 2026-12-06
type: breakdown
tags: [llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f151
  - docs/research/findings.md#f143
  - docs/decisions.md#d63
  - sdk/README.md#typed-output-and-tools
  - sdk/acceptance/backends/src/androidTest/kotlin/com/suhel/llamabro/sample/TypedDeviceTest.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app, and a small library lets other apps do the same. This post is about one thing an app developer asks of the library: not a chat message, but an answer in a fixed form that the app can read.

An example. The app has the sentence "A person named Bob aged 30." and wants two separate pieces back: a name and an age, ready to put in a form. The form the answer must take is written in a common format called JSON, which is plain text with labels and values. It is easy for a program to read and awkward for a model to get right every time, so llama.cpp, the free program that does the work of running the model, can hold the model to it. More on how below.

On my phone this worked. Except in one setting, where the model spent nearly two minutes thinking about something else before it wrote the answer.

## The short version

- Some models think before they answer: they write out their reasoning first, then the answer. You can turn that off, or limit how long it lasts.
- With thinking off, or limited, the phone gave back the name and the age cleanly. I tried two models, a bigger one and a smaller one.
- With thinking on and no limit, the bigger model took 114 s, and wrote about 7,000 characters of reasoning, before it gave the right answer. The smaller one was still thinking when it hit its limit after 58 s, and gave nothing.
- The reason is that the rule about the form is only applied once the thinking is over. While it thinks, the model is not told what form the answer must take.
- If you want a fixed form from a small model on a phone, turn thinking off, or set a limit.

## What I asked for

I used two Qwen3.5 models, called 4B and 0.8B. The "B" is for billions: the numbers each model is made of. So 4B is the bigger of the two. Both were compressed to the same common, smaller size, and both ran on the phone's AI chip.

The test was one sentence, "A person named Bob aged 30.", and I asked for a name and an age back. I set the model to always pick its most likely next word, so that the same question gives the same answer each time. I let each answer run to a fixed length limit, so that a model that never stopped could not go on forever.

## With thinking off, or limited

With thinking off, both models gave back the name Bob and the age 30, ready for the app to use. With thinking on but limited to 256 tokens, the same. A token is the small piece a model works in, roughly a word or part of one. So the limit means: think for a couple of paragraphs at most, then answer.

Two details worth knowing:

- No answer came back broken. The library has a result for "the text arrived but could not be read as the form", and it did not appear once.
- The text of the answer is sometimes spread over several lines. The app reads it the same either way.

## With thinking on and no limit

This is thinking as an app gets it by default, with no limit set, so I measured it separately.

The bigger model, 4B, did not think about Bob. It thought about how to reply to a chat message. It drafted a reply to that message, then drafted it again, and went on like that. Nearly two minutes in, after about 7,000 characters of this, it wrote the right answer: Bob, aged 30. It got there, but it took 114 s.

The smaller model, 0.8B, did not get there. It was still thinking when it reached the length limit of 3,072 tokens, 58 s in, and returned no answer at all. The library reports this as an answer cut short, which is the right thing to do: it did not make up an answer.

I also ran the same test on a Mac's processor, with the 4B model and a 1,024-token limit. It ended at that limit, still thinking. So this is not something peculiar to the phone's chip.

## Why it thinks about the wrong thing

Holding a model to a form works like this. At every step the model picks its next piece of text from many possibilities. The rule, which llama.cpp calls a grammar, crosses off every possibility that would break the form. What is left can only be valid.

But llama-server, the part of llama.cpp that runs the conversation, applies that rule only after the thinking. I read its code to confirm that, and wrote it down as [a finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f143). The model thinks freely, then the form is enforced from the first word of the answer.

So the thinking happens without the model being told there is a form to fill. It sees a sentence about Bob and treats it as a chat message. By the time the rule applies it is too late to change what it has been thinking about. The rule makes the answer well-formed. It cannot make the thinking short.

## What I tell developers to do

[The library's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#typed-output-and-tools) says: for a call that wants a fixed form, turn thinking off, or set a limit. And word the instruction as the task ("Extract the person from: ..."), not as a chat message. That last part is the guide's advice, not something I measured. Another option is a field in the form for the model's reasoning, which gives it room to think inside the answer.

What I did not do is tell the model the form before it thinks, for example by putting it in the instruction. That would differ from how llama.cpp's own server behaves, and it needs a fair comparison of the two first. I have not run one, so I do not know whether it would help or what it would cost.

What this does not show: it is one sentence, with the model always taking its most likely word, on one phone and two models. It says that unlimited thinking can swallow the time, and that a limit of 256 avoided it here. It does not say 256 is the right limit for harder questions.

## The details, for engineers

The story above is complete without this section.

- Tests: `personWithThinkOff`, `personWithThinkOn` and `personWithThinkOnAndNoBudget` in `TypedDeviceTest`, run attended on the phone, each calling `generate<Person>`. The decision behind the typed API is [recorded here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d63).
- Settings: Qwen3.5 4B and 0.8B, Q4_K_M, greedy, 4096 context, on the phone's NPU. Think off and think on with a budget of 256 tokens, each with a 1,024-token output limit; and think on with a 3,072-token output limit and no budget. The Mac run used the CPU, with a 1,024-token limit.
- Results: clean `Value(Person("Bob", 30))` with Think off and with the budget, for both models; no reply was `Invalid`. Without a budget, 4B returned a `Value` after 114 s, and 0.8B returned `Incomplete(Length)` after 58 s.
- Cause: with a schema, llama-server builds a grammar that is not lazy: the thinking block, then the JSON, inside an optional fence. The model thinks before it is constrained.
- The settings, as `TypedDeviceTest` and the SDK guide write them:

```kotlin
reasoning { enableThinking = false }   // thinking off
reasoning { budgetTokens = 256 }       // thinking limited to 256 tokens
```

The same guide notes that a typed turn keeps the conversation's tools in the prompt but cannot call them.
