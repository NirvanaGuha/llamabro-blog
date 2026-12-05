---
title: What actually happens when llama.cpp loads a model on a phone
description: Memory mapping, the KV cache and the operating system's opinion of your app. A walk through where the gigabytes go between tapping "load" and seeing the first token.
pubDate: 2026-12-01
type: breakdown
tags: [llama.cpp, memory, Llama Bro]
---

Most "the model won't load" bug reports on mobile are really memory accounting questions. The model is 2 GB, the phone has 8 GB, and the app still gets killed. To see why, it helps to follow the bytes.

## The file is the data structure

A GGUF file is laid out so that it can be used in place. There is a header, a block of key-value metadata (architecture, tokenizer, hyperparameters), a table describing each tensor, and then the tensor data itself, padded to an alignment boundary.

That alignment is the important part. Because tensors start at predictable, aligned offsets, llama.cpp does not need to read the weights into freshly allocated memory. By default it memory-maps the file and points its tensors straight at the mapping.

```cpp
llama_model_params params = llama_model_default_params();
params.use_mmap  = true;   // the default: map the file, don't copy it
params.use_mlock = false;  // the default: let the OS evict pages if it needs to
```

## What mmap buys you, and what it costs

With a memory-mapped model, "loading" is mostly bookkeeping. Pages of the file are pulled in from storage when something first touches them. Two consequences follow.

**The load-time number can flatter you.** If the weights are not prefetched, some of the real cost moves from "load" into the first prompt evaluation. A benchmark that reports load time and first-token time separately, without saying whether the file was already in the page cache, is hard to interpret. This is why I always record whether a run was cold or warm.

**The OS is allowed to take pages back.** Mapped weights are clean, file-backed memory: the kernel can drop them under pressure and read them again later, because the file on disk is the backup. On a desktop that is a minor detail. On a phone, where there is little or no swap for app memory, it is the difference between "slower for a moment" and "killed".

Turning on `use_mlock` pins the pages so they cannot be evicted. That gives steadier latency and removes the safety valve at the same time. On mobile I treat it as something to measure before enabling, not a default.

## The part that is not the file: the KV cache

Weights are the big number everyone budgets for. The KV cache is the one people forget, and unlike the weights it is ordinary allocated memory that the OS cannot quietly reclaim.

Its size is simple arithmetic:

```text
kv_bytes = n_ctx × n_layers × kv_dim × 2 (keys and values) × bytes_per_element
```

Take a model with 32 layers and a key/value width of 1,024 per layer, stored as 16-bit floats, with a 4,096-token context:

```text
4,096 × 32 × 1,024 × 2 × 2 bytes = 536,870,912 bytes = 512 MiB
```

Half a gigabyte, before a single weight is counted, and it scales linearly with context length. Halve the context and you get a quarter of a gigabyte back. On a phone, context size is a memory setting first and a capability setting second.

## What the operating system thinks

The last piece is that the phone does not let an app use "whatever is free". Both major mobile platforms enforce a per-app budget and terminate apps that exceed it, and that budget is well below the device's total RAM.

How the budget is counted matters. Clean, file-backed pages (the mapped weights) are generally treated more kindly than dirty, anonymous memory (the KV cache, compute buffers, anything copied). So two configurations with the same total footprint on paper can behave very differently:

- weights mapped from the file, small context: mostly reclaimable memory
- weights copied into buffers for an accelerator, large context: mostly memory that counts in full

This is also why moving layers to the GPU is not automatically a memory win. Depending on the backend, weights may need to live in memory the accelerator can address, which can change how they are counted.

## A budget that works

When I size a model for a device, I work through it in this order:

1. Find the app's realistic memory ceiling on that device, not the RAM on the spec sheet. llama.cpp's own memory check sees all of a phone's RAM as free, which is why Llama Bro sizes the context against the memory Android reports as available.
2. Subtract the KV cache for the context you actually need.
3. Subtract compute buffers and the rest of your app.
4. What is left is the room for weights. Pick the quantization that fits with margin.

If step 4 comes out negative, the fix is nearly always a smaller context or a smaller model. A more aggressive quantization of the same model is usually the last thing to reach for.
