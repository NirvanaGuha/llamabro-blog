## How to read this report

This phone has three chips that can run a model: the CPU, the general-purpose one; the GPU, built for graphics; and the NPU, built for neural networks. This report runs six models on each of the three, on one OnePlus 13, with [Llama Bro](/projects/llama-bro/), my project for running open models on Android.

A model works in tokens, which are about a word or part of one. It does two things with them, at very different speeds. Reading is taking in the prompt: your question and anything sent with it. Writing is producing the reply. Both are given in tokens a second. Load time is how long the model takes to be ready after you pick it.

## What the numbers say

**The NPU wins at writing for every model, by a modest margin.** From 230 million to 4 billion parameters (the numbers a model is made of), the NPU writes fastest in all six cases. The lead over the next-best chip runs from about 8% (Gemma 3 4B) to about 44% (Qwen3.5 0.8B). Useful, and not the main story.

**The NPU's real advantage is reading.** Reading the prompt is where the chips separate. Llama 3.2 3B reads at 2,273 tokens a second on the NPU against 80.9 on the CPU, a 28-fold difference, while its writing speed differs by 30%. For anything with a long prompt (a document, a chat history, a description of tools the model may use) reading speed decides how long the user waits.

**Gemma 3 4B is the exception.** Its NPU reading speed (204 tokens a second) is level with the GPU's (201), where the other 4B model, Qwen3.5, reads nearly six times faster on the NPU than on the GPU. Gemma's file is also compressed differently from the others (its quantisation is UD-Q4_K_XL, which mixes several methods in one file), and I have not investigated whether that is the cause. Either way it is the argument for measuring the file you plan to ship.

**For small models, the GPU buys reading speed and little else.** For the three smallest models the CPU writes as fast as the GPU or faster, and loads in a fraction of the time. The GPU still reads those models two to three times faster than the CPU. It is the slowest chip to load for every model here: 17.8 seconds for the 4B models against about 5 on the NPU.

## What this means for choosing a chip

- **The NPU first, when the phone has one.** It reads fastest, writes fastest and loads fastest for all six models. That is the order Llama Bro tries by default: the NPU, then the GPU, then the CPU.
- **Without an NPU, it depends on the prompt.** The GPU reads faster than the CPU for every model, and takes longer to load for every model. A long prompt favours the GPU. A short prompt to a small model favours the CPU.
- **Test the phones you ship to.** Only this phone is tested. On a chip nobody has tested, the code that drives it can give wrong answers without failing, and falling back to the next chip only helps when something fails.

## Limits of this report

One phone, one run, each figure timed once, with a cooler on the phone's back, and mostly with the model file already cached by the phone from an earlier read. It does not cover sustained speed once the phone warms up, memory, or energy use. Other generations of Snapdragon, the family of chips this phone uses, are not yet tested, and results on them may differ.
