---
title: Testing each part of an app for tap size and screen readers is not testing the screen
description: The parts of my app's chat screen each passed an automatic check for things too small to tap and things a screen reader cannot name. On the real chat screen, 12 of 31 tests failed. Why each screen needs its own check.
pubDate: 2026-12-06
type: opinion
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f101
  - docs/research/findings.md#f106
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app, and the demo app is mostly a chat screen. This post is about how I tested that screen for people who use a screen reader (the phone reading out what is on screen, for someone who cannot see it), or who find small buttons hard to hit. Checks of this kind are called accessibility checks.

My claim: if a part of an app passes these checks on its own, you have learned very little. Each screen that uses the part in a new way needs its own check.

## What passed, and what failed

Android can check a screen for you while a test runs. The check looks at everything on screen and complains about the things that would trip someone up. Two of its complaints matter here. A thing you tap must be big enough to hit. And a thing that does something must have a name a screen reader can read out.

Each part of my chat screen, such as a message bubble or a sheet that slides up from the bottom, had its own test with this check switched on. All of them passed.

Then I switched the check on for the whole chat screen, with real messages in a real list. Of the 31 tests, 12 failed. The last run, after the fixes, passed 31 of 31.

The failures were two things:

- **Message bubbles and replies.** You press and hold a message bubble to act on it. The area that answers to that press was only as tall as the text, 37 to 40 dp. A dp is the unit Android uses for sizes on screen, meant to look about the same size on any phone, and the check wants at least 48. A short message made a thin target.
- **The handle on the bottom sheet.** It is the little bar you drag to pull a sheet up or down. It was 36 by 24 dp, and it had no name, so a screen reader had nothing to say about it.

Both belonged to the shared building blocks of the app, and both had passed their own tests. I described these faults, and the other problems found on the same screen, in [the post about the reviewer who checked it](/blog/a-reviewer-who-did-not-write-the-chat-screen-found-nine-problems-in-it/). This post is about what they say about testing.

## Why the parts passed

The tests on each part never put it where the problem is. A bubble tested alone sits in a box that is as big as it needs to be. And no test of a single part ever opened a real sheet. The trouble only showed in a real list, and when a real sheet was opened.

So the part was fine in the role the test gave it. In the role the screen gave it, it was not. The screen is where someone's thumb lands. If I want to know whether a thumb can hit the thing, that is where I have to look.

## The same tests found a bug

The screen-level tests also found something that had nothing to do with accessibility. While the app is writing a reply, it keeps a row for that reply in the chat's stored history, and it also draws the reply as it grows. The stored row was being drawn next to the growing one: an empty row you could tap, sitting there like a ghost. The chat screen now leaves the stored row out while the reply is being written.

No test of a single part could have seen this either. The part that draws a row was doing exactly what it was told. The mistake was in which rows the screen handed to it.

## The strongest objection

Checking every screen is more work, and more things to break. I think that is a fair complaint, and my own numbers show it.

The fix for the sheet handle was to use the plain 48 dp box from Material, Google's design kit for Android. That made every sheet 24 dp taller than my design drawings show, and I had to record again 15 saved screenshots that my tests compare the screen against. I tried two ways of keeping the drawings' exact sizes. One laid a bigger box out around the bar. The other pulled the content up over the box. Both failed the check, one of them whenever the first row of a sheet could be tapped and covered the lower half of the handle.

Screen-level checks also gave me false alarms. The check runs right after something happens in a test. If a drawer (the side panel) or a sheet is still sliding in, it reads a 48 dp button as 45 dp, because the moving surface clips it. On my OnePlus 13 there is a second version of the same trap: the system zooms an app open for about a second, and a check made then reads every button at about three quarters of its size. So the tests now wait for the screen to settle before they check. I turn the check off while a surface moves, and on again once it stops. After that every screen that has settled is checked.

I still think the work is worth it, for a plain reason. These costs are the price of a test that looks at what a person holds in their hand. A cheaper test that cannot see the problem costs nothing and tells you nothing.

## What I would do

I would keep the tests on each part: they are quick, and they catch mistakes inside the part. But I would not count them as the accessibility check. I would give every screen its own, with real content in it, and I would make the first thing each test does be to wait until nothing is moving.

This is one app, and one set of tests, on one phone and an emulator. I am not claiming the numbers 12 and 37 carry over to yours. The claim is smaller: the first time I ran the check on the real screen, it found what the parts had not, and it found it within one run.

The [full record of the first run](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f101) is in the project's research notes, along with the [later one about moving screens](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f106).

## The details, for engineers

The story above is complete without this. The check is `enableAccessibilityChecks()` in Compose UI tests.

- The long-press areas were the bubble composables, `UserBubble`, `ModelBubble` and `OpenReply`, in the `:designsystem` module. They now have a 48 dp touch area, which grows the tappable area without moving anything on screen.
- The sheet handle uses Material's plain 48 dp box and now has a label. Two alternatives that kept the mockups' pixels failed the check.
- The ghost row was the stored placeholder row of a reply being written, drawn next to the streaming row. `ChatItems` now leaves it to the streaming item. `ChatItemsTest.theReplyBeingWrittenIsNotAStoredRow` covers it.
- `ChatScreenTest.settleWindow` waits for the activity's zoom-open animation to finish before the first action.
- For drawers and sheets, the shell tests turn the check off across the move and on again once the screen is idle. The menu button is 48 dp because `IconAction` sets `size(48.dp)`.
