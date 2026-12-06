---
title: My phone read a 167-page PDF in a third of a second, so the app adds no PDF reader of its own
description: Android can already pull the text out of a PDF. On my phone it read six of my own PDFs, including a 167-page book, quickly and cleanly, so Llama Bro does not ship its own PDF reader.
pubDate: 2026-12-06
type: note
tags: [Android, testing, Llama Bro]
sources:
  - docs/research/findings.md#f196
  - docs/decisions.md#d194
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/library/PdfText.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. You can attach a document to a chat and ask the model about it, and a lot of documents are PDFs. A PDF does not store its words as plain text. It stores where each letter goes on the page, so getting the words back out takes a program that knows the format. The usual answer is to add one to the app. This post is about why I did not.

## What I tried

Android has a PDF reader built in. Its job is to draw pages on screen, but it can also hand back the text of a page. On my phone, which runs Android 17, I pointed it at six PDFs of mine, from 1 to 167 pages: letters, a résumé, a policy document, a book and a scanned page.

## What came back

- **Speed.** The book, 167 pages, gave up its first page in 8 ms. All of its text took 363 ms the first time and 364 ms the second. That is about a third of a second for a whole book.
- **A shorter document.** A 14-page document of 2 MB took 384 ms the first time, about as long as the whole book, and 143 ms the second. My notes do not say why the first run was slower.
- **Memory.** The book took about 21 MB more of the phone's memory while it was open.
- **Clean text.** In none of the six were there broken letters, letters fused into one symbol, words stuck together or stray control characters.
- **Words split across lines.** In the book, 13 words were left with a hyphen where a line had broken them, out of 312,000 characters. I leave them as they come.
- **One oddity.** An offer letter kept three small icon symbols as odd characters in the text. Those are the only odd characters I found.
- **A scan.** A scanned page is only a photograph of a page, so there is no text to read. The reader said so: it reported no text, and took 139 ms to say it. Llama Bro tells the person the PDF has no text. It does not try to read the picture.

## Why that settled it

I had weighed three other ways of reading PDFs. One runs a small hidden web page inside the app that does the reading, which is how the web page of llama.cpp, the open-source program Llama Bro is built on, does it. Running web code hidden inside an Android app is not the usual way to do things there. Another adds a PDF library to the app, which would have cost about 6.8 MB. The third was one of the smaller libraries.

The built-in reader was fast and clean enough for chat attachments and for my library of documents, so I added nothing. That has a cost. If a phone's built-in reader gives poor text, the app has no reader of its own to fall back on, and that phone is stuck with it. But the built-in reader is the same PDF engine I would have added, and it is updated with the system.

## What I did not test

I tested one phone. I did not try a page with two columns, where text could come back in the wrong order. I did not try Android 12 to 14 either: those phones use a different version of the reader, and mine does not. Android 10 and 11 cannot attach PDFs at all, and an older phone gets a plain message saying why.

## For Android developers

On Android 17 I read the text page by page like this, copied from the app:

```kotlin
override fun textOf(index: Int) = renderer.openPage(index).use { page -> page.textContents.map { it.text } }
```

Each page came back as one piece of text. On API 35 and later `renderer` is the platform's `PdfRenderer`. On Android 12 to 14 the app makes the same call on `PdfRendererPreV`, which needs S extension 13. The full records are [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f196) and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d194).
