# Review: i084, sent back (editor, 2026-12-07)

## Why it fails: the premise is out of date

The title, the description and the claim say the cause was never found. A later record says it was.
`docs/research/history.md#open-items`, the held-message note (F138):

> Its intermittent misses came from a test reading before the screen settled; the test now waits for the download
> ring (2026-11-19). No miss has been seen in the app.

F138 (2026-11-14) still reads "not root-caused; to revisit", and it was never marked superseded, so the records
disagree. A post published on 2026-12-06 cannot say "I never found the cause" or "I do not know" as if that were still
true. Rewrite it so the post says what both records support. One version that holds: on 2026-11-14 I wrote down that I
did not know, with what was ruled out and what to do next. Five days later the cause was found, and it was a fault in
the test (it looked at the screen before the screen had settled), not in the app. Do not add detail about how it was
found: the records do not say. Do not say the dump-the-screen step was built: no record says it was.

The title and slug must change (the slug is the editor-in-chief's call). The backlog `title` and `angle` need the same
change.

## Opinions must be ones the records hold

The post is in Suhel's voice. These are his stated practice, in `AGENTS.md#test`. Cite it and build the claim on it:

- "A flaky test is a race until proven otherwise. Find the cause; never add retries."
- "Look before fixing. Read the actual log, stack, screen dump or trace. Never guess a tag, a label, a cause or a
  limit from the code."

They also fit the outcome: the cause turned out to be a test reading too early, a timing fault in the test. Say it in
plain words.

Cut, or cut down to what happened, these sentences. They are the writer's reasoning, and no record holds them:

- "The easy ending was a sentence like 'probably the virtual phone being slow'. It may even be true." (no record
  proposes that cause; the loaded-CPU run was a test of it and never reported)
- "The next person to hit the failure reads 'slow emulator', reruns until it goes green, and learns nothing. I would
  have shut the door that the next failure needs open."
- "What I can say is that the entry costs a paragraph and the next miss costs much more if the log is gone again."
- The objection paragraph as a whole. The voice guide wants the strongest objection, but it has to be argued from the
  records. One that is there: F132 records the first miss only as "watched as a possible flake". That is the
  wait-and-see record that the post argues against.

## Edits I made (keep them)

- "passed 10 of 10 times": wrong. The evidence is `tests="10" failures="0"` for the class `FirstRunTest`, so the
  group of 10 tests passed once. Now reads "When its group of 10 tests was run again, all 10 passed". The same doubt
  applies to "passed 4 of 4" for the turn test. Write it as the record writes it, or leave the count out.
- Removed "I also did not leave the test as it was. The change that dumps the screen on a timeout…". This was false.
  F138 lists that only as a next step, and no record says it was done.
- "The note appears between two things": the source says a real miss would sit between the download state and the
  chat's rows. Reworded.
- "opens the chat by that model": the source says the chat is opened by its id. Now "and then opens that chat".
- "The library": now "the app's list of models on the phone".
- "the one place that might have shown": not in the source. Now "which might have shown".
- "stopped at my request": now "and stopped it".

## For a newcomer

- The third test: "while the model is waking up", "ends the turn" and the word "waking" all need saying as a person
  would see them, or the paragraph should go. It is a separate symptom, and the post's claim does not need it.
- Add `docs/research/history.md#open-items` and `AGENTS.md#test` to `sources`.
