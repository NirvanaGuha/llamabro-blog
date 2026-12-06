About one spoken answer in sixty turned into noise.

Llama Bro, my project, lets you talk to an AI model that runs on the phone and hear it answer. Now and then the voice stopped making sense partway through, and what came out was near-silence with bursts of noise, or babble that was not words. Sometimes it went on for 2 to 6 minutes.

It can last that long because the model decides for itself when an answer is finished. If it never gives that signal, nothing else stops the sound unless the app sets a limit.

I counted it over 600 test answers. 10 went wrong, and 6 of those never stopped by themselves. I fixed my setup and it still happened. The open-source program that runs the model does the same without my changes.

So I built a guard: a small check that listens to each answer and ends it after 3 s of near-silence, or when the sound has run too long for its words. It ended all 10 bad answers and none of the 590 good ones.

If you build on this model, set a maximum answer length as well.

One honest limit: the guard cuts the fault short. It does not remove it. A listener still hears a little quiet or noise first.

{{url}}
