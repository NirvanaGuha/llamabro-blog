---
title: Screen readers saw the last row of Settings as a strip four pixels tall
description: A row of my app's Settings page slid under a floating bar, and Android's accessibility check reported it as a thin strip with no name. Why it happened, why another screen size would have hidden it, and the test rule that handles it.
pubDate: 2026-12-11
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f193
  - demo/app/src/androidTest/kotlin/com/suhel/llamabro/demo/testing/Accessibility.kt
derived:
  - { value: "189", from: "2344 - 2155" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. It comes with a demo app, and I run Android's own accessibility checks against its screens. A screen reader is the phone reading out what is on screen, for someone who cannot see it. The checks look at what the phone would tell a screen reader about each thing on the screen: how big it is, so it can be tapped, and whether it has a name to read out. One of them failed on a row that looked perfectly fine. (I wrote separately about [why each screen needs its own check](/blog/testing-each-part-of-an-app-for-tap-size-and-screen-readers-is-not-testing-the-s/); this note is about one failure.)

## What went wrong

The Settings page is a list. Its last row, About, runs from 2155 to 2344 pixels down the screen. The app has a layout called Chat list, and in it a floating tab bar sits over the list, covering 2130 to 2340 pixels. So most of About is underneath the bar, and you reach it by scrolling it clear.

Compose, the toolkit Android apps use to build screens, leaves out of a thing's reported size any part that something else covers. So the phone did not describe a row 189 pixels tall. It described a strip 996 pixels wide and 4 pixels tall, at 2340 pixels, with no label. That strip is the few pixels of the row that stick out below the bar.

A strip like that is too small to tap and has no name, so the check flagged it on both counts. The four tests that open Settings in that layout failed on a Pixel 10 emulator (a simulated Pixel 10 running on my computer, 1080 by 2424 pixels). The check was judging the covered row by the strip left showing.

## Why the existing rules missed it

The check already knows that a half-visible row at the edge of a scrolling list is not a real problem, and it skips it. It has a rule for that, and my tests had a second rule of their own.

Both look for a row that reaches the top or bottom edge of the scrolling list. This strip stops 80 pixels short of that edge, because the bar is not at the edge of the list. It sits over the list. So neither rule applied.

## Why it depends on the screen size

Whether a row ends up under the bar depends on where the rows fall on that screen. On another screen size the rows fall differently, so the same test passes or fails by chance. On this one it failed. The failure came from the Pixel 10 emulator's size, not from a change in Android, and a different emulator could have hidden it.

I tested only this emulator, with the Chat list layout.

## The rule I added

My tests now set aside a size or a label complaint about a thing in a scrolling list when its top or bottom edge lies exactly on the edge of something outside the list that is at least as wide as it. Here, the bar's edge lies on the strip's edge, across its whole width. That is what gives it away.

The row itself is not exempt. Scrolled clear of the bar, it is checked whole, as before.

Here is the part of the test code that finds the bar. It is in the demo app's accessibility test file, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f193) has the measurements:

```kotlin
val cut = element.boundsInScreen
val outside = reaching.takeLastWhile { it !== scroller }.toSet() // the scroller's ancestors hold it
return descendants(reaching.last()).any { other ->
    if (other in outside || generateSequence(other) { it.parentView }.any { it === scroller }) return@any false
    val bar = other.boundsInScreen
    (bar.bottom == cut.top || bar.top == cut.bottom) && bar.left <= cut.left && bar.right >= cut.right
}
```

If your own accessibility checks fail on a tiny, unnamed strip beside a floating bar, print where the phone says each thing on the screen sits and compare the positions. The two edges that line up are the tell.
