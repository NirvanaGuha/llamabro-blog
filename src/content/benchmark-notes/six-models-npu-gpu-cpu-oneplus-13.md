## What the numbers say

**The NPU wins at writing for every model, by a modest margin.** From 230M to 4B parameters, the Hexagon NPU generates fastest in all six cases. The lead over the next-best chip runs from about 8% (Gemma 3 4B) to about 44% (Qwen3.5 0.8B). Useful, and not the main story.

**The NPU's real advantage is reading.** Prompt processing is where the chips separate. Llama 3.2 3B reads at 2,273 tokens a second on the NPU against 80.9 on the CPU, a 28-fold difference, while its writing speed differs by 30%. For anything with a long prompt (a document, a chat history, a tool schema) reading speed decides how long the user waits.

**Gemma 3 4B is the exception.** Its NPU reading speed (204 tokens a second) is level with the GPU's (201), where the other 4B model, Qwen3.5, reads nearly six times faster on the NPU than on the GPU. Gemma's file is also a different quantisation from the others (UD-Q4_K_XL, which mixes types), and I have not investigated whether that is the cause. Either way it is the argument for measuring the file you plan to ship.

**For small models, the GPU buys reading speed and little else.** For the three smallest models the CPU writes as fast as the GPU or faster, and loads in a fraction of the time. The GPU still reads those models two to three times faster than the CPU. It is the slowest chip to load for every model here: 17.8 seconds for the 4B models against about 5 on the NPU.

## What this means for choosing a chip

- **The NPU first, when the phone has one.** It reads fastest, writes fastest and loads fastest for all six models. That is the order Llama Bro tries by default: the NPU, then the GPU, then the CPU.
- **Without an NPU, it depends on the prompt.** The GPU reads faster than the CPU for every model, and takes longer to load for every model. A long prompt favours the GPU. A short prompt to a small model favours the CPU.
- **Test the phones you ship to.** Only this phone is tested. On an untested chip a backend can give wrong output, and a fallback does not catch that.

## Limits of this report

One phone, one run, each figure timed once, with a cooler on the phone's back and mostly from a warm page cache. It does not cover sustained speed once the phone warms up, memory, or energy use. Other Snapdragon generations are not yet tested, and results on them may differ.
