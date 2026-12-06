---
title: Adding one option to a software kit should not break every app that uses it
description: A phone app asks an AI model a question by filling in a form. Mine had 11 settings and the engine underneath accepts 69. I built the form so that adding the other ones cannot break apps that already exist.
pubDate: 2026-12-06
type: opinion
tags: [methodology, Llama Bro]
sources:
  - docs/research/findings.md#f37
  - docs/research/findings.md#f45
  - docs/research/findings.md#f46
  - sdk/README.md#request-options
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Part of it is a kit that other developers put inside their own apps, so that their app can talk to a model. My claim in this post is about any such kit: the forms an app fills in to ask for something should be built so that the kit can add options later without breaking the apps already out there.

## The form that was about to break

To ask a model a question, an app fills in a form. The form holds the question, and a set of settings that steer how the model words its answer, such as how adventurous it is allowed to be. Developers call those sampling settings. My form had 11 of them.

Underneath the kit is llama-server, a ready-made program from the makers of llama.cpp, the free engine that runs the model. Its list of things you can ask for has 69 fields in use (a 70th is written into its code but switched off), and about 30 of them are sampling settings. I had typed in 11. The other ones were going to come, which meant the form was going to grow.

I wrote the form as a plain Kotlin data class, which is the ordinary way to do it in that language: a fixed list of blanks, in a fixed order. That is a trap, and nothing warns you about it. Adding one blank changes the shape of the form. An app that was built against the old kit and is then run with the new kit looks for the old shape and fails while it runs, not while it is being built. This part of my finding comes from reading the code, not from watching an app crash, and I also found that [nothing in the project would have caught it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f37).

## What I did instead

I changed the forms that will grow so that an app names only the blanks it wants to fill, and the kit fills in the rest. Developers call this a builder. This is from the kit's guide:

```kotlin
chat.send("…") { sampling { temperature = 0f } }   // this send only
```

Because an app never fills in the whole form in order, a new blank cannot shift anything the app already does. Small forms that will never grow stayed as they were.

Two things made me trust it. First, before the change I recorded nine complete requests exactly as the old code sent them, covering every setting the old form had. The new code sends the same nine, byte for byte, with one deliberate difference that I wrote down. Second, I then added 20 more settings, which makes 31. Those 31 and seven more fields, such as the words that tell the model to stop, now have their own blank or are filled in by the kit itself. The other 31 of the server's 69 can still be sent through a catch-all slot, each with its reason written down, and a test fails whenever the server adds a new field, so none of them is forgotten ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f46)). I also ran five new requests, each using a few of the new settings, with the model's random choices pinned so the same request always gives the same answer, against both the kit and the real llama-server. Every answer matched.

## A check that fails when anyone changes the shape

A rule that depends on remembering is not a rule. So I wanted the build to fail whenever the parts of the kit that apps can call change without a person choosing that. Two tools exist for this: one built into Kotlin 2.3.10, and the Binary Compatibility Validator, version 0.18.1. Both write down every part of the kit an app can call and compare that list with the last one that was approved.

Neither worked on my kit. Android's build tool, in its ninth version, now includes Kotlin support itself, so it no longer switches on the add-on, called a plugin, that both tools look for. Kotlin's own tool cannot find the switch it needs and stops with an error. The other one loads and quietly does nothing. I got the second one working by wiring its steps by hand into the build. To prove it could fail, I added one new public function and the check stopped the build. The list it keeps has 72 building blocks an app can reach, which developers call public classes ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f45)). A deliberate change is now one command and a reviewed difference committed beside the code.

The same check showed a second, smaller trap. Every form has a piece of code that creates it, called a constructor. Marking that piece private, to hide it from apps, made Kotlin's compiler (the tool that turns code into a working program) quietly add a public one anyway. Marking it internal, which means visible inside the kit only, does not, so the list now shows only what an app can really use.

## The strongest objection

This costs more. Builders are more code to write than a data class, and the hand-wired check is a workaround that I will drop once Kotlin's own tool supports the new Android build. It also only protects the kit as it stands: a check on the shape of the forms says nothing about whether a changed setting behaves the same.

I accept all of that, and I do not apply it to every type. Where a type is small and will not grow, I kept the plain data class. The rule is for the forms you already know will gain options, because those are the ones where the cost arrives later and lands on someone else's app.

## What I tested and what I did not

One kit, one set of forms, checked against one version of llama-server. I did not build an old app and watch it fail against a new kit. The claim that it would is from how the code changes shape, and from the finding that no check in the project would have raised it. I think that is enough to build the check first. If a kit of yours has a form with 11 blanks and a server with 69, it is worth doing before you add the twelfth.
