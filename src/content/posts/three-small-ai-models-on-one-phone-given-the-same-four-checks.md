---
title: Three small AI models on one phone, given the same four checks
description: Qwen3.5 4B, Gemma 3 4B and Llama 3.2 3B each ran four basic checks on one OnePlus 13. How long each took to load, how fast each wrote, and which passed, with what this short test cannot tell you.
pubDate: 2026-12-06
type: note
tags: [benchmarking, tools, Llama Bro]
sources:
  - docs/research/findings.md#f27
  - docs/research/findings.md#f20
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio for your phone. To check that it does what it should, I ran the same four checks with three small models, Qwen3.5 4B, Gemma 3 4B and Llama 3.2 3B, on one phone, a OnePlus 13, using only its main processor, the CPU. The "4B" and "3B" are their sizes, in billions of numbers inside each model. This is what came back.

## The four checks

- **Streams a reply.** The words appear one after another as the model writes them, instead of all at the end.
- **Uses a tool.** The model asks the app to look up the weather in Paris, gets the answer, and writes a correct reply.
- **Stops fast.** When you press stop, the writing ends at once.
- **Reports a message that is too long.** A model can hold only so much of a conversation at once, counted in pieces of words: a piece is roughly a word or part of one. I set that limit to 512 pieces, then sent a message longer than that. The app has to say so in a clear error, not fail some other way.

## What happened

| Model | Streams | Uses a tool | Stops fast | Too-long error | Load time | Writing speed |
| --- | --- | --- | --- | --- | --- | --- |
| Qwen3.5 4B | pass | pass | pass | pass | 6.9 s | 11.7 to 13.1 pieces a second |
| Gemma 3 4B | pass | skipped | pass | pass | 5.8 s | 13.4 to 16.3 pieces a second |
| Llama 3.2 3B | pass | fail | pass | pass | 6.0 s | 7.3 to 18.1 pieces a second |

Load time is the wait from asking for the model until it is ready to answer. Writing speed is how many pieces of words it wrote each second.

Gemma 3 was skipped on tools, not failed: the fixed layout the model expects a conversation to be written in has no place for tools, so the app could not tell it the weather lookup existed, and it made up a forecast. Llama 3.2 3B asked for the weather, got it, and asked again, until my app cut it off after 100 turns. The full story is in [an earlier post](/blog/an-ai-model-on-my-phone-asked-for-the-weather-100-times-in-a-row/). Qwen3.5 passed everything.

## What this cannot show

- **Reading speed.** Before it writes, the phone reads your whole message. The messages behind these speed figures were only 21 to 42 pieces long, too short to measure how fast that reading goes, so I do not report it here.
- **Writing speed is a range, not a ranking.** It comes from short replies. Llama 3.2 3B's range, 7.3 to 18.1, is wide enough to overlap the other two, so I would not say any of the three is faster.
- **One phone, one chip.** The CPU only, on one OnePlus 13. The phone's AI chip and graphics chip were not part of this test. For those, and for longer replies, see [the six-model benchmark report](/benchmarks/six-models-npu-gpu-cpu-oneplus-13/).

What the table does show is that on this phone all three loaded in under 7 seconds.

## One thing the stop check hid

Stopping itself was instant: the writing ended 0 to 1 milliseconds after I cancelled. The next reply was the slow part. I sent a message of about 3,000 pieces, pressed stop moments later, and then asked the model only to say OK. That answer took 52 to 70 seconds, because the cancelled message stays in the conversation and the phone had to read it again along with the new one. So the check passed, yet in this test the next answer came about a minute later. The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f27) has the rest.
