---
title: Limiting a number in an AI's answer made the rules twelve times bigger and cost under a millisecond
description: An app can make an AI write its answer in a fixed form, and can say which numbers are allowed. The rules for that grew a lot, but the extra time was too small to notice. One kind of rule, for text, can be quietly ignored.
pubDate: 2026-12-06
type: note
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f158
  - docs/decisions.md#d88
  - sdk/README.md#typed-output-and-tools
derived:
  - { value: "12", from: "2289 / 190" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. An app that uses it can ask for an answer in a fixed form, such as a star rating from 1 to 5, so that the app can read it without guessing. llama.cpp, the free program that does the work of running the model, holds the model to that form with a set of rules called a grammar. Each slot in the form, such as the star rating, is called a field. This post is about what it costs to add one more rule: that a whole number must stay inside the range the app can store.

## Why add the limit

Without it, a model can write a number too big for the app to store. The app then rejects the answer, and you find out only when it fails. With the limit, the model cannot write that number at all. I made it the default in Llama Bro's library, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d88) has the decision.

## What it costs

The rules get much bigger. They are stored as text, and a byte is about one letter of it. One whole-number field goes from 190 to 2,289 bytes of rules, about 12 times as much. A form with a piece of text and four whole numbers goes from 564 to 9,215 bytes.

```sketch
kind: bars
alt: The rules for one whole-number field are 190 bytes without limits and 2,289 bytes with them.
caption: One whole-number field, measured on my computer.
unit: bytes
bars:
  - { label: Without limits, value: 190, tone: soft }
  - { label: With limits, value: 2289, tone: warm }
```

The time barely moves:

- **Setting up the rules for one request** stays under 1 ms. For the largest form I tried, it took 0.06 ms without limits and 0.73 ms with them. A noisier run gave 1.4 ms.
- **Checking each piece of the answer** against the rules (a model writes in small pieces, roughly a word or part of one, called tokens) goes from about 1.8 microseconds to between 3.3 and 3.8 microseconds. A microsecond is a thousandth of a millisecond.
- **The rare slow case** is when the model picks a piece the rules forbid. Then llama.cpp checks every piece in the model's word list, to find one that is allowed. That goes from 5.8 to 6.0 ms up to 9.1 to 10.5 ms.

I measured this on my computer, with the model's word list loaded but no model running, in two runs. The program I measured with was not kept. I did not measure it on a phone. I would expect it to be a few times slower there, which is still small.

## A rule that is skipped without a word

Text can be held to a pattern too, such as "three letters, then a dash". llama.cpp turns only part of the pattern language into rules. Write a pattern it does not support, and the field quietly accepts any text. The only sign is a line in llama.cpp's log. A pattern with unbalanced brackets is different: that fails the request.

## The details, for engineers

Whole numbers: `Byte`, `Short` and `Int` get their Kotlin range by default, combined with any `@LbRange`. With `Short` bounds instead, the string-and-four-numbers form comes to 2,607 bytes, and with `Byte` bounds to 1,087. A `Long` gets only its `@LbRange`: its type's bounds are int64's limits, which llama.cpp treats as no limit, since its integer rule already stops at 16 digits. Twelve `Int` fields and a list of `{x, y}` pairs went from 1,175 to 31,612 bytes. The harness linked the host's `libllama-common` and `libllama`, fed bound and unbound documents token by token through upstream's `json_schema_to_grammar` and grammar sampler, and was not kept. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f158) has the rest.

The unsupported patterns are an unanchored one, `\d`, `\w`, `\p{…}`, lookarounds and POSIX classes. In llama-server a malformed pattern returns 400 `invalid_request_error`; in the SDK it fails with `InvalidRequest`. Write `[0-9]` for `\d`, and test a pattern against a real model.

```kotlin
@Serializable
data class Review(
    val reasoning: String,
    @LbRange(min = 1, max = 5) val stars: Int,
    @LbDescription("At most three") @LbItems(max = 3) val tags: List<String> = emptyList(),
)
```
