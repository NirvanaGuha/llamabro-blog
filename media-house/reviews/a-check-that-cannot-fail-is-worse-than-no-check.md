# Review: a-check-that-cannot-fail-is-worse-than-no-check (i105)

Decision: sent back. The three cases are new, but the point the post makes is the point of a published post.

## Why it is sent back: the claim repeats a published post

- `/blog/a-test-you-have-never-seen-fail-is-not-a-test/` (F52, F53, F31) already argues: a green tick means nothing
  until you have seen the test go red, so break the code on purpose first. This draft opens with "A green tick that
  cannot turn red is worse than having no check at all" and closes with "when I add a check, I first make the app do
  the bad thing on purpose and make sure the check goes red. A check that has never been seen to fail has not been
  shown to work." That is the same claim and the same habit.
- `/blog/a-test-that-checks-an-answer-repeats-is-not-a-test-that-it-is-right/` (F71, F75) is about a test's idea of
  a right answer. No overlap in cases, but it is in the same thread and must be linked.
- The draft links neither post.
- The title has to change, so this is the writer's job, not an editor's edit.

## The different point these cases support

What the three cases share, and the published posts do not say: a pass only covers what the check could see, and none
of these checks said when it could not see.
- F204: the check read monkey's printed output. The freeze went to Android's log instead, so the check was blind to
  it. Fix: read something that carries the failure (time the main thread, fail at 5 s).
- F200: the code checker could not work out some names, skipped the rules that needed them, and still passed. It
  said nothing in normal output (the "unresolved reference" lines appeared with `debug` on). Fix: let it see the
  generated code, and make it print a warning naming any variant it cannot wire.
- F209: the long-lived background process saw an old copy of the library. It failed falsely this time; not measured
  whether it can also hide a real finding. Fix: a fresh process each run.

Suggested claim: "A pass means 'nothing wrong in what I could look at'. Ask each check what it reads, and make it say
out loud when it could not look." The habit at the end should be that (what does this check read; would it tell me
if
it read nothing), not "break it on purpose", which belongs to the earlier post. Link both earlier posts in one
sentence each, saying how this one differs. A new title along those lines, for example "A pass only covers what the
check could see", and a matching slug (editor-in-chief renames).

## Edits already made (keep them)

- Home screen: it was the emulator's launcher, not a phone's (F204 evidence). Now says so.
- F200: the draft said the warnings were in the normal log, "a few lines of warnings ... and a pass underneath them".
  F200 says they printed "with `debug` on". Now says nothing in the normal output showed it, and detailed logging
  printed the names.
- F200 fix: the draft said "I told the tool where the generated code lives" for both cases. That covers only
  `BuildConfig` (javac output on the classpath). The serializer case was fixed by using the reified
  `serializer<T>()`, which resolves (F200 "Means"). Now says both.
- F200: removed "instead of skipping it quietly" (not in the source). Plain readings now: "code that an add-on to the
  Kotlin compiler writes into my app as it builds it" (compiler plugin output) and "a small file of build settings,
  such as the version number, that the build writes out as code" (`BuildConfig`).
- F209: "I only half understand it" became "I do not know its cause" (F209: "Not measured: which daemon state causes
  it"). "as likely to hide" softened to the source's "can as easily silence a rule as trip one", marked as reasoning,
  not measured.
