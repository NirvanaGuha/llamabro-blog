One spoken reply in sixty from LFM3-Omni-2B lost its place after its text ended, and one in a hundred then played noise for minutes.

In its captioned voice mode the model writes its text ahead of its speech, then speaks the rest with audio alone until it samples an end-of-audio code. Sometimes that code never comes, and the audio runs until the context is full, 2 to 6 minutes.

I ran 600 seeded replies on a Mac's CPU with upstream llama.cpp. 10 lost their place and 6 of those ran away. It was not the prompt, CPU load or my patches.

The model's own confidence gave no warning. The audio did. Clean replies never fell quiet for 3 s after the text ended, and never used more than 0.37 s of audio per text token. So the guard ends the speech at 3 s of near-silence, or past 5 frames per text token plus 13. Across the 600 it stops all 10 failures and no clean reply.

If you are building a voice mode on this model, send a maximum reply length as well. A reply whose caption loops gets past the length rule.

The limit: the guard bounds the failure. It does not fix it. A listener still hears some quiet or noise before the reply ends.

{{url}}
