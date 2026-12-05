## What the numbers say

**The NPU wins at writing for every model, by a modest margin.** From 230M to 4B parameters, the Hexagon NPU generates fastest in all six cases. The lead over the next-best chip runs from about 8% (Gemma 3 4B) to about 44% (Qwen3.5 0.8B). Useful, and not the main story.

**The NPU's real advantage is reading.** Prompt processing is where the chips separate. Llama 3.2 3B reads at 2,273 tokens a second on the NPU against 80.9 on the CPU, a 28-fold difference, while its writing speed differs by 30%. For anything with a long prompt (a document, a chat history, a tool schema) reading speed decides how long the user waits.

**Gemma 3 4B is the exception.** Its NPU reading speed (204 tokens a second) is level with the GPU's (201), where the other 4B model, Qwen3.5, reads nearly six times faster on the NPU than on the GPU. The same chip does not give every architecture the same lift, which is the argument for measuring the model you plan to ship.

**For small models, the GPU is not worth it.** For the three smallest models the CPU writes as fast as the GPU or faster, and loads in a fraction of the time. The GPU is the slowest chip to load for every model here: 17.8 seconds for the 4B models against about 5 on the NPU.

## What I would ship

- **A model up to about 2B with short prompts:** the CPU is a fine default. It loads fastest after the NPU and runs on every arm64 phone.
- **Long prompts, or any 3B to 4B model:** the NPU, with a fallback for phones that do not have one.
- **The GPU:** mainly as the fallback between the two, on this hardware.

## Limits of this report

One phone, one run, each figure timed once. It does not cover sustained speed once the phone warms up, memory, or energy use. Other Snapdragon generations are not yet tested, and results on them may differ.
