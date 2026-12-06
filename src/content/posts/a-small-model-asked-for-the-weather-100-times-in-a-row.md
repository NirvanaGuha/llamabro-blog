---
title: An AI model on my phone asked for the weather 100 times in a row
description: I gave three small AI models on a phone the same job, looking up the weather in Paris. One did it and answered, one made up a forecast without looking, and one asked again and again until my app stopped it. What each did, and how I showed it was not my code.
pubDate: 2026-12-06
type: breakdown
tags: [tools, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f27
  - docs/architecture.md#62-tools-run-automatically
  - docs/research/history.md#open-items
  - sdk/README.md#tools
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. One thing a chatbot can do is use a tool. You ask "what is the weather in Paris?", and the model cannot know that on its own, so it asks the app to look it up. The app does, hands the answer back, and the model replies in plain words.

I tested that on a OnePlus 13 with three small models, and gave all three the same job and the same weather lookup. They behaved in three different ways. One did it properly. One never asked and made up a forecast. One asked for the weather, got it, and then asked for the weather again, and again, until my code stopped it after 100 tries.

## The short version

- A tool is a job the app does for the model, such as looking up the weather. The model asks, the app does it and hands back the result, and the model then writes its answer.
- Qwen3.5 asked for the weather, got it and gave a correct answer.
- Gemma 3 never asked. It was never told the tool existed, so it invented a weather report.
- Llama 3.2 3B asked for the weather, got it, and asked again. It did that 100 times, until my app cut it off.
- I replayed the Llama case outside my app, on a computer, and it asked again there too. So the fault is in how that model behaves, not in my code.

## What a tool is, and how the loop works

A model can only produce text. It cannot check a forecast, open a file or send an email. A tool is how it gets those things done: the app tells the model "you may ask me for the weather", and when the model needs it, it writes a request instead of an answer.

Then a short back-and-forth follows. The model asks. The app looks up the weather. The app gives the result to the model. The model reads it and either answers, or asks for something else. I call this the loop, and Llama Bro's SDK, the kit a developer puts in their own app, runs it automatically. It stops when the model writes an answer with no further request in it, or after 100 rounds, whichever comes first. That limit is there for a reason this post is about.

## The test

I ran my acceptance test, the set of checks the SDK has to pass before I call it done, on the OnePlus 13, on the phone's main processor, using only the features an app developer would use. Among its checks, the test asks "what is the weather in Paris?", with one tool the model may call. I ran it on three models: Qwen3.5 (4B), Gemma 3 (4B) and Llama 3.2 (3B). The "4B" and "3B" are the size, in billions of numbers inside the model ([the full record](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f27)).

All three could chat, and all three stopped at once when the test told them to stop. The weather job is where they split.

## Qwen3.5: asked, then answered

Qwen3.5 asked the app for the weather in Paris. The app gave the result back. Qwen3.5 then wrote a correct answer and finished. This is what the loop is meant to look like.

## Gemma 3: never asked, so it made something up

Gemma 3 skipped the test, and not by choice. Each model comes with a template: a fixed layout for how a conversation is written out for it, which also decides whether a list of tools can be included. Gemma 3's template has no place for tools. So the program that runs the model left the weather tool out of what it showed Gemma. The whole question reached the model as 32 small pieces of text, and none of them mentioned a tool.

With no tool to ask, the model did what chatbots do and made something up: it wrote a weather report for Paris from nothing. Nothing was looked up.

Its template also refuses two messages from the user in a row, with the error "Conversation roles must alternate". That is a second, separate limit.

## Llama 3.2 3B: asked again and again

Llama 3.2 3B asked for the weather. The app looked it up and handed it back. And then the model asked for the weather in Paris again.

It did that after every result. The app answered each request and the model asked once more, until the loop hit its limit of 100 rounds and my SDK reported that it had stopped because of the turn limit.

```sketch
kind: flow
alt: Llama 3.2 3B asks for the weather, the app looks it up and returns it, and the model asks again, until the app stops it after 100 rounds.
steps:
  - { label: The model asks, note: for the weather }
  - { label: The app replies, note: with the result }
  - { label: The model asks again, tone: warm, note: until round 100 }
```

## Was it my code?

The obvious suspect was my own code. A bug in how it hands the result back could make a model think it never got one. So I tested that.

I took the second request, the one that carries the weather result back to the model, and sent it to llama.cpp's own server program on a computer. llama.cpp is the free, open-source program that does the work of running the model, and Llama Bro is built on it. This took my SDK out of the picture. I built that server from the same version of llama.cpp that Llama Bro uses.

The model asked for the weather again there too. I also tried the three ways of writing down the app's earlier message that my code might get wrong: leaving the text out, writing it as empty text, and writing a special "nothing" value. All three gave the same repeated request.

I had also set the model to make no random choices, so the same input always gives the same output. That is why a replay is a fair test: it is the same decision, made again. Taken together, this points at the model or its template, not at the SDK. My own notes say the same thing a second time: it repeats the request "as it does on upstream", which is the original llama.cpp, without my changes ([my notes on open items](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/history.md#open-items)).

## What I did about it, and what I did not

I did not fix it. There is nothing in my code to fix, and I list it as known and tolerated.

What the SDK does is limit the damage. The turn limit is why the app stopped at 100 rounds and did not go on indefinitely. The SDK also reports why it stopped, so an app can tell "the model answered" from "the loop was cut off". You can raise or lower the limit, and carry on after a stop.

I have not worked out what would make Llama 3.2 3B stop asking. One open question is whether the test should use the settings the model's makers recommend, which make some choices random. I tested with none. So I cannot say how it would act with those, only that it loops in the way I tested.

## What this does and does not show

This is one phone, one tool and one question, tested once on each model. Llama 3.2 3B looped on this question with these settings. I did not try other tools, other questions or other copies of the model, so I do not claim it loops everywhere. And Gemma 3 is not a worse model: it chats well in the same test. What it lacks is a template that carries tools.

The practical point for anyone adding tools to an app is smaller and more useful. Check that the model you picked has a template that carries tools, and put a limit on the loop. Both came up in this one small test.

## The details, for engineers

Everything above is the whole story. This section is the exact figures and the code.

- **The device.** A OnePlus 13, running on the CPU, through the public API only.
- **The models.** Qwen3.5-4B Q4_K_M, gemma-3-4b-it-qat UD-Q4_K_XL and Llama-3.2-3B-Instruct Q4_K_M. Q4_K_M and UD-Q4_K_XL name how each file is compressed.
- **Qwen3.5.** Called `get_weather {"city":"Paris"}`, then answered correctly. Loaded in 6.9 s.
- **Gemma 3.** Its template has `supports_tool_calls=false`, so that check was skipped. llama-server leaves the tools out of the prompt for this template (32 tokens), and the model invents a weather report. Loaded in 5.8 s.
- **Llama 3.2 3B.** Calls `get_weather` again after every result until `Done(TurnLimit)` at 100 turns. Loaded in 6.0 s.
- **The replay.** The second request, with the tool result, sent to a host `llama-server` built from the same tree. Same repeated call whether the assistant message has no `content`, `""` or `null`.
- **The loop.** The automatic loop stops when a reply has no tool calls, or after `maxTurns` (default 100) with `Done(reason = TurnLimit)`. `resume()` continues. This is the SDK's own description ([the design notes](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/architecture.md#62-tools-run-automatically)).

This is how a tool is registered in the SDK, from its guide:

```kotlin
val chat = model.conversation(system = "…") {
    tool("get_weather", "Current weather for a city",
        """{"type":"object","properties":{"city":{"type":"string"}},"required":["city"]}""") { args ->
        weather(args.string("city"))
    }
}
```

The SDK and its demo app are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
