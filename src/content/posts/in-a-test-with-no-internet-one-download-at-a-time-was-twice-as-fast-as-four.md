---
title: In a test with no internet, one download at a time was twice as fast as four
description: My phone fetched four files one at a time about twice as fast as four at once. The files came from a small stand-in server on a computer, not from the internet, so the result may say more about the test than about the phone.
pubDate: 2026-12-06
type: note
tags: [downloads, testing, Llama Bro]
sources:
  - docs/research/findings.md#f89
  - docs/research/findings.md#f91
  - docs/decisions.md#d44
  - sdk/llamabro-hub/src/androidTest/kotlin/com/suhel/llamabro/hub/HubMeasureTest.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. A model is a big file, and large models are split into several pieces, so the app has a choice: fetch the pieces one after another, or fetch several at the same moment. Fetching several at once sounds faster. I measured it on my OnePlus 13.

## What I measured

I used four files of 400 MiB each (mebibytes, a unit just a little bigger than a megabyte), standing in for the pieces of a split model. I downloaded all four, once with one transfer running at a time and once with four running together. I ran each way twice, in the order one, four, four, one. Times are in milliseconds (ms), thousandths of a second, so 6,881 ms is just under seven seconds.

| Transfers at once | One run | The other run |
| --- | --: | --: |
| One | 6,881 ms | 6,618 ms |
| Four | 16,365 ms | 12,599 ms |

The slowest single-transfer run still beat the fastest four-transfer run, so the two ranges do not overlap. On average one transfer at a time was about 2.1 times faster.

```sketch
kind: bars
alt: Time to download four 400 MiB files. One transfer at a time took 6,881 and 6,618 ms. Four at once took 16,365 and 12,599 ms.
caption: Shorter is faster. Two runs of each way, on the OnePlus 13, from a stand-in server on a computer.
unit: ms
bars:
  - { label: One at a time (run A), value: 6881 }
  - { label: One at a time (run B), value: 6618 }
  - { label: Four at once (run A), value: 16365, tone: warm }
  - { label: Four at once (run B), value: 12599, tone: warm }
```

## Why I do not trust it too far

The server in this test was not Hugging Face, the website Llama Bro normally downloads from. It was a small program on a computer that pretends to be Hugging Face, and the phone reached it through a single link set up with Android's debugging tool, not over the internet. Every transfer went through that one link and that one program, so the result may be about them rather than about the phone.

That is why the result shows the test setup as much as it shows the phone. It says nothing about a real download from the internet, where the files come from a large service built to deliver them. It is also one phone, with two runs of each way.

## What I decided

Llama Bro downloads one file at a time by default. That follows from this measurement, and I wrote the decision down in [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d44).

I did not take the number as the final word. The test I used still has a setting for four at once, so that a different phone, or a real download service, can be checked before the default changes. For now, one at a time stays.

The measurement is in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f89), with its limit written next to the result.
