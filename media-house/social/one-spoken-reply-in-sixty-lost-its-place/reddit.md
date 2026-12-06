subreddit: LocalLLaMA
title: LFM3-Omni-2B: in 10 of 600 spoken replies the voice broke off into noise after the caption ended, and 6 never stopped

I have been building a voice mode on LFM3-Omni-2B through llama.cpp's `/v1/realtime` conversation: you speak, and the model speaks back with a caption. About one reply in sixty goes wrong, so here is what I measured.

In the captioned mode the model writes its text ahead of its speech. When the text ends it speaks the rest with audio alone, until one audio frame samples the end-of-audio code. Nothing else ends the reply, short of a token cap or a full context. Sometimes, near the end, the voice stops saying the words of its reply. What comes out instead is near-silence with bursts of noise, or garbled speech. I will call that a broken reply. Some of these end by themselves. The others never sample the end code and run until the context is full, 2 to 6 minutes.

**Method.** On a Mac's CPU, upstream's `llama-server`, Q4_K_M, one turn per seed, the same 7 s spoken question each time. Seeds 13 to 212, each with and without the instruction the model's makers say it learned with, then seeds 213 to 312 both ways as a check. 600 replies. I counted a runaway as a reply with over 80 s of audio.

It was not the prompt: it failed with and without it. It was not CPU load or my patches: plain upstream at b12479 does the same. Liquid's reference implementation (which I read partly through a summary) ends a reply the same way, so I treat this as the model's behaviour, not as a llama.cpp bug.

The model's own confidence gave no warning. In a frame-by-frame trace of two seeds, its top-code probability was 0.22 to 0.29 in the clean reply and in the runaway. The audio did. Clean replies used at most 0.37 s of audio per text token and never fell quiet for 3 s after the text ended.

**The guard.** Two rules, both only after the text has ended: end the speech at 3 s of near-silence (80 ms frames under an RMS of 0.004), or when the reply has used more than 5 frames per text token plus 13. I chose the thresholds on the first 400 replies and tested them on the 200 fresh ones. Then I replayed the guard over 500 new replies, 100 seeds each, and ran twenty on a phone.

| Run | Replies | Ran away | What the guard did |
|---|---|---|---|
| English, female voice, Q4_K_M | 600 | 6 (10 broke) | Stopped all 10 and no clean reply |
| English, male voice | 100 | 0 | No stop |
| English, Q8_0 | 100 | 0 | Stopped 2, both already going wrong |
| Spanish | 100 | 11 | Stopped all 11, and 9 more that had already gone wrong |
| German | 100 | 0 | Stopped 4 on the quiet rule; 2 of those lost a last "bitte" |
| Japanese | 100 | 49 | Ended 98; the speech was unintelligible, stopped or not |
| OnePlus 13, NPU, English | 20 | none (1 broke) | Ended 1, on the length rule |

**Limits.** The guard bounds the failure. It does not fix it: replies still break, and a listener still hears some quiet or noise before the reply ends. A reply whose caption itself loops gets past the length rule (one Spanish reply was only stopped at 115 s), so a maximum reply length is still needed. The thresholds are LFM3-Omni-2B's; another model needs its own measurement. I did not listen to the 500 replayed replies; whisper.cpp transcribed each stopped one. The phone check is twenty replies on one phone, in English only.

The guard is a small check that listens to each reply and ends it when it hears the signs of a broken one. It is a patch to llama.cpp's LFM3 speech helper, and it and the sweep scripts are in the Llama Bro repo. If you have seen this tail on another speech-to-speech model, I would like to know how you bounded it.

Full write-up: {{url}}
