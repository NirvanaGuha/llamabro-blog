---
name: Llama Bro
tagline: Run open models inside your Android app.
description: Llama Bro is a Kotlin SDK built on llama.cpp for running GGUF models on Android, on the phone's NPU, GPU or CPU, with Hugging Face downloads, typed output, tools and realtime voice. Nothing leaves the device.
status: Alpha
platforms: [Android 10+, arm64]
builtOn: [llama.cpp]
order: 1
tag: Llama Bro
screenshot: ../../assets/demo-chat.webp
links:
  - label: View on GitHub
    href: https://github.com/whyisitworking/llama-bro
    primary: true
  - label: Download the demo APK
    href: https://github.com/whyisitworking/llama-bro/releases/latest/download/llama-bro-demo.apk
  - label: Maven Central
    href: https://central.sonatype.com/namespace/io.github.whyisitworking
features:
  - title: NPU, GPU or CPU
    body: Runs on Snapdragon's Hexagon NPU and Adreno GPU inside an ordinary release build, and falls back to the CPU on any other arm64 phone.
  - title: Models from Hugging Face
    body: Search, check whether a model will fit before downloading it, and fetch it with downloads that resume, verify each file and outlive the app.
  - title: Typed output and tools
    body: Replies shaped by a Kotlin data class, and tool calls that run your functions, with an approval step for the ones that need it.
  - title: See, hear and speak
    body: Image and audio input, transcription, and spoken conversations that answer in about a third of a second, all on the phone.
  - title: Your documents
    body: Embeddings, reranking and an on-device document library the model can search during a conversation.
  - title: No server
    body: The engine runs in your app's process. No port, no API key, and no data sent anywhere.
---

## What it is

Llama Bro is two things. The first is a Kotlin SDK: add it from Maven Central, load any GGUF model, and chat, call tools, read images or hold a voice conversation from your own Android app. The second is a demo chat app built on that SDK, which is the quickest way to see what a model does on your own phone.

```kotlin
val llama = LlamaBro.create(context)
val model = llama.loadModel(hub.model("unsloth/Qwen3.5-4B-GGUF:Q4_K_M"))

val chat = model.conversation()
chat.send("Explain Kotlin coroutines in one paragraph.").collect()
```

## Why I built it

llama.cpp already has fast backends for phone hardware. Getting them to run inside a normal app, signed and shipped the normal way, is a different job, and that is the work Llama Bro does. The NPU backend, for example, ran from a shell. Llama Bro packages it so it loads in a release build with no root and no special signing.

Most of the interesting engineering has been finding what breaks on the way: a GPU kernel that made one model answer every question with a row of eights, a memory check that believed all of a phone's RAM was free, a voice model that occasionally kept talking after it had finished.

## Measured, with the data attached

Every claim about speed comes from a benchmark run through the SDK's public API. The [benchmark reports](/benchmarks/) on this site are drawn from those runs, and the raw numbers are there to download.

## Where it is going

Testing on more phones comes first, starting with other Snapdragon generations, along with sending the fixes to llama.cpp upstream. Kotlin Multiplatform, then iOS and Flutter, come after that.

Llama Bro is open source under the Apache 2.0 licence.
