Llama Bro lets you talk to an AI model that runs on your phone. About one spoken answer in sixty went wrong: partway through, the voice stopped making sense and turned into noise. I counted 10 in 600 answers. 6 of those went on for 2 to 6 minutes.
---
Why minutes? The model decides for itself when an answer is finished. If it never gives that signal, nothing else stops the sound unless the app sets a limit. With my setup fixed it still happened. The open-source program underneath does the same without my changes.
---
Good answers had two things in common. None went quiet for 3 s once the words shown on screen had finished. And none ran much longer than its words needed: at most 0.37 s of sound for each small piece of that text.
---
So I added a guard: a check that listens to every answer and ends it at 3 s of near-silence, or when the sound has run too long for its words. Across all 600 it ended all 10 broken answers and no good one. One would have played 145 s. It ends at 34.4 s.
---
The guard limits the damage. It does not remove the cause, and a listener still hears a little noise before the cut. If you build on this model, set a maximum answer length too.

{{url}}
