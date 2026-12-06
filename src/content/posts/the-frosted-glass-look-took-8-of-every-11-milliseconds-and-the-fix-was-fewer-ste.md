---
title: Frosted-glass bars kept my phone's graphics chip busy for 8 of the 11 milliseconds it has to draw each picture, and the fix was fewer steps
description: The chat screen in the Llama Bro demo app blurs whatever scrolls under its top and bottom bars, like frosted glass. On a flagship phone, drawing that used most of the time the phone has for each picture on screen. What I measured, what made it worse, and what made it cheap.
pubDate: 2026-12-06
type: breakdown
tags: [Llama Bro, benchmarking, methodology]
sources:
  - README.md#supported-hardware
  - research/p2/opencl-speed/results.md
  - docs/research/findings.md#f183
  - docs/research/findings.md#f185
  - docs/research/findings.md#f186
  - docs/research/findings.md#f187
  - docs/research/findings.md#f212
  - docs/decisions.md#d148
  - docs/decisions.md#d153
  - docs/decisions.md#d154
  - docs/decisions.md#d241
derived:
  - { value: "24", from: "(6.77 - 5.13) / 6.77 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Its demo app is a chat app, and I gave it a look borrowed from Apple's phones: the bars at the top and bottom of the screen are frosted glass. As a long chat scrolls underneath, the words blur and fade as they slide behind a bar.

It looks good. It also turned out to be expensive. My phone, a OnePlus 13, redraws its screen 90 times a second, so each new picture has 11.1 milliseconds (thousandths of a second) to be ready. With the glass on, scrolling a long chat kept the phone's graphics chip busy for 8 of those milliseconds in a typical picture. This post is about how I found that, the fix that made things worse, and the fixes that worked.

## The short version

- My test phone's screen redraws 90 times a second, so each picture has 11.1 milliseconds to be ready. Miss that, and the scrolling stutters.
- With the frosted-glass bars, the phone's graphics chip needed 8 milliseconds of that, on a flagship. A cheaper phone may have less room for it.
- The obvious saving made things worse. Doing the work in more, smaller steps made the typical picture faster and the stutter twice as common.
- What worked was blurring a half-size copy of the page, and letting each bar draw the glass of its own buttons instead of each button doing its own blur. Both cut the number of steps, not just the number of pixels.
- Phones that do not say they can handle it now get a lighter version of the glass.

## What a frame is, and what it costs

The screen redraws 90 times a second on this phone. Every redraw is a frame, and the phone has 11.1 ms (milliseconds) to get each one ready. If a frame is late, the screen shows the old picture for one more tick, and a person sees the scrolling hitch. Android calls a late frame janky.

I measure this the way an Android engineer would, with the phone's own frame statistics, and I look at percentiles. The 50th percentile is the typical frame. The 99th is the slow end: one frame in a hundred is slower than that.

The glass is made of two parts. Under each bar, the page is blurred more strongly the closer it gets to the screen edge, so the blur has no visible edge. And each round button and panel on a bar is its own small lens that bends and tints the page behind it, the way Apple's Liquid Glass does. Both parts are small programs that run on the graphics chip, and the page is drawn through them every frame ([the design decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d148)).

## The first number

I scrolled a long chat in the release build, the version people install, using 40 swipes of 350 ms over about 80 seconds, and read the phone's frame statistics for it. That gave 3,516 frames. The graphics chip took 8 ms at the typical frame and 10 ms at the 99th percentile, against 11.1 ms available. 1.4% of frames were late, and every late one was late on the graphics chip. One more was slow on the app's side ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f183)).

So the glass fit on this phone, with about 3 ms to spare. A phone with a slower graphics chip would likely not have 3 ms to spare, and I had no such phone to try.

## The saving that made it worse

The bars' blur also splits red from blue a little, which gives the glass a colour fringe near its edge. To do that, the blur's second step read each point three times. Moving that colour work into a third, small step looked free, because a shift and a blur give the same result in either order.

The typical frame did get faster, from 8 ms to 7 ms. But the frames near 10 ms doubled, from 51 to 116, and late frames went from 1.4% to 2.8%, or 3.2% right after installing the app, while the phone was still preparing its programs. I read that as: every extra step makes the phone draw a full-size picture of the page and then read it back. That moving of pixels costs more in a slow frame than the reading it saves. I did not isolate the cause beyond that.

I kept the colour work where it was. The lesson was in the measuring: the median had improved and the product had got worse, and only the slow end showed it.

## Blur a smaller copy

The next lever was to blur a copy of the page at half its width and height, a quarter of the pixels, with the blur's size and colour split halved to match. The small copy fades into the sharp page over the last tenth of the blur, so there is no seam.

I measured the chat with 300 messages being flung, on a copy of the app built for timing tests, 10 runs each. Android's benchmark tools report how late each frame finishes as its frame overrun. Below zero is early, above zero is late. At the typical, 90th and 99th percentile frame, the overrun went from minus 2.6, 2.5 and 7.2 ms to minus 3.6, minus 1.8 and minus 0.1 ms. The slow end had gone from 7.2 ms late to just on time. The main processor's time per frame at the 99th percentile went from 16.7 ms to 8.4 ms ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f185)).

One thing it did not fix. The chat's budget for the main processor, 6 ms at the 90th percentile, was still missed by 0.8 ms. That is the cost of the number of steps, which the next test went after.

## Count the steps, not the pixels

Each button and panel on a bar drew its own lens in two steps: a blur, then the bend. Each bar's blur was two more. To see which part mattered, I turned off only the lens's own blur step. The main processor's 90th-percentile time per frame went from 6.76 to 5.91 ms, and the overrun at the 90th from minus 1.8 to minus 3.2 ms. A step costs something fixed on the processor that sets up the drawing, whatever its size. So it is the number of steps that matters, not the pixels ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f186)).

I tried to fold the blur into the lens as a single step. It worked for a light blur, up to about 4 dp (a dp is Android's size unit, roughly the same physical size on any phone). Past that the glass showed visible blocks, because that version draws the page smaller instead of averaging it, so thin shapes go coarse. The two-step lens stayed.

What I did instead was let the bar draw the glass of its buttons and panels itself. The bar already blurs and bends its own strip. So each piece registers its shape with the bar, and the bar's two steps draw all of them, up to eight pieces. The piece draws only its edge highlight, its outline and its content. Same 300-message fling, same phone, 10 runs each, back to back: the main processor's time per frame at the 90th percentile went from 6.77 to 5.13 ms, about 24% less, with the blur kept. At the typical frame it went from 5.25 to 3.87 ms. The cost is that the buttons come out a touch softer, because they are drawn at the bar's half resolution, and the bar's heavier blur bleeds a few pixels into their edges ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f187)). Because of that softness, at first only the lighter phones drew their glass this way by default, and the full glass kept each button's own lens ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d154)).

```sketch
kind: bars
alt: "Main processor time per frame at the 90th percentile while flinging a chat of 300 messages: 6.77 ms with each button drawing its own glass, 5.13 ms when the bar draws it."
caption: 90th-percentile main processor time per frame, OnePlus 13, 90 Hz, same build run both ways.
unit: ms
bars:
  - { label: Each button its own, value: 6.77, tone: soft }
  - { label: Drawn by the bar, value: 5.13, tone: warm }
```

## At 120 Hz, the same lesson again

Later I set the phone to redraw 120 times a second, where a frame has 8.3 ms instead of 11.1. I also moved from scrolling to a reply appearing word by word, which redraws every piece of glass on every frame. The release build then missed its budget: at the 90th percentile, frames finished 2.9 ms late.

A trace of what the phone was doing showed the app finished its own part of each frame on time: 7 of 1,347 frames missed. The frames were queuing up afterwards, in the part of the phone that does the drawing and on the graphics chip. I then tried each part of the lighter glass alone on the full glass. Blurring a quarter-size copy for the bars instead of a half-size one: still 0.6 ms late. Dropping the buttons' own blur: 1.7 ms late. Letting the bar draw the buttons' glass: 1.3 ms early, and the app's own processor time per frame, at the typical frame, went from 10.6 ms to 6.6 ms. All the light settings together did a little worse than that one step alone: 0.6 ms early. That fits the picture so far, where the steps rather than the pixels are the cost ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f212)).

So the bars draw their buttons' glass on every phone now, not only on lighter ones. The buttons are a touch softer on every phone too, and I chose that over slower glass ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d241)).

## What a weaker phone gets

I have measured this on one phone, a flagship. I do not know yet what a mid-range phone does with it. Its graphics chip is the likelier limit, and the emulator on a computer cannot stand in for it, since it uses the computer's graphics chip.

Until I do, the glass comes in two weights. A phone that declares it meets a standard Android 13 sets for handling demanding media, and is not short on memory, gets the full glass. Any other phone gets a lighter one: the bars' blur runs on a copy a quarter of the size instead of half, and the glass that is not on a bar, such as the button that jumps to the latest message, bends without its own blur step. That is a guess from one phone's numbers, made by what the phone declares, not by testing it ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d153)).

## The details, for engineers

The story above is complete without this section.

- **Phone and build.** OnePlus 13 (CPH2649, Snapdragon 8 Elite, Android 17, Skia on Vulkan). The first numbers are from the release build and `dumpsys gfxinfo`, reset before each run. The later ones are from the benchmark build with `ScrollBenchmark.flingAChatOf300Messages` and `StreamingBenchmark`, 10 iterations each, run back to back.
- **The first run.** 3,516 frames, 1.42% janky, GPU 50th, 90th, 95th and 99th percentile 8, 8, 9 and 10 ms. With the colour split in a third 3-sample pass: 3,030 frames, 2.77% janky, GPU 7, 7, 9 and 10 ms. There is no run without the glass to subtract, so the 8 ms is the GPU's whole frame with the glass on.
- **Half-resolution blur.** The bars' progressive blur (24 dp, 25 taps in two runtime-shader passes) on a copy at half width and height, with radius and split halved. Frame overrun P50, P90, P99 from −2.6, 2.5, 7.2 ms to −3.6, −1.8, −0.1 ms. CPU frame time P90 8.2 to 6.8 ms. The chat's 6 ms CPU P90 budget was still 0.8 ms over.
- **One-pass lens.** Folding the blur into the lens shader over a 7 by 7 grid, with the page recorded up to 4 times smaller, shows blocks past about 4 dp of blur. A panel's blur is 10 to 12 dp. Android's blur shrinks with averaging and stays smooth.
- **Merged glass** (`GlassContainer`, up to eight `MergedShape`s per bar). CPU frame time P50, P90, P99 from 5.25, 6.77, 8.36 ms to 3.87, 5.13, 7.32 ms. Frame overrun P90 from −1.34 to −2.85 ms.
- **Tiers.** Full on `Build.VERSION.MEDIA_PERFORMANCE_CLASS` of 33 or more and not a low-memory phone. Light otherwise: the bars' blur on a quarter-size copy, and glass off the bars bends without its own blur pass. The chat's CPU budget went from 6 to 7 ms for the glass's share. Since the 120 Hz runs every bar running its blur shader (Android 13 and up) draws the glass on it, whatever the tier; `GlassTheme.merges` is gone.
- **120 Hz streaming.** A reply streaming at 60 tokens a second under the bars. The budget is frame overrun P90 at most 0 ms. 43% of frames were held in the buffer queue. Content capture by Android System Intelligence, about 1.7 ms of the main thread per frame, was ruled out: switching it off left the overrun at +2.9 ms. The Java heap held while streaming varied from 30 to 85 MB between runs of the same work, so I do not trust that reading.
- **Not measured.** The merged glass at 90 Hz, a mid-range phone, and streaming before the glass existed.

The demo app is on [the project page](/projects/llama-bro/), and the repo has the glass code in `FloatingFrame`.
