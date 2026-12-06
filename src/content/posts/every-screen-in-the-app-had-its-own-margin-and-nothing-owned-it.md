---
title: Every screen in my app had different margins, because no one piece of code set them
description: I looked at 58 pictures of the Llama Bro demo app and found side margins anywhere from 12 to 41 dp, seven text sizes with no pattern and two different main colours. Nudging numbers would not have fixed it. Why, what did, and the checks that stop it coming back.
pubDate: 2026-12-06
type: breakdown
tags: [Llama Bro, Android, testing]
sources:
  - docs/research/findings.md#f109
  - docs/decisions.md#d48
  - docs/decisions.md#d113
  - docs/testing.md#the-design-system-gates-ds
  - docs/testing.md#performance-budgets-perf
  - docs/research/history.md#pd-the-demo-app-and-its-design-system
  - docs/research/findings.md#f108
  - docs/design/demo-app.md#83-spacing-and-the-gutter
  - docs/design/demo-app.md#84-layout-primitives
  - demo/app/src/androidTest/kotlin/com/suhel/llamabro/demo/journey/WalkJourneys.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It comes with a demo app, a chat app anyone can install, and I wanted that app to look cared for. It did not. When I finally looked at every screen side by side, almost nothing lined up with anything else.

This post is about building app screens, not about AI.

Two units appear below. A dp is the unit Android uses for lengths on a screen, made so that 16 dp looks about the same size on any phone. An sp is the same idea for the size of text, except that it also grows when someone sets their phone to larger text.

## The short version

- I looked at 58 pictures of the app, covering every screen, pop-up sheet and state, in the light and dark looks. The side margin, the empty strip between the edge of the screen and the content, changed from one kind of screen to the next.
- The gap above a heading was the same as the gap below it, so headings floated between two groups and belonged to neither.
- The text used seven sizes with no pattern between them, and the app had two different main colours.
- The cause was that no single piece of code was in charge of the margin. Every screen chose its own, so adjusting numbers would only have made the next screen different again.
- The fix was one design system that sets the margin and the gaps, and two checks that fail the build if a screen goes its own way.

## What I found

I went through everything a person can reach in the app, in both the light and dark looks: 58 pictures in all ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f109)). I sorted what I saw into five groups.

### The side margins

Most screens kept their content 16 dp from the left and right edges. After that it got messy.

- The message box and the banners above it sat 12 dp in, so they stuck out past the chat's text and bubbles.
- The sheet that lists models sat 20 dp in.
- The menus for switching model, for how much the model should think, and for a message used 36 dp for their small section titles and 41 dp for their rows.
- The "Get more models" button sat at about 28 dp. That matched neither the edge of the card above it nor the text inside it.

That is five different margins in one small app, and a button at a sixth place that lines up with nothing.

```sketch
kind: bars
alt: The side margin of different parts of the app, from 12 to 41 dp, where most screens used 16. The "Get more models" button sat at about 28.
caption: Distance from the screen edge, as found in the audit. The 28 for "Get more models" is approximate. Drawn to scale.
unit: dp
bars:
  - { label: Message box and banners, value: 12 }
  - { label: Most screens, value: 16, tone: warm }
  - { label: The model sheet, value: 20 }
  - { label: "Get more models, roughly", value: 28 }
  - { label: Menu section titles, value: 36 }
  - { label: Menu rows, value: 41 }
```

### Distances between things

A heading should sit closer to what it describes than to what is above it. Otherwise the eye cannot tell which group it belongs to. On the Appearance, Models and Instructions screens, a heading was 24 dp from its own content and 24 dp from the content above. The headings floated.

The reverse happened elsewhere. A Save button sat 8 dp under its field, while a heading got 24 dp.

In the chat, the small line under a reply that shows its speed (`31 words/s`) and the time touched the text above it, while the row of buttons under the reply was far below. In the chat style with bubbles, that row nearly touched the message box. In one of the pop-up sheets, the options were 44 pixels apart in one place and 28 in another.

### The text

The app used seven text sizes: 28, 22, 20, 17, 15, 13 and 11 sp. There was no ratio between them. The three styles used 100 times were only 2 sp apart, which makes them hard to tell apart.

The messages from the person, the replies, the lists and the code were all about 15 sp. Row titles were bold in some lists and not in others, and the rule turned out to be whether the row had a tint. Titles of sheets were in a serif face (letters with small feet) and titles of screens were not.

### Pieces that said different things

- The app had two main colours: near-black on the Get, Save and New chat buttons, and navy on the round button, on the send button, on a selected item and on links.
- In the lists of models, a card's tint meant "this fits your phone", a navy border meant "this one is selected", and a badge meant "recommended", with the badge sitting across the card's top edge.
- The Settings, About and Storage screens were bare text with no groups, dividers or arrows.
- Some text at the end of a row stopped 47 dp short of the card's padding while other text sat right on it.

### Small defects

The audit also turned up smaller faults: a magnifying glass inside the field where you paste the access key some model downloads need; a Save button that was white on grey when disabled, too faint to pass the standard contrast check; a grey ring around the send button in some states; and models that were called by a nickname on first run and by their real name on the Get more models screen.

## Why nudging the numbers would not have worked

I could have gone screen by screen and set every margin to 16. I did not, because of how the code was built.

Most rows in the app came from one component, `DemoRow`, with 10 settings. One of them was how far in to sit, and its default was 12 dp. Callers that wanted something else overrode it with 0, or added their own padding on top. The title's weight depended on the tint. Its text took a fixed share of the row's width, which left any text at the end of the row stopping partway.

So the margin was decided in many places, each a few lines of code written for one screen. No one place set it. If I changed 12 to 16 in each place, the next screen added in a hurry would pick something new, and in a month the audit would find the same thing. What was missing was the rule, not the right numbers.

## What I changed

The fix is in [the decision I wrote down](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d48): the demo app follows one design system. I took Google's published design rules for Android apps, Material 3, as the base and used its text sizes and its 4 dp grid, so I was not inventing a new scale. After the audit the margin on every screen and sheet is 16 dp.

- A screen is now put together from a few layout pieces that decide the margin and the gaps themselves. A screen hands them its content and cannot hand them a margin.
- A heading sits 4 dp above what it describes, and 24 dp below the section before it, so it clearly belongs to what follows.
- The text sizes come from Material's named roles, and body text is 16 sp.
- There is one main colour, navy, and black is used only for text.
- A state has one signal: one thing says a model fits, another that it is selected, another that it is recommended.
- Section titles and rows use sentence case (only the first word starts with a capital), and each model has one name wherever you meet it.

The same fix removed a bug the audit had not been sure about. In the dark look, a lighter band showed behind the status bar while a sheet was open. The cause was wider than I saw at first: the window behind the app followed the phone's day or night setting, not the app's own look. So a dark app on a phone set to light showed a pale strip behind the status bar on every screen. Sheets only made it easier to see. The window now follows the app's own look.

## The checks that keep it fixed

The design system is enforced by the build, not by someone remembering. There are two checks, and a build that breaks either does not pass ([the test notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#the-design-system-gates-ds)).

**A ban on private numbers.** A screen may not write a size, a colour or a text style of its own. It has to use the named ones from the design system. My first version of this check was a text search, and it leaked. It missed `68.sp`, it missed `Dp(12f)`, it let Material's `Scaffold` and `AlertDialog` straight through, and a line that contained `0.dp` was skipped whole. I replaced the text search with a check that reads the code the way the compiler does, so a size written any way is caught ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d113)).

**A walk over every screen.** A test opens every screen and sheet in both looks and measures where the content starts. It must be 16 dp from the left edge and 16 dp from the right. I tried it out by setting the margin to 20 dp on purpose, and the test failed.

## What it cost, and what I left alone

Starting the app got a little slower. On my OnePlus 13, the first screen was fully drawn 198 ms after launch before the rework, and 255 ms after it, against a limit of 700 ms I had set ([the performance record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f108)). These timings are taken with a stand-in for the AI model, so they say what the app itself costs ([how they are measured](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#performance-budgets-perf)).

An independent review of the finished work found more. I fixed a grey ring on the send button, one model that went by several names, four different signals that all meant "selected", and a chat that was open but not marked as open.

The audit did not look at large text sizes, a phone turned sideways, a tablet or languages read right to left. Later I checked large text, a tablet and right to left; the record does not say sideways was checked. A tablet stretched the content across the whole window, so it is now capped at 640 dp wide. Reading right to left showed message bubbles stuck to fixed edges, icons that did not flip, and a code block that began scrolled the wrong way. I fixed those too ([the history](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/history.md#pd-the-demo-app-and-its-design-system)).

I left three things as they were, on purpose: the layout at the end of a model card, the size numbers inside the design system's own code, and the gap under "Picked for your phone".

Anyone can try the result in [the demo app](https://github.com/whyisitworking/llama-bro/releases/latest/download/llama-bro-demo.apk).

## The details, for engineers

The story above is complete without this section.

- **Gutters.** The banners at 12 dp are the limit and token banners; the 36 and 41 dp menus are the model switcher, Think menu and message menu. The project history lists the gutters as 12, 16, 20, 36 and 41 dp and leaves out the approximate 28. Literals such as `16.dp`, `24.dp` and `8.dp` sat in `LibraryScreen.kt`, `ModelSwitcherSheet.kt` stacked 16 dp of sheet padding on the row's own inset, and `SettingsScreens.kt` passed `inset = 0.dp`.
- **Type.** `DemoType` held 28, 22, 20, 17, 15, 13 and 11, the sizes of Apple's text styles, with no ratio. `DemoSpacing` had five steps, and no layout piece used them for a screen's gutter.
- **Now.** The layout pieces are `Screen`, `Sheet`, `Section`, `Stack` and `Inline`, which take content and never padding, with gaps from named steps only ([the layout notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/design/demo-app.md#84-layout-primitives)). The grid is 4 dp and 8 dp, and the gutter is the one value `gutter`, 16 dp ([the spacing notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/design/demo-app.md#83-spacing-and-the-gutter)).
- **The lint rule.** `DesignTokensDetector`, an Android Lint rule with four issues, runs inside `lintDebug` and the demo's `ds` step. It bans size literals (`12.dp`, `14.sp`, `Dp(…)`), colours (`Color(…)`, `Color.Red`) and type-role overrides (`TextStyle.copy(fontSize = …)`) outside the theme package. In the app's screens it also bans every Material composable except `Text` and `Icon`, and Compose's motion. Previews, samples and the debug gallery are exempt.
- **The walk.** `WalkJourneys` finds every area that carries the gutter marker, walks up to its container, and asserts the left and right distances are both 16 dp, within one pixel. It also asserts that the window background follows the app's theme.
- **Start-up.** Both timings are medians of 10 iterations of a release build with the Baseline Profile, on the OnePlus 13, with the fake engine and fake Hub swapped in.
