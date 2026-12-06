---
title: A passing check only covers what it could see
description: Three automatic checks on my Android app passed because they could not see the problem, and none of them said so. What each one read, and the two questions I now ask of any check.
pubDate: 2026-12-06
type: opinion
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f204
  - docs/research/findings.md#f200
  - docs/research/findings.md#f209
derived: []
asides: []
---

A green pass does not mean "nothing is wrong". It means "nothing is wrong in what this check could look at", and a check rarely tells you where its eyes stop.

I found three of these in [Llama Bro](/projects/llama-bro/), my project for running AI models on an Android phone with nothing sent over the internet. Each is an automatic check that runs before I accept a change. Each one passed while part of what it was meant to catch was out of its sight.

Two earlier posts cover nearby ground. [A test you have never seen fail is not a test](/blog/a-test-you-have-never-seen-fail-is-not-a-test/) is about proving a check can go red at all. [A test that checks an answer repeats is not a test that it is right](/blog/a-test-that-checks-an-answer-repeats-is-not-a-test-that-it-is-right/) is about a test's idea of a right answer. This one is about what a check is able to read, and whether it admits when it read nothing.

## A stress test that read the wrong place

Android has a tool called monkey that taps and swipes at random inside an app, much as a toddler would, to see if anything breaks. One of my checks runs it against the project's demo app for a while and passes if nothing goes wrong.

Two things were wrong. The first was loud: monkey stops when any app on the device crashes. The check runs on an emulator, a pretend phone on my computer, and when the emulator's own home screen crashed, my check failed for a reason that was not mine. A switch now tells monkey to carry on past other apps' crashes ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f204)).

The second was quiet, and it is the one that matters. I made the app's main thread, the part that answers your taps, stop responding for two minutes. To a person, that is an app frozen solid. The check passed. Android had noticed, and wrote an "app not responding" entry in its own log. But the check reads only what monkey prints, and monkey did not print the freeze. My own note said a failure of this check meant a crash or a freeze. It was wrong both ways: another app's crash could fail it, and a freeze could pass it.

The fix was to read something that does carry the failure. The check now times how long the main thread takes to answer, and fails if it takes more than five seconds. A 20-second freeze now fails it.

## A code checker that skipped what it could not read

The second is detekt, a tool that reads my code, written in Kotlin, the usual language for Android apps, and looks for mistakes and risky habits. It can fail a build when it finds one.

Some of its rules only work if the tool knows what each name in the code stands for. For two kinds of names it did not. One was code that an add-on to the Kotlin compiler (the program that turns my code into an app) writes in while it builds. The other was a small file of build settings, such as the version number, that the build writes out as code. The tool could not work out those names, so it skipped every rule that needed them, and the build still passed. Nothing in the normal output said so. Only with detailed logging on did it print each name it could not work out.

So "I checked everything" and "I checked what I could read" looked identical. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f200) has the changes. I pointed the tool at the place where the build writes the settings file, so it can read it. For the add-on's code, I switched to a way of writing the same thing that the tool can follow and that builds to the same result. The fix copies what this version of the tool does for itself, so a future upgrade may change it. The part I care about most: the tool now prints a warning naming any kind of build it cannot set up this way. It says out loud when it cannot look.

## A build tool that remembered the old code

The third is smaller, and I do not know its cause. Gradle, the tool that builds Android apps, keeps a program running in the background between builds so the next one starts faster. After I changed my library, the code checker, running in the background program that had built the earlier code, claimed a function did not exist and flagged a mistake that was not there. The same code passed in a fresh one.

That one failed, which is the useful direction. What I did not measure is the other direction: whether the old background program can also hide a real mistake. By my reading, a name read wrongly can as easily silence a rule as trip one. That is reasoning, not a measurement, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f209) says so. The checks now run in a fresh program every time, at about 25 seconds more per run. A check that sees an old copy of the code is looking at something other than the code I am about to accept.

## The objection

The fair objection is that this is a lot of care for tools that mostly work. Every check has gaps, and a team that chases every one never ships. I agree that you cannot make a check see everything.

But these were not gaps at the edge. Each was the case the check exists for: a freeze, a risky pattern in code the build writes, a changed library. And none of them looked broken. So I now ask two questions when I add a check or trust one: what does it actually read, and would it tell me if it read nothing? If the answer to the second is no, the pass is only as wide as my guess about what it could see.

These runs were on one emulator and one Mac, with one run of random taps for the monkey test, so they show what went wrong in my setup, not how often it goes wrong elsewhere. The code is in the [Llama Bro repository](https://github.com/whyisitworking/llama-bro).
