---
title: Why a web page with the right password is turned away by a server that says it accepts anything
description: A web page that sends a password to the original AI server program is stopped by the browser before its question leaves, because the server's "anything goes" answer leaves the password out. The server Llama Bro runs on a phone names what it accepts instead.
pubDate: 2026-12-18
type: note
tags: [Llama Bro, llama.cpp, security]
sources:
  - docs/research/findings.md#f203
  - docs/decisions.md#d215
  - sdk/README.md#serving-on-wi-fi
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. Its SDK, the kit a developer builds an app with, can also turn the phone into a small server, so that a laptop or a web page can send it questions over the network. If the server has a key, which works like a password, every request has to carry it. This note is about a web page that carries the right key to the original server program and is turned away anyway: the browser stops the question before it is sent, and the page gets no answer. Llama Bro's server does one thing differently so that this does not happen.

## What happens before a web page sends anything

A web page is only allowed to call a server on a different address if that server agrees. Before the real request, the browser sends a short question of its own: "I would like to send these details along with my request. May I?" The server answers with a list of the details it accepts. Browsers call that first question a preflight.

The key travels in a detail called `Authorization`, written as `Authorization: Bearer` followed by the key. So the page asks to send `Authorization`, and the server has to say yes.

## The answer that looks like yes

The original server is llama-server, part of llama.cpp, the free, open-source program that does the work of running the model, which Llama Bro is built on. Its answer to that question is a star, which means "anything". It also tells the browser that the page may send credentials, things like a password or a login cookie.

That does not work, for two reasons I read in MDN, the reference most web developers use, quoted in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f203):

- The star never covers `Authorization`. That one detail always has to be named in the list.
- When credentials are allowed, the star stops meaning "anything" and is read as a detail whose name is literally a star.

So a page on another address that sends the key is refused by the browser before its real request goes out. The server has said yes to everything, and the one detail that matters is not in it. I have not run a page against the original server to watch this happen. It follows from that documentation and from what the original's code sends.

## What the Llama Bro server does instead

When the app lets web pages from other addresses call the server, the server's answer lists the details it accepts by name: `Authorization`, `x-api-key`, `anthropic-version` and `Content-Type`. Everywhere else in this exchange, Llama Bro's server answers as the original does, and this is the one place it departs on purpose. [The decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d215) has the rest. Why I keep the server so close to the original, and the other places I did not, is in [an earlier post](/blog/why-my-phone-answers-other-devices-exactly-as-the-original-program-would-not-bet/).

The default in the SDK is stricter: it refuses web pages from other addresses altogether, as the original does in its stricter setting. An app has to turn the permission on.

## The details, for engineers

The story above is complete without this section.

The setting is `cors = Cors.Any` in the server's configuration. Under it, the preflight lists `Authorization`, `x-api-key`, `anthropic-version` and `Content-Type` as the allowed request headers, where upstream sends `Access-Control-Allow-Headers: *` together with `Access-Control-Allow-Credentials: true`. Under the default, `Cors.None`, a request from another origin gets a 403, as llama-server's `--cors localhost` does. The finding rests on MDN's page for `Access-Control-Allow-Headers`, read on 2026-11-28, and on upstream's `common/common.h` (the `*` and credentials defaults) and `tools/server/server-http.cpp` (its preflight). I did not test it in a browser.

One consequence: browsers cache a preflight, and Llama Bro no longer sends the one-day cache that the Ktor CORS plugin used to add, so they ask more often, as they do against the original. How I check that the rest of the server answers like the original is in [another post](/blog/does-the-phone-app-answer-exactly-like-the-original-program/).
