title: LFM3-Omni on llama.cpp: one spoken reply in sixty lost its place

LFM3-Omni-2B, run through llama.cpp, writes a caption and then finishes speaking with audio alone. Only a sampled end-of-audio code ends the reply. In 10 of 600 seeded replies on a Mac's CPU the model lost its place, and 6 played noise until the context was full. Plain upstream does the same, so I treat it as the model's behaviour. The post covers how I counted it and the two-rule guard that ends it. The guard bounds the failure and does not fix it, and the phone check is twenty replies on one phone.
