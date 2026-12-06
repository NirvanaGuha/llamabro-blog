---
title: An AI model's download should carry the settings its makers recommend, and mine did not
description: A model's makers say which settings for choosing its words suit it best, but the file you download often leaves them out. Then every app has to keep its own list, and I think the people who publish the files should fix that.
pubDate: 2026-12-06
type: opinion
tags: [Llama Bro, sampling, defaults, GGUF]
sources:
  - docs/research/findings.md#f17
  - docs/research/findings.md#f16
  - docs/research/findings.md#f146
  - docs/research/findings.md#f113
  - docs/decisions.md#d18
  - docs/decisions.md#d60
  - docs/decisions.md#d79
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
derived: []
asides: []
---

The people who publish the file you download to run an AI model should put the model's recommended settings, the ones that shape how it picks its words, inside that file. A program that reads the file can then use them with no help from the app. The file I checked, for a model called Qwen3.5 4B, has none, so every app that runs it has to carry its own list.

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. This post is about one small part of that: what a model does before you have touched any setting.

## What the settings are

When a model writes a reply, it does not always take its single most likely next word. A few dials decide how adventurous it is. One, called temperature, makes the choice more varied when it is higher and more predictable when it is lower. Another, called presence penalty, nudges the model away from words it has already used, which helps against repeating itself. A model's makers test it and say which values suit it. Qwen3.5 4B's own page lists them, with one set for when it thinks before answering and a different set for when it answers straight away.

## The file can carry them, and the program uses them

A model is one large file. Besides the numbers the model is made of, the file holds a set of labelled entries about itself, the way a photo carries its date. One family of entries is for recommended settings. llama.cpp, the free open-source program that does the work of running the model and that Llama Bro is built on, knows these entries. When it loads a file that has them, it uses them as the starting values, unless the app has set that value itself. [My notes on this are here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f17).

That is the design I would want. The author of the file writes the settings once, and every app gets them. Llama Bro's SDK, the library a developer builds an app with, follows it: its default is the file's values, and where the file has none, the ones that llama-server uses. llama-server is the ready-made server program that comes with llama.cpp. The SDK has no settings written in for any particular model.

## Mine had none

I read the entries in the copy of Qwen3.5 4B published by Unsloth, a group that prepares models for programs like llama.cpp. The file has 48 entries. None of them is a recommended setting. The values exist, on the model's page, but not in the file.

That was not a one-off. I also checked Hugging Face, the website where most open models are shared, for how often these values can be read by a program. Of six other models I looked at, four carry them in a settings file next to the model, and two carry none. Qwen3.5 4B has no such file either, so its values are only in the page's text. Of three popular uploads of models in this same kind of file, one carries them in the file, and it is set to always take the most likely word. The other two carry none. That is a small sample, read on 15 November 2026, and I would not draw a rate from it. It was enough to show I could not count on a file having them. [The full record is here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f146).

## What that costs an app

Without the values, a model runs on llama-server's general-purpose ones. Those are a temperature of 0.8 and a choice among the 40 most likely words, with no presence penalty. They are not what the Qwen3.5 page asks for. For the thinking mode it asks for a temperature of 1 and a presence penalty of 1.5. For answering straight away it asks for a temperature of 0.7 and the same penalty.

So the Llama Bro app keeps a catalog. For each model it suggests, the catalog holds the values from the model's page, with one set per mode where the page gives two. Every model starts from them. A person can change them for one model or for one chat, and a button puts them back. [The decision is written up here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d60). A value nobody has set is not sent at all, so a model file that does carry its own still gets to use it.

I built this after the smallest model I suggest, Qwen3.5 0.8B, got stuck. Asked on a OnePlus 13 to count the letter R in "strawberry", it finished once in four tries. On the other three its answer went round in circles until I pressed Stop. On the same chat, one answer had gone on that way for more than ten minutes. The app had no limit on a reply's length and nothing to discourage repeating. The model's page recommends the presence penalty and warns that this size gets stuck repeating more than the larger ones. So I added both: the page's penalty, and a length limit that ends a reply by itself instead of waiting for Stop. My records do not measure the two apart, so I cannot say how much of the change is the penalty's doing and how much is the limit's. [The loop is written up here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f113), and [the story of it is in an earlier post](/blog/a-small-model-repeated-itself-for-ten-minutes-and-nothing-in-the-app-could-stop-/).

The catalog works, but I have to keep it right by hand, and it covers only the models I suggest. Any other model gets whatever its file or llama-server provides.

## The objection

The fair objection is that a file is the wrong place for this. Qwen3.5's page gives two sets of values, depending on whether the model is thinking, and one default in a file cannot say "it depends". I have not checked whether the entries can hold two sets. The settings file next to the model on Hugging Face holds one.

There is also a risk in the other direction. A file's values are what the program uses at load, and they can differ from the original model's page. One upload I read is set to take the most likely word every time. An app that replaced the file's values with the page's would undo a choice its author made. So Llama Bro's SDK can [report both, each labelled by where it came from](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d79), and leaves the choice to the app.

I think both points argue for a better file, not for no values in it. Even one default would beat none, and a person who wants the other mode can still change it.

## What I did not test

I did not test whether the settings change how good the answers are. I also looked at one model's file in detail and a handful more on Hugging Face, so I do not know how common the missing values are across the files people actually download.

I do know what the missing values cost me: a catalog to maintain for every model I suggest, and a gap for every model I do not suggest. The program that loads the file already knows what to do with the values. The files only have to say them.
