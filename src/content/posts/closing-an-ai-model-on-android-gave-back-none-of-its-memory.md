---
title: Closing an AI model on Android gave back none of its memory
description: I closed an AI model inside an Android app and the app still held almost 3 GB of memory. It was not a leak. One extra line made the app hand the memory back, and it fell to 82 MiB.
pubDate: 2026-12-06
type: note
tags: [memory, Android, Llama Bro]
sources:
  - docs/research/findings.md#f49
  - docs/research/findings.md#f58
  - sdk/native/bridge/src/model.cpp
  - sdk/README.md#loading
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent to a server. A model takes a lot of the phone's memory while it is ready to answer, so an app that needs that memory for something else may close the model first. When I tested that, closing the model gave back almost none of it.

## What I saw

I loaded a model, closed it while it was in the middle of an answer, and looked at how much memory Android counted against the app. The figures are in MiB, a unit very close to a megabyte; about a thousand of them make a gigabyte. Before the first load the app held 43 MiB. With the model loaded it held 4,850 MiB. After the close it still held 2,976 MiB, so the test I had written to check that closing a model frees its memory failed.

Almost all of what was left, 2,937 MiB, was memory the app had set aside for the model. It held two things: the model's numbers, copied when it loaded into a layout the phone's main processor reads faster, and the space that holds the conversation so far. Together they came to about the size of the model itself.

## Why it was not a leak

Inside every Android app, a piece of Android's own code hands out memory when the app asks for it. It is called the memory allocator. When the app frees memory, the allocator keeps it for the next time the app asks, instead of giving it back to the phone. So the memory was free as far as the app was concerned, but it still counted against the app.

A leak grows each time. This did not: I loaded and closed the model three times, and the figure stayed at about 2.9 GB, because each new load reused what the last one left behind. Nothing was lost. But an app that closes a model to make room for something else got none of that room.

## The fix

One call, made right after the model is freed, tells the allocator to give the memory it is keeping back to the phone. It needs Android API level 28 or newer, the number Android gives each of its versions. It is the `mallopt` line in the function that frees a model, in the C++ part of Llama Bro:

```cpp
#if defined(__ANDROID__)
    // bionic's allocator keeps the freed weights and KV cache (about the model's size) for reuse instead of
    // returning them; an app that closes a model expects that memory back (findings F49)
    mallopt(M_PURGE, 0);
#endif
```

[The research notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f49) give two measurements of it. In one, what the app held after closing fell from 2,962 MiB to 82 MiB, against 43 MiB before the first load. In the other, the failing test above run again with the call in place, the app held 54 MiB before loading, 5,558 MiB loaded and 43 MiB after the close. The notes do not say why the two runs differ. Either way, closing the model now gives back nearly all of it.

Because the call sits in that shared C++ part, every language Llama Bro is used from gets the memory back. Today that is Kotlin, the language Android apps are written in; Flutter and Kotlin Multiplatform versions are planned and will get it too.

The work happens in the background. In Kotlin, `model.close()` returns at once, so the app's own code is not kept waiting while the memory is handed back. An app that must know the memory is back before it carries on calls `closeAndJoin()`, which waits. Loading the next model waits for the previous close, so two models never share memory.

## What this does not show

These are figures from my own tests on one setup, not a rule for every phone. They were also taken before a later change to how Llama Bro loads a model, which removed a second copy of the model's file from memory: [that story is here](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/), and [a first attempt at it crashed](/blog/my-five-line-memory-fix-crashed-both-ai-models-i-tried-on-their-first-question/). Since then the same model takes 3,489 MiB loaded rather than 5,558, and 3,449 MiB of that is the set-aside kind of memory this post is about. The call that gives it back is still in the code, but I have not found a new after-closing measurement in the notes.

llama.cpp, the free, open-source program Llama Bro is built on to do the work of running a model, never needs this call when it runs as its own server program: that program frees its memory by exiting.
