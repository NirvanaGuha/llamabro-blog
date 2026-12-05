One spoken reply in sixty from LFM3-Omni-2B lost its place after its text ended. I counted 10 in 600 seeded replies. 6 of those played near-silence, noise or garbled speech until the context was full, 2 to 6 minutes.
---
It was not the prompt, CPU load or my patches. Upstream llama.cpp at b12479 does the same. Liquid's reference implementation ends a reply the same way: on the end-of-audio code, with no cap but the caller's. So I treat it as the model's behaviour.
---
The model's own confidence gave no warning. Its top-code probability was 0.22 to 0.29 in a clean reply and in a runaway. The audio did. Clean replies never fell quiet for 3 s after the text ended, and never used more than 0.37 s of audio per text token.
---
So the guard ends the speech at 3 s of near-silence, or past 5 frames per text token plus 13. I chose that on 400 replies and tested it on 200 fresh ones. Across all 600 it stops all 10 failures and no clean reply. Seed 111 would have played 145 s. It ends at 34.4 s.
---
The guard bounds the failure. It does not fix it. A reply whose caption loops gets past the length rule, so send a maximum reply length too.

{{url}}
