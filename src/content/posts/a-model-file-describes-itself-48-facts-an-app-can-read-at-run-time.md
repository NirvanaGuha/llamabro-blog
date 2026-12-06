---
title: What an AI model's file says about itself, and what it leaves out
description: The file of a four-billion-number model carries 48 labelled facts about itself, enough for an app to tell what it can do once it is loaded. It does not carry everything, so Llama Bro's demo app still keeps a short list.
pubDate: 2026-12-06
type: note
tags: [GGUF, Choosing models, Llama Bro]
sources:
  - docs/research/findings.md#f16
  - sdk/README.md#loading
  - sdk/README.md#pictures-and-speech
  - docs/research/findings.md#f17
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/chat/ModelSenses.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. If you build an app that lets people pick a model, you soon want to know things about each one: how long a conversation it can hold, whether it can look at pictures, how it expects to be spoken to. The obvious way is to keep a list in your app, one row per model, and update it by hand. I found that a good part of that list is not needed, because the model's file already says. Not all of it, though.

## What is in the file

A model is one big file, and the format Llama Bro uses is called GGUF. Besides the numbers the model is made of, a GGUF file carries a set of labelled entries about itself, the way a photo carries its date and camera. Every one of them can be read from the running app.

I looked inside the copy of Qwen3.5 4B put out by Unsloth, a group that repackages models in this format. It is a model of four billion numbers. Its file has 48 of these entries. Among them are:

- **Its family.** The file names its design as `qwen35`.
- **How much it was built to hold.** How much of a conversation it can keep in mind at once: 262,144 tokens. A token is the small piece of text a model works in, roughly a word or part of one.
- **Whether it can draft ahead.** The entry `nextn_predict_layers` is 1. That means the model has a part built to guess ahead, past the next piece of text, called multi-token prediction.
- **How its layers are arranged.** The file records a hybrid layout, one that is not made only of the usual kind of layer.
- **How it cuts text into pieces**, the chat template (the format it expects a conversation in), its licence and the project it was built from.

None of that came from a table I wrote. It came from the file.

## What the app does with it

Once a model is loaded, Llama Bro's SDK, the library a developer builds an app with, hands back a `model.info`. It holds the typed answers an app is likely to want, such as how much the model was built to hold and whether it takes pictures, and also every entry in the file, by its label, as text.

Whether a model takes pictures or sound is read as `model.info.supportsVision` and `supportsAudio`. A model that speaks lists its voices in `model.info.voices`. So a screen can show or hide a photo button, or a microphone, by asking the model it has just loaded, instead of looking it up in a table the app keeps.

## What the file does not say

That is not everything an app needs. The same dump of that file has no recommended settings in it, the values a model's maker suggests for how adventurous its answers should be. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f17) says those values have to come from the app or from a catalog.

Llama Bro's own demo app keeps exactly such a short list. For each model it knows by name, it holds a friendly name, who made it, what it is best for, its size and the settings from the model's card. To decide whether to show the photo button for a model that is not loaded, it uses what it read from that model's file once the file was on the phone, or what the model said on its last load. Only when it has neither does it fall back on that list. Once the model is loaded, it asks the model.

So the claim I can stand behind is narrower. What a model can do can be read from its file once it is loaded, and an app does not need to hand-keep that. A list is still worth keeping for what the file leaves out. [The finding about the file](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f16) is on GitHub.

## What I did not test

This is what the file says about itself, read once from one model. I did not check the entries against how the model behaves, and I looked inside one file, so I cannot say whether other people's files carry more entries, or the settings this one leaves out.
