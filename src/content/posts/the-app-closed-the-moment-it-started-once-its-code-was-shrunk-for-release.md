---
title: The app closed the moment it started, once its code was shrunk for release
description: A test app built on Llama Bro worked fine until it was prepared for release, when it closed the instant it started. A tool that shrinks an app had renamed things the app's AI engine looks up by name. What went wrong, the list of names the SDK now protects, and the clear error message that replaces the crash.
pubDate: 2026-12-06
type: breakdown
tags: [Llama Bro, testing, llama.cpp]
sources:
  - docs/research/findings.md#f28
  - docs/decisions.md#d20
  - docs/architecture.md#22-coordinates-and-packaging
  - docs/testing.md#device-steps---device
  - sdk/llamabro/consumer-rules.pro
  - sdk/native/jni/lb_jni.cpp
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets an Android phone run an AI model itself, with nothing sent over the internet. It comes as a ready-made app, and as a kit of code, called the SDK, that a developer puts inside their own app.

This post is about the kit. One of my test apps worked every time I ran it while building. Then I built it the way an app is built for the Play Store, and it closed the moment it started, before it could show a single screen. There was no error message to read, only an app that vanished.

## The short version

- An app built for release goes through a tool that shrinks it. One of the things the tool does is rename pieces of the app's code to short, meaningless names.
- Llama Bro's engine is written in a different language from the rest of the app, and it finds some of the app's code by looking up its name. After the renaming, the names it looked for no longer existed, so the app closed on start.
- The kit now carries a list of names the shrinking tool must leave alone, and every app that uses the kit gets that list automatically.
- If a lookup fails anyway, the app now reports a clear error with a line in the log, instead of closing without a word.
- With the fix, the shrunken test app loaded a model and streamed an answer.

## What happened

An Android app has two kinds of code in it. Most of it is written in Kotlin, a language for Android apps. The AI engine inside Llama Bro is written in C++, another programming language. It is built on llama.cpp, a free, open-source program that does the work of running the model.

The two kinds of code have to talk to each other. The C++ side does it by asking for a piece of Kotlin by its name, the way you would look someone up in a phone book. The system that connects the two is called JNI.

When a developer builds the release version of an app, the build runs a tool called R8. R8 makes the app smaller and harder to take apart. Among other things, it renames the app's code: a piece called something readable becomes `a`, the next one `b`. That is fine for the Kotlin code, which uses the new names everywhere. It is not fine for C++ code that still looks for the old names.

That is exactly what happened. The release version of my test app aborted at the very first moment the engine was loaded. R8 had renamed several pieces of Kotlin code that the C++ side looks up by name, and the lookup found nothing ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f28)).

```sketch
kind: flow
alt: The release build renames the Kotlin code, the engine looks it up by its old name, finds nothing, and the app closes.
steps:
  - { label: The release build renames the code, note: a readable name becomes "a" }
  - { label: The engine looks it up by the old name, note: at start-up }
  - { label: Nothing is found, note: the app closes, tone: warm }
```

I should say plainly that this was my own build, in my own test app. I do not know how many apps would have hit it. But any app using the kit that shrinks its code for release would have met the same crash had I not fixed it.

## The fix has two parts

**The keep list.** R8 can be told to leave certain names alone. Llama Bro's kit now ships a file of those instructions, and an app that uses the kit picks them up with no work of its own. The file names every piece of Kotlin the engine looks up. It also keeps the pieces that the engine calls back into, such as the one that receives each new piece of an answer as it is written.

**A clear failure.** The second part is for the day someone's setup is wrong in a way I did not think of. At start-up, the engine looks up each name it needs in turn. Before the fix, a failed lookup crashed the app on the spot. Now every lookup is checked. If one fails, the engine writes a line to the log saying which name was not found and that the shrinking rules may be missing, then reports that it could not load. The app gets an ordinary error it can catch and show, instead of simply vanishing.

That second part matters more than it sounds. A crash with no message sends the developer hunting through the wrong place. An error that names the missing piece sends them to the right one.

## Did it work?

Yes. With the keep list in place, the shrunken test app started, loaded Llama 3.2 3B (a model with three billion numbers inside it), and streamed an answer. A model reads and writes text in small pieces of words. The answer was short, only 6 pieces, and the app read the question at 62.9 pieces a second and wrote its reply at 17.9 a second.

Those two speeds show that the model ran after the fix, not how fast it will run for you. Six pieces is far too little to measure a speed properly, and the record does not say which phone it was on. For measured speeds on a named phone, see [the benchmark reports](/benchmarks/).

## What is still open

The keep list is only as good as my knowledge of what the engine looks up. If I add a new lookup and forget to add its name, the same crash can come back for any app that shrinks its code.

My protection against that is a rule about the tests. The release version of the test app, shrunk the way a real app would be, has to load a model on a real phone, as part of the phone tests. The record says this is the regression check for the keep list ([how the phone tests are set up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)). If someone adds a lookup without adding its name, that test should fail, with the clear message from the second part of the fix.

## The details, for engineers

The story above is complete without this section. This is the exact list and the exact failure.

- **The failure.** The minified sample, the `minimal` sample's release build type (shrunk, signed with the debug key), aborted in `JNI_OnLoad`. The log showed the abort at `JNI_OnLoad+460`. R8 had renamed `NativeBridge`, `RequestSink`, `NativeError` and the listener interfaces.
- **The check that replaced the abort.** `JNI_OnLoad` looks up each class and method it needs. On a failed lookup it clears any pending exception, logs `JNI_OnLoad: <what> not found (R8 keep rules missing?)` and returns `JNI_ERR`. `System.loadLibrary` then throws `UnsatisfiedLinkError`, which an app can catch, where a null class used to abort the runtime.
- **The rules.** They live in `sdk/llamabro/consumer-rules.pro`, shipped in the AAR (the package an Android library is distributed as), and apply to every app that minifies with R8:

```
-keep class com.suhel.llamabro.internal.NativeBridge {
    native <methods>;
}
-keep interface com.suhel.llamabro.spi.RequestSink { *; }
-keep interface com.suhel.llamabro.internal.ProgressListener { *; }
-keep interface com.suhel.llamabro.internal.LogListener { *; }
-keep class com.suhel.llamabro.spi.NativeError {
    <init>(int, java.lang.String);
}
```

- **Why these.** `JNI_OnLoad` registers the native methods on `NativeBridge`, and the native threads call methods on the sink and listener interfaces and construct a `NativeError`.
- **One more rule in the same file.** Backend artifacts, the add-on packages that let the engine use the phone's graphics chip or AI chip, name their installer class in the app's manifest, and the core creates it by that name with reflection. A second rule keeps every `BackendInstaller` implementation and its public constructor. Without it the backend would be reported as failed instead of loading.
- **The rule for contributors.** Any class the native code looks up by name must be listed in `consumer-rules.pro`. The decision record puts it as shipping R8 keep rules for every class the JNI layer looks up, so that app shrinking does not break the JNI layer ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d20)).
- **The regression check.** Each acceptance flavour's minified release build loads a model on the device, which exercises the keep rules.

The SDK and the demo app are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
