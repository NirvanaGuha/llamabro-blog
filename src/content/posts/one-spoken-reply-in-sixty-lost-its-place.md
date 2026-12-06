---
title: One spoken reply in sixty lost its place
description: In 10 of 600 captioned replies LFM3-Omni lost its place after its text ended, and 6 of those played on until the context was full. How I counted it, what gave it away, and the guard that now ends it.
pubDate: 2026-12-05
updatedDate: 2026-12-06
type: breakdown
tags: [voice, llama.cpp, methodology]
video: /videos/one-spoken-reply-in-sixty-lost-its-place.mp4
sources:
  - docs/research/findings.md#f166
  - docs/research/history.md#voice-mode-the-llamacpp-upgrade
  - docs/research/findings.md#f167
  - research/voice/tail-guard-sweep.md#result
  - docs/decisions.md#d96
  - docs/research/findings.md#f171
  - docs/research/findings.md#f173
  - docs/decisions.md#d189
  - sdk/README.md#a-spoken-conversation
derived:
  - { value: "0.4", from: "5 * 80 / 1000" }
  - { value: "273", from: "52 * 5 + 13" }
  - { value: "100", from: "600 / 6" }
  - { value: "590", from: "600 - 10" }
asides: []
---

The voice mode's first check was one long spoken reply. I asked LFM3-Omni-2B a spoken question and let it answer with captions. Its text ended after 9 s and its audio never did. About 20 s in, the speech turned into what my notes call "ghastly sounds". The audio kept coming until the 4,096-token context was full, at about 300 s ([F166](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f166)).

That session had no voice, no language and no instruction to answer. With all three set, every run stopped by itself. So the noise looked like a setup mistake. It was only partly that.

## The symptom

Llama Bro's voice mode runs LFM3-Omni-2B through llama.cpp's own `/v1/realtime` conversation. In the captioned mode the model writes its text ahead of its speech. When the text ends, it speaks the rest with audio alone, until one audio frame samples the end-of-audio code. Nothing else ends the reply, short of a token cap or a full context.

Sometimes the model loses its place near the end. The voice stops at the last words it had reached, and the audio turns to near-silence with bursts of noise, or to garbled speech. Some of these replies end by themselves. The others are runaways: the end code never comes, and the audio runs until the context is full, 2 to 6 minutes.

I traced two seeds frame by frame. In seed 13, a clean reply, the end code's probability reached 0.98. In seed 111, a runaway, it stayed under 0.03 for over a thousand frames.

## What it was not

It was not the prompt. I asked the same 7 s question with no session prompt, and with the prompt the model card says it was trained on, "Respond with interleaved text and audio." It failed both ways. The trained prompt is still worth sending, because replies are tighter with it: a median of 25 s against 38 s.

It was not CPU load, and it was not my patches. Plain upstream llama.cpp at b12479 with nothing of mine does the same.

It was not upstream's loop either. I read Liquid's reference implementation on Hugging Face, partly through a summary. It does what llama.cpp does: audio alone after the text ends, the end code ends it, and no cap but the caller's maximum token count. So I treat this as the model's behaviour, not as a llama.cpp bug.

## 600 seeded replies

On a Mac's CPU, with upstream's `llama-server` and LFM3-Omni-2B at Q4_K_M, I ran one turn per seed: seeds 13 to 212, each with and without the trained prompt. That is 400 replies. Another 200, seeds 213 to 312 both ways, came later as a check. In all, 10 of 600 lost their place. That is about 1.6%, or one reply in sixty ([F167](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f167)).

Not all ten played on for minutes. The [sweep's own table](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/research/voice/tail-guard-sweep.md#result) counts a runaway as a reply with over 80 s of audio, and 6 of the ten were that: one reply in a hundred. The other 4 lost their place and then ended by themselves.

```sketch
kind: stack
alt: Of 600 captioned replies, 590 were clean, 4 lost their place and then ended by themselves, and 6 ran away.
caption: LFM3-Omni-2B at Q4_K_M on a Mac's CPU, each seed run with and without the trained prompt. Drawn to scale.
unit: replies
parts:
  - { label: Clean, value: 590, tone: soft }
  - { label: Lost their place then ended, value: 4, tone: cool }
  - { label: Ran away, value: 6, tone: warm }
```

The model's own confidence, in the part that samples the audio codes, gave no warning. In the same trace of two seeds its top-code probability was 0.22 to 0.29 in the clean reply and in the runaway.

The audio did. Clean replies used at most 0.37 s of audio per text token, with a median of 0.28, and never fell quiet for 3 s after the text ended. Failures fell silent within seconds of losing their place, or ran long.

## The guard

So the guard has two rules, and both apply only after the text has ended. It ends the speech at 3 s of near-silence, counted in 80 ms frames under an RMS of 0.004. Or it ends it when the reply has used more than 5 frames per text token plus 13. Five frames is 0.4 s a token, just above the 0.37 s that was the most any clean reply used.

```sketch
kind: flow
alt: Once the reply's text has ended, the guard ends the speech if it hears 3 seconds of near-silence, or if the reply has used more than 5 frames per text token plus 13.
steps:
  - { label: The text ends, note: Both rules apply only after this }
  - { label: "Quiet for 3 s, or too long", note: "Too long is over 5 frames per text token, plus 13", tone: warm }
  - { label: The guard ends the speech }
```

I chose the thresholds on the first 400 replies and tested them on the 200 fresh ones. Across all 600 the guard stops all 10 failures and no clean reply. Seed 111 would have played 145 s of audio. The guard ends it at 34.4 s.

```sketch
kind: bars
alt: Seed 111 would have played 145 seconds of audio. With the guard it ends at 34.4 seconds.
caption: One runaway reply, seed 111, on the Mac.
unit: s
bars:
  - { label: Without the guard, value: 145 }
  - { label: With the guard, value: 34.4, tone: warm }
```

The guard could have lived in the SDK's voice session. I put it in llama.cpp's LFM3 speech helper instead, as patch 0008, so that every client of the server's speech routes gets it ([D96](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d96)). It turns the next frame into the end-of-audio frame and ends the response, whose text is already complete. Left to continue after a forced end, the model reopened its text-and-audio mode and looped silently until the context was full.

The cost is one more deviation from upstream to carry. Clean replies do not pay for it: with the patch, seeds 13 and 50 give byte-identical audio.

## On the phone

The thresholds came from a Mac. On a OnePlus 13 I ran twenty captioned replies on the NPU, seeds 1 to 20, each from a fresh server ([F171](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f171)). All twenty ended. The guard ended one of them, seed 4, on the length rule: 274 frames for 52 text tokens, where the limit is 273. Its caption was whole. I heard it speak the caption, then lose its place until the guard cut in.

The other nineteen spoke 0.30 to 0.43 s of audio per caption word. The longest ran 20.9 s and was clear and steady to its end. One failure in 20 is above the Mac's 1.6%, but with so few seeds that is within chance.

## Other voices and languages

One English question, one female voice and one quantisation is a narrow base. So I replayed the guard over 500 new replies on the Mac, 100 seeds each ([F173](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/research/findings.md#f173)). I did not listen to these. whisper.cpp transcribed each stopped reply, whole and up to the stop.

- **English, male voice:** no runaway and no stop.
- **English, Q8_0:** no runaway. Two replies were stopped, both already going wrong: one was looping, the other was at its garbled last sentence.
- **Spanish:** 11 of 100 ran away, against 6 of the 600 in English. The guard stopped all 11, ten of them at 16 to 58 s. The last was stopped at 115 s. Its caption itself looped, for 181 words, so the length limit was far away, and its garbled speech stayed loud. The guard stopped 9 more Spanish replies, all on speech that had already gone wrong. The most any of those stops removed was 4 caption words, after a loop.
- **German:** replies were one sentence, about 10 s, and never ran away. Four were stopped on the quiet rule. Two of those lost a last "bitte", said after a 3 s pause.
- **Japanese:** every reply read the misheard question back, 49 of 100 ran away, and the guard ended 98 of 100. The speech was unintelligible, stopped or not.

So the guard cut no clean reply early, beyond the two German replies that lost a last word. I tried a looser length rule. At 6 frames per token it spares 3 of those 9 other Spanish stops, and it misses two of the failures in the English 600. The thresholds stayed.

## What is still open

The guard bounds the failure. It does not fix it. The model still loses its place, and a listener still hears some quiet or noise before the reply ends.

A reply whose caption loops gets past the length rule, as the Spanish one did. A maximum reply length is the bound for that. The SDK sets nothing in the session for you, so send a voice, a language, an instruction to answer, and a cap. This is the SDK README's snippet:

```kotlin
val voice = model.voiceSession {
    voice = "female"
    language = "en"
    instructions = "You are a helpful voice assistant. Answer the user's spoken question in your own words."
    maxOutputTokens = 1024
}
```

It does not send the trained prompt. The demo app puts "Respond with interleaved text and audio." on its own line ahead of its answering instruction ([D189](https://github.com/whyisitworking/llama-bro/blob/275ef9382e24d51b82ed3ebeb0863260357df36d/docs/decisions.md#d189)).

The thresholds are LFM3-Omni-2B's. Another model needs its own measurement. As measured, the voice mode is fit for English and Spanish only: in this mode the model's German, French, Japanese and Chinese speech is barely intelligible, whatever the guard does. The phone check is twenty replies on one phone, and no language but English has been run on it.

Patch 0008 and the scripts that ran the sweeps are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
