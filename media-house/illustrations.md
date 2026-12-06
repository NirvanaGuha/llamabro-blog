# Illustrations

A post can carry hand-drawn pictures: wobbly ink outlines, a wash of colour, a few words in handwritten capitals. They
explain one idea each, the way you would on a whiteboard. A post may have several. The writer reads this before adding
one, and the editor before approving one.

A picture is a fenced block in the post's Markdown. The site draws it when it is built, so there is no image file to
make or keep:

````markdown
```sketch
kind: stack
alt: Of the 5.5 GB the loaded model took, about 2.6 GB was the mapped file and about 2.9 GB was the repacked copy.
caption: Qwen3.5 4B loaded on a OnePlus 13's CPU. The same weights, held twice.
unit: GB
parts:
  - { label: The mapped file, value: 2.6, tone: soft }
  - { label: The repacked copy, value: 2.9, tone: warm }
```
````

## When a picture earns its place

- **It carries one idea.** Two things that add up to a third. One number that dwarfs another. A whole and what fills it.
  Steps in an order. If you need a paragraph to say what the picture means, it is the wrong picture.
- **It shows what the post already says.** A picture is not a place for a new fact, a new number or a new claim. Put it
  straight after the sentence it illustrates.
- **It is not decoration.** No picture of a phone because the post is about phones. A table that reads well stays a
  table. One to three pictures in a breakdown or an opinion, at most one in a note.
- **Few words.** Three to six words a label. The post carries the explanation, the picture carries the shape of it.
  Labels are drawn in capitals, so a name whose capitals matter (`availMem`) reads worse in a picture than in a sentence:
  say what it is instead.

## The rules that keep it honest

- **Every number in a picture is checked like a number in a sentence.** `npm run mh:facts` reads the block. A figure in
  a label, a value or a caption must be in the post's `sources`, or in `derived`.
- **Bars and stacks are drawn to scale, from zero.** The module does this, and you cannot turn it off. So only put
  things in one picture that share a unit and were measured the same way: the same phone, the same model, the same test.
- **`alt` is required.** One sentence that says what the picture shows, for a reader who cannot see it. Write it so the
  post still makes sense with the picture removed.
- **Quote a label that has a comma or a colon** (`label: "Quiet for 3 s, or too long"`), or YAML reads it as two keys
  and the block is refused.
- **Look at it.** `npm run sketch -- src/content/posts/<slug>.md` checks every block and draws each to
  `.cache/sketches/<slug>-<n>.png`. Open the image. A mistake in a block (an unknown key, a missing `alt`, a label that
  is too long) also stops the site's build, with the reason.

## The four kinds

Every kind takes `alt` (required) and `caption` (optional, one plain sentence shown under the picture: what was
measured and on what).

`tone` colours a shape: `warm` (orange), `cool` (violet), `soft` (grey) or `plain` (no fill). Use colour for the one
thing the reader should look at, and `soft` for the rest.

### `equation`: how ideas combine

Shapes in a row, joined by operators. For "this and this give that", "this minus that leaves this", "where two things
overlap".

```sketch
kind: equation
alt: The memory the kernel says is available, minus a reserve, is what the context may use.
parts:
  - { shape: box, inside: Available, label: What the kernel says is available }
  - "-"
  - { shape: box, inside: 512 MiB, label: A reserve, labelAt: bottom, tone: soft }
  - "="
  - { shape: box, inside: Context, tone: cool }
```

- `parts`: up to nine, shapes and operators in turn.
- Operators: `+`, `-`, `=`, `->`, `x`, `!=`, `vs`. Quote `"-"` and `"="` so YAML reads them as text.
- A shape is `circle`, `box` or `venn`.
  - `circle` and `box`: `label` (outside, with a small arrow), `labelAt: top` or `bottom` (alternate them when
    neighbours' labels would crowd), `inside` (a word or two drawn in the shape, 24 characters at most), `tone`.
  - `venn`: two overlapping circles with the overlap coloured. `label` names the overlap, `left` and `right` name the
    circles.

### `flow`: steps in order

Boxes joined by arrows. For a sequence, a fallback order, a pipeline.

```sketch
kind: flow
alt: The SDK tries the NPU first, then the GPU, then the CPU.
steps:
  - { label: NPU, note: tried first, tone: warm }
  - { label: GPU }
  - { label: CPU }
```

- `steps`: two to six. Each has a `label` (40 characters at most), and may have a `note` under the box and a `tone`.

### `bars`: how much

Horizontal bars, to scale. For two to six amounts in one unit.

```sketch
kind: bars
alt: Android's availMem reported 3,377 MiB when the kernel's MemAvailable was 8,239 MiB.
unit: MiB
bars:
  - { label: What Android's API reported, value: 3377 }
  - { label: What the kernel reported, value: 8239, tone: warm }
```

- `value` is a plain number: `3377`, not `"3,377"`. The picture writes it with its comma and the `unit`.
- A range does not fit a bar. Use the table, or one end of the range and say which in the label.

### `stack`: a whole and its parts

One bar cut into two to five parts. For "of this much, this much was that".

- Give every part a `value` and they are drawn in proportion, each labelled with its figure and the `unit`. Give none
  and the parts are equal, for a whole whose shares were not measured.
- Parts much thinner than their neighbours leave no room for their labels, and the block is refused. Merge the small
  parts into one ("everything else"), or use `bars`.
- The values should add up to the whole the post names. If they are rounded and do not quite, say "about" in the `alt`.

## Changing how pictures are drawn

The drawing code is `src/lib/sketch/` ([Rough.js](https://github.com/rough-stuff/rough) for the wobble, the
Architects Daughter font for the lettering). That is site code, not a media-house run: change it deliberately, and
look at every published picture afterwards with `npm run sketch -- src/content/posts/*.md`.
