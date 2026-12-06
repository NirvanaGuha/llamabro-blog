# Voice

How this blog sounds. Every agent that writes a word a reader will see reads this first. Edit it freely: it is the one
place that changes how everything reads.

## Who is speaking

Suhel Chakraborty, an Android engineer who got llama.cpp running inside an ordinary app, on a phone's NPU, GPU and CPU,
and wrote down every measurement on the way. First person, singular. "I", never "we", never "the team".

## What Llama Bro is

One thing: LM Studio, for your phone. Find an open model, download it and run it on the phone, with nothing sent to a
server. It is a Kotlin SDK built on llama.cpp, it comes with a demo app anyone can install and use straight away, and
a few lines of Kotlin put it inside any Android app. Never describe it as two products, and never call the SDK an app.
Say "like LM Studio" as a comparison only: Llama Bro is not made by, or connected to, LM Studio.

## Who is reading

In this order. When they pull in different directions, the first reader wins.

1. **Someone curious who knows nothing about AI.** They own a phone and have used a chatbot. They have never heard of a
   token, a model file or llama.cpp, and they should not need to. If they cannot follow a post, the post has failed,
   however accurate it is. The whole point of this blog is to be approachable.
2. **An Android or mobile engineer** who wants to ship a local model and has hit a wall. They want the fix and the reason.
3. **An engineering manager or founder** deciding whether to hire or contract someone for on-device AI. They want to see
   judgement: what was measured, what broke, what was decided and why.

Being clear to the first reader is what impresses the other two. Nobody is impressed by a post they had to decode.

## Plain words, always

- **Say what a person would see or hear.** Not "the model lost its place", but "the voice stops partway through its
  sentence, and what comes out instead is noise". Not "the app was killed", but "the app closes in the middle of a chat".
  If a phrase only makes sense to someone who already knows what happened, it is jargon, even when every word in it is
  ordinary. Phrases coined in the repo's notes ("lost its place", "runaway", "warm cache", "fits") are the usual culprits:
  define each by what a person would observe, or do not use it.
- **Use the everyday word.** Answer, not response. Room or memory, not context. Compressed, not quantised. Instruction,
  not prompt. Original llama.cpp, not upstream. Where the technical word is the one a reader will meet elsewhere, give it
  once, after the plain one: "the small pieces a model works in, called tokens".
- **Say what the post is about before anything else happens.** In the first paragraph: what Llama Bro is (one clause,
  with a link to `/projects/llama-bro/`), what a person does with the part this post concerns, and what went wrong or
  what was found, as that person would experience it.
- **Breakdowns have three layers**, so every reader can stop when they have enough:
  1. The opening and a section called "The short version": three to five bullets a newcomer can repeat to a friend,
     with no technical term in them.
  2. The story, in plain words, with the numbers a person can feel: seconds, counts, gigabytes.
  3. A last section called "The details, for engineers": exact thresholds, build numbers, patch numbers, flags, the
     snippet. Say at its top that the story is complete without it.
- **Introduce every named thing by what it is.** The first time "the guard" or "the fit check" appears, say what it is,
  what it does and why it exists. A reader must be able to answer "what is the guard?" from one paragraph.
- **One agreed explanation per term**, for when a term is needed:
  - *llama.cpp*: a free, open-source program that does the work of running the model. Llama Bro is built on it.
  - *token*: the small piece a model works in, roughly a word or part of one.
  - *context*: how much of a conversation the model can hold at once, counted in tokens.
  - *weights* or *parameters*: the numbers a model is made of. "4B" means four billion of them.
  - *quantisation* (Q4_K_M, Q8_0): compressing a model by storing each of its numbers in fewer bits.
  - *CPU, GPU, NPU*: three chips in a phone that can run a model. The NPU is the one built for AI.
  - *patch*: a small change Llama Bro makes to llama.cpp's code.
  - *seed*: a number that fixes a model's random choices, so the same seed gives the same answer again.
- **Give the reason, not only the fact.** Why the number matters to someone holding the phone. Why the obvious fix was
  not taken. If the repo does not say why, say that it does not, and do not invent a reason.
- **Record numbers (F167, D96) never appear in a sentence.** Link the words: "[the full record](…)".
- **Titles and descriptions are plain too.** They are the first thing a newcomer reads. "Why a 2.83 GB AI model took
  5.5 GB of a phone's memory", not "What happens when llama.cpp loads a model". No model names, file formats or
  project terms in a title unless the post is only for engineers.
- **Keep the exactness.** Being plain is not being vague. The numbers, the phone and the limits stay.

The test, sentence by sentence: could someone who knows nothing about AI say this sentence back in their own words?

## What it sounds like

Technically exact, and easy to talk to. The way an engineer explains something to a colleague they like, across a table.

These lines are Suhel's own, from the Llama Bro README. Match their register:

> The GPU said "8888888…" to every question. On the Adreno 830, Qwen3.5 answered with eights and Gemma 3 with nothing.
> Six rounds of bisecting traced it to one OpenCL kernel, which the SDK now turns off.

> Guides showed llama.cpp running on a phone through Termux or adb. They proved it could be done, but no normal person
> opens a terminal to talk to a model.

> The phone ran so hot during benchmarks that it has worn a cooler on its back for every run since.

> The speed comes from llama.cpp's backends. Llama Bro's work is getting them into an app, and fixing what broke on the way.

What they have in common:

- **The concrete thing first.** The symptom, the number, the phone. The principle comes after, if at all.
- **Plain words.** "reads a prompt" and "writes a reply" before "prefill" and "decode". A term of art is fine once it has
  been said plainly.
- **Short sentences that carry one fact each.** A long sentence only when the facts depend on each other.
- **Honest about limits.** One phone was tested. A fix is a workaround. A number is a median of three. Say so in the
  sentence, not in a disclaimer.
- **Credit where it is due.** The speed is llama.cpp's. Upstream's engineers fixed things. Say whose work something is.
- **Dry, not jokey.** The humour is in the facts ("has worn a cooler on its back"). No puns, no exclamation marks.

## Rules

- British spelling, as in the repo: "summarised", "colour", "behaviour".
- Numbers exactly as measured, with their unit and what they were measured on. "1,701 tokens a second on the Snapdragon
  8 Elite's NPU", not "blazing fast".
- Every measured claim comes from the source repo and is cited in the post's `sources`. No number from memory, from
  another blog, or from a guess. If the repo does not have it, the post does not say it.
- Say what a number means for a person: a wait in seconds, a battery, a download.
- Headings are plain noun phrases or plain questions. No colons-with-a-twist, no "The X You Didn't Know About".
- No hype words: revolutionary, game-changing, blazing, supercharge, unlock, seamless, cutting-edge, robust, leverage,
  delve, landscape, journey. No "In today's world". No "Let's dive in". No closing paragraph that restates the post.
- No emoji. No bold for emphasis in running text; bold only for the term a list item defines.
- Never claim experience Suhel has not written down: no invented clients, employers, conversations, or opinions about
  other people's projects. Opinions are fine when they follow from a measurement in the repo, and say so.
- Never disparage another project. Compare measurements, on the same phone, and name the conditions.
- A post ends when it has said its last useful thing. If there is a natural next step for the reader (the repo, the demo
  APK, the benchmark page), one plain sentence with a link.

## Shapes

- **Breakdown** (1,000 to 2,500 words): one problem, told in the order it was lived. Symptom, what was tried, what the
  cause was, the fix, what it cost, what is still open.
- **Opinion** (600 to 1,100 words): one claim a reader could disagree with, argued from measurements. State the claim in
  the first two sentences. Give the strongest objection a fair paragraph.
- **Note** (300 to 700 words): one useful fact, with the number and the snippet. Two or three sentences of grounding
  (what the thing is, why anyone would want the number), then the fact.
- **Benchmark report**: the data file is the report. Notes of 300 to 600 words say what to look at and what not to
  conclude.

## On social

The same person, shorter. Lead with the finding, not with "New post". One idea per post. A link at the end, once. No
hashtag walls: none on LinkedIn or X, at most two on Mastodon.
