---
title: The test script said ALL PASS twice, and neither run had tested anything
description: Before I accept a change to my phone AI app, one script runs every check and prints ALL PASS or a failure. Twice it printed a pass when nothing had been checked. What went wrong, how I found out, and the one rule that closes the hole.
pubDate: 2026-12-06
type: breakdown
tags: [testing, methodology, Llama Bro]
draft: true
sources:
  - docs/research/findings.md#f132
  - docs/testing.md#demo-checks-demoscriptschecksh
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app anyone can install. Before I accept any change to that app, I run one script that I call the gate. It runs every automatic check I have, one after another, and ends with either a list of failures or two words: ALL PASS.

Twice, the gate said ALL PASS when a whole group of checks had not run. Nothing was broken in the app. The script that was supposed to catch breakage was broken instead, and it reported the best possible result.

This post is about those two runs: how a check can pass by doing nothing, how I noticed, and the rule I added so that it cannot happen again.

## The short version

- A green result only means something if the checks behind it actually ran. A check that never ran looks exactly like a check that passed.
- The first time, I asked the script to run two groups of checks and wrote the names in a form it did not understand. It ran neither, and still said ALL PASS.
- The second time, the pretend phone I test on was almost out of room. The app could not be installed on it, so no test ran, and the script counted that as a pass.
- The fix is one rule: a run in which nothing ran is a failure.
- Once I cleared the pretend phone's storage, the full gate ran 153 tests on the phone and covered 94.3% of the app's lines of code.

## What the gate is

My gate is a script called `check.sh`. It is made of steps, and each step is one kind of check. One step looks for sloppy code. One builds the app. Others run tests on a phone, or on an emulator, which is a pretend phone that runs as a program on my computer. One step, the monkey, taps and swipes at the app at random for a while and passes if the app never crashes and never freezes for more than 5 s.

A full run takes a long time, so the script lets me ask for only some of its steps. I type `--only` and then the names of the steps I want. That is a convenience, and it is also where the first problem was.

## The first pass that was not

I wanted two steps, `lint` and `quality`, and I typed them with a space between them: `--only "lint quality"`.

The script checked that each name was a real step, and both were. Then it went to run the steps, and there it looked for a list with commas between the names. A list with a space matched nothing. So no step ran. The script then did what it does at the end of any run: it saw that nothing had failed, and it printed ALL PASS.

It finished in seconds, which is not what a real run looks like, and it left behind the step logs from an earlier run. Anyone reading those logs afterwards would see the old results and believe they were new.

The proof came on the next full run. It failed the `quality` step on a line of code that the run I had called passed should have caught. That run had checked nothing at all.

## The second pass that was not

The second time was worse, because the script did run the step and the step still told me nothing.

The monkey step needs the app installed on the emulator. The emulator had a disk of 10 GB, and 142 MB of it was free. The install failed with a message that there was not enough space.

Here is what the script saw. The install was only the first stage of that step. After it failed, the tool that builds and runs the tests carried on, found no tests to run, and reported a successful build. A build with zero tests in it is, as far as the tool goes, a success. And the script treated a success as a pass.

The step "passed" in 6 s. The log for it holds the line saying the install failed, and the file of results for the step says `tests="0"`. Everything the step was for had been skipped, and the screen showed a pass.

```sketch
kind: flow
alt: A failed install led to zero tests running, which the build tool called a success, which the script counted as a pass.
caption: How the second run passed without testing anything.
steps:
  - { label: The install fails, note: 142 MB free of 10 GB, tone: warm }
  - { label: No test runs }
  - { label: The build is a success }
  - { label: The script says PASS, tone: warm }
```

## What I changed

The two holes have one cause. The script took the absence of a failure as a pass. What it has to ask is whether anything ran at all. So the changes are all one idea.

- **The step list takes commas or spaces.** `--only "lint quality"` now means the same as `--only lint,quality`.
- **A run in which no step ran fails.** It prints NO STEP RAN and stops with an error. The same message appears when I ask for a step that needs a phone and I have not given it one, because that also runs nothing.
- **A step that runs tests fails when its results hold no tests.** After each such step the script looks in the results file for a count of tests above zero. If it finds none, it says that no test ran, and it points me to the log, because an install that failed is the likeliest reason.
- **Old results are cleared first.** Before each step the script deletes the results of the run before. A leftover file from last time can no longer be mistaken for a test that ran now.

After these, a pass in a test step means that tests ran. That is all it ever should have meant.

## What it found when it ran for real

I wiped the emulator's storage and ran the full gate. This time it ran 153 tests on the device, then the whole-app stories, the monkey and the coverage report. Coverage measures how much of the app's code the tests touched, and it came to 94.3% of lines.

Those numbers are how the gate looks when it is doing its job. They are also the numbers that the two earlier runs, the ones that said ALL PASS, never had.

## What is still open

One test failed once on the freshly wiped emulator and passed when I ran it again. I do not know why. I am treating it as a possibly flaky test, meaning one that can pass or fail with the same code, and I am watching it. One miss is not enough to say more.

I also tested only my own script, on my own emulator. The rule I added is a small one. It catches a run in which nothing ran, and a test step in which no test ran. It does not catch a check that runs but looks at the wrong thing. That was the subject of [an earlier post about tests that pass for the wrong reason](/blog/a-test-you-have-never-seen-fail-is-not-a-test/).

If you take one thing from this for your own build, make it a rule you can state in a sentence: a run in which no step ran fails. Then add the same rule to every step, so that zero tests is a failure and not a success.

The full record of the two runs is in [the project's notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f132).

## The details, for engineers

Everything above is the whole story. This section is the exact mechanics, for anyone who wants to check the work or copy the idea.

- **The script.** `demo/scripts/check.sh`, in Bash. Its steps are `unit lint assemble ds quality scripts device journey monkey coverage map perf real`. The dates of the two runs were around 2026-11-14.
- **The first hole.** The check that every name in `--only` is a real step split the list on both commas and spaces. The code that decides whether a step runs matched against a comma list only. A space list passed the first and matched nothing in the second. The fix turns every run of spaces into one comma before the list is used: `only="$(echo "$only" | tr -s ' ' ',')"`.
- **The second hole.** On the failed install, `connectedDebugAndroidTest` finished with a successful Gradle build and an XML results file with `tests="0"`. The script's old test was only the exit code of the build.
- **The new test.** After a device step, the script copies the results XML for that step into its own folder and runs `grep -qsE 'tests="[1-9]'` over it. No match means the step fails with "no test ran".
- **Clearing.** The folder for that step's results is deleted before the run, so a file from an earlier run cannot satisfy the check. The device tests also clear the results folder before they start.
- **The empty run.** If the list of step results is empty at the end, the script prints `NO STEP RAN (a device step needs --device)` and exits with 1.
- **The monkey.** Three fixed seeds of 10,000 random events each, restricted to the app, with a fake engine in place of the model. It passes when the app never crashes and its main thread always answers within 5 s.
- **The wiped run.** 153 device tests, the journeys (whole-app stories on a fake engine), the monkey and the coverage step, at 94.3% of lines. On that fresh emulator, `RealDownloadJourneys.downloadSurvivesProcessDeath` missed the held note once and passed on the rerun. It is watched as a possible flake.
- **Scope.** One script, one emulator. I did not audit the other check scripts in the project for the same hole.
