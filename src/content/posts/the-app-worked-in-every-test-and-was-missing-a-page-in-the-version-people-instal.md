---
title: The app worked in every test and was missing a page in the version people install
description: A web page built into my phone app loaded in every test and failed in the version people download. The cause was a file named relative to its code, and a tool that shrinks apps moved the code.
pubDate: 2026-12-06
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f213
  - docs/decisions.md#d174
asides: []
derived: []
---

[Llama Bro](/projects/llama-bro/) is like LM Studio for your phone: you download an AI model and run it on the phone, with nothing sent to a server. The ready-made app that comes with it can also share its model with a computer on the same Wi-Fi. To connect, you open a web page on the computer that the phone itself provides, the phone asks you to approve it, and the page is handed a key: a long password the computer then uses every time it talks to the phone.

In the version of the app people install, that page did not load. The computer's browser got back "pair.html is missing". In every test I had run, the page loaded.

## Why no test saw it

An Android app is built in two ways. The debug build is for developers and tests. The release build is the one you would install from a store. The release build runs through a tool called R8, which shrinks the app and renames its code to short, meaningless names so the file is smaller.

My tests ran the debug build, which R8 does not touch. So they ran the code with its real names, and the page was found.

## What went wrong

The page is a file stored inside the app, next to the code that serves it. The code asked for it by a short name, `pair.html`, which means "the file next to me". That works only while the code stays where it was.

In the release build, R8 renamed that code to `vk4` and moved it out of its folder. "Next to me" then meant the top of the app, so the code asked for `/pair.html`. The file was still in the folder it started in, `com/suhel/llamabro/server/pair.html`. The lookup found nothing.

I confirmed this from two records of the release build I made on 4 December 2026: R8's rename list, which shows the server's code turned into `vk4`, and the list of files inside the app.

## The fix

The file is now asked for by its full path from the top of the app, `/com/suhel/llamabro/server/pair.html`. A full path does not care where the code that asks for it ends up.

A fix like that is easy to undo by accident later. So the project's checks now include a test that fails if any lookup of a stored file uses a name that does not start from the top. The next short name fails the checks before it reaches anyone's phone.

## What I did not test

Only this app's release settings. Other apps set R8 up their own way. Any setup that moves code into a different folder would lose a file named like this one, but I did not check any.

Llama Bro's one other stored file was already named from the top, which is why this was the only one that broke.

If you ship an Android app, run your release build at least once through the path a user would take. A debug build can pass every test and still not be the app people get.

## The details, for engineers

The story above is complete without this section.

The lookup was `Pairings::class.java.getResourceAsStream("pair.html")`. `Class.getResourceAsStream` resolves a name without a leading slash against the class's package, so after R8 moved the class to the default package the lookup asked for `/pair.html`. A leading slash resolves from the root of the app, wherever the class goes.

The guard is `sdk/scripts/tests/resource-paths-test.py`. It finds every `getResource` and `getResourceAsStream` call in the SDK's and the demo's Kotlin source, follows a name held in a constant in the same file, and fails on any name that does not begin with `/`.

The full write-up is in [the record of the finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f213). The page itself is described in [the pairing decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d174).
