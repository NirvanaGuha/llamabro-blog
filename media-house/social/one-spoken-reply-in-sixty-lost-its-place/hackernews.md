title: One spoken reply in sixty turned into noise (LFM3-Omni on llama.cpp)

I tested a speech model, LFM3-Omni-2B, through llama.cpp: 600 answers on a Mac and twenty on a phone. The model decides for itself when a spoken answer is finished. In 10 of the 600 the voice broke off partway into noise, and in 6 the end never came: they played for 2 to 6 minutes. The original llama.cpp does the same, so I treat it as the model's behaviour. I added a guard that ends an answer after 3 s of near-silence, or when the sound runs too long for its caption. It limits the fault and does not fix it.
