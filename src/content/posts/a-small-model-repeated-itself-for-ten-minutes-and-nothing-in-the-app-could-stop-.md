---
title: The smallest model on my phone kept repeating its answer until I pressed Stop
description: Llama Bro runs an AI chatbot on your phone. Asked a simple question, its smallest model often got stuck listing the same thing over and over, and only the Stop button ended it. What it looked like, where the fault was, and the length limit I added.
pubDate: 2026-12-06
type: breakdown
tags: [Llama Bro, testing, methodology]
sources:
  - docs/research/findings.md#f113
  - docs/decisions.md#d60
  - docs/research/findings.md#f137
  - docs/research/findings.md#f136
  - docs/decisions.md#d78
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running an AI chatbot on an Android phone itself, with nothing sent over the internet. You pick a model, which is the file that holds the AI, and chat with it like any other chatbot. It also has a Think setting, which lets the model write out its reasoning before it answers.

With the smallest model the app suggests, that reasoning went fine. The answer after it was the problem. On a OnePlus 13 I asked a plain question, and more often than not the model began listing the same things again and again and did not stop. Nothing in the app ended it. Only a person pressing Stop did.

## The short version

- A small chatbot can get stuck repeating itself, and when it does, it does not notice.
- On my test question the smallest model got stuck on three tries out of four. Once it was stuck, pressing Stop was the only way out.
- The part of the app that limits how long the model may think was working. The repeating happened in the answer, which that limit does not cover.
- I added two things: a length limit on every reply, with a Continue button for a reply that was merely long, and the setting the model's makers recommend against repeating.

## What I asked, and what happened

The question was "How many R letters are in strawberry? Think it through." The right answer is short: three.

The model was Qwen3.5 0.8B, which the app lists as Swift. It is the smallest of the models the app suggests. The app's Think setting has levels. Quick lets the model think for a short while and then makes it answer. Deep puts no limit on the thinking.

On Quick, the model finished once. It took 16.5 s in all, and the app showed "Thought for 9 s" above its answer. On the three other tries, it did not finish.

The clearest of those was the last one. The thinking ended normally: the app showed "Thought for 8 s". Then the answer began. It went through the letters of the word one at a time, in the form "1. s - s, 2. t - t, 3. r - 1st R", and when it reached the end of the word it started the list again from the top. It kept doing that for the whole 150 s my test script waited, and I have no sign it would have stopped.

Earlier in the same chat, an answer had looped in a different way: "Wait, is the 'r' in 'be'?" and onward, over and over, for more than ten minutes.

I also tried Deep. After 150 s it was still going. I cannot say from the record that it was repeating itself rather than thinking at length, only that it had not finished.

Pressing Stop ended every one of these at once. The app kept what the model had written so far and marked the reply as "Stopped".

## Where the fault was

My first guess was the thinking, because that is the part of a reply that can run long. The app can limit how long a model may think: when the limit is reached, it tells the model to stop thinking and start answering. In the clearest run the thinking was well inside Quick's limit and ended normally.

So the thinking limit was doing its job, and it was not the problem. The model was stuck in its answer, and nothing in the app limited how long an answer could be.

```sketch
kind: flow
alt: The thinking ended normally, then the answer repeated the same list until a person pressed Stop.
caption: The clearest run, Quick, on a OnePlus 13.
steps:
  - { label: The thinking ends, note: "Thought for 8 s" }
  - { label: The answer repeats the same list, note: For the whole 150 s the test waited, tone: warm }
  - { label: A person presses Stop }
```

That is why I decided it is not a bug in the thinking limit. It is a way a small model behaves. The record's own conclusion is that a loop is an ordinary event on a model this size, and the app should expect one.

## What other apps do

Before deciding, I read how ten other apps that run models locally handle this, on 14 November 2026. Reading their documentation and code, I found that four of them put no limit on how long a reply can be by default: Jan, Ollama, PocketPal and llama-server, the program Llama Bro itself uses underneath. Two do cap it, counted in tokens, the small pieces a model works in, roughly a word or part of one. GPT4All caps a reply at 4,096 tokens. Google's AI Edge Gallery caps it at 1,024 or 4,096, depending on the model. Only GPT4All has a guard against repeating on by default.

Services you reach over the internet, the research notes say, always cap the length of a reply.

I am not saying the other apps are wrong. My point is narrower: for a model this small, on this phone, I could see it matter.

## What I decided

Three changes, all made on 14 November 2026 ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d60)).

**A length limit on every reply.** Each Think level gets a limit on the whole reply, thinking included. When a reply hits it, the app stops the model, keeps what it wrote, and marks it "Stopped at the length limit." A loop now ends by itself instead of waiting for a person.

**A Continue button.** A length limit has a cost: it also cuts short a reply that was long but fine. So the last reply in a chat offers Continue when it was cut. One tap and the model goes on from where it stopped.

I checked that Continue works on the phone, with the same small model. A reply cut off while counting went on counting from the right number, with no restart and no repeat. A reply cut off in the middle of its thinking carried on thinking, then answered, and the whole thing matched the uncut reply word for word ([the test](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f137)). That test used a setting that makes the model give the same answer every time, which is easier than a real chat, so it shows that Continue works, not that it always will.

**The model's own recommended setting.** The model's makers publish settings on the model's page, and for this one they recommend a "presence penalty". That is a setting that nudges the model away from words it has already used. Llama Bro had been sending no such value, so the model ran on the generic defaults of the program underneath. Now each model the app suggests starts from the values its makers recommend, a person can change them in Settings, and a chat can change them again for itself. The same page warns that this smallest model loops more than its larger siblings.

## What I do not know yet

- I have not measured how often the loop happens now. The record shows the loop before the change, on one phone, with one question, in a handful of tries. It does not hold a new run with the penalty on and the limit in place. "Three tries in four" is what happened to one small model on one question, not a rate for chatbots.
- The length limit makes a loop end, but it is a blunt tool. It ends the reply at a number, wherever the model happens to be, and a person has to read what came before.
- The test's raw output was not kept. The numbers above, the "more than ten minutes" among them, come from the written record of the test, not from files I can show.

## The details, for engineers

Everything above is the whole story. This section holds the exact settings.

- **The test.** An end-to-end script drove the demo app on a OnePlus 13. The question is "How many R letters are in strawberry? Think it through." The script waited 150 s for a reply to finish.
- **What it recorded.** For Quick and for Deep, whether the reply was still going after 150 s, and whether Stop worked. Quick finished once in 16.5 s. Quick's thinking budget is 512 tokens, and the thinking in the clearest run ended inside it. Deep has no budget.
- **What the budget covers.** The Think levels set a budget for the reasoning only. Before the change, no level set a maximum for the reply, and the app had no repeat guard.
- **The limits.** A reply's limit is about 2,000 tokens for the answer plus the Think level's budget. In total that is 2,048 on Off, 2,560 on Quick, 4,096 on Balanced and 8,192 on Deep.
- **Continue.** The chat is sent again with the cut reply as its last message, and llama-server goes on writing it. This is llama-server's `prefill_assistant`. It continues the thinking if the answer is still empty, and the answer otherwise.
- **Settings.** Five values can be changed: temperature, top P, top K, min P and presence penalty, at three layers. The model's card sets the start, a model's own setting is over that, and a chat's own is over both. A value nobody set is not sent.
- **Reply length.** Since then, a person can choose it in Settings. Automatic keeps the limits above. Short is 1,024 tokens and Long is 8,192. No limit is there too ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d78)).
- **Left out.** The repeat penalty, DRY, XTC and named presets, and the card's values for pictures.
- **The other apps.** Of the ten read, only GPT4All has a repetition guard on by default, with a repeat penalty of 1.18 ([the survey](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f136)). I did not check the panels of every app, and the record lists which pages were missing.

The [record of the loop](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f113) is in the Llama Bro repo, and so is the demo app, which anyone can install.
