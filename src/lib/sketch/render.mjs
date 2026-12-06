// Hand-drawn illustrations for posts.
//
// A post describes a picture in a fenced block:
//
//   ```sketch
//   kind: equation
//   alt: One sentence saying what the picture shows.
//   parts:
//     - { shape: circle, label: Work that matters }
//     - +
//     - { shape: circle, label: People who care }
//   ```
//
// and this module draws it: wobbly ink outlines from Rough.js, a flat wash of colour, and
// handwritten capitals. It runs when the site is built, so a page carries plain SVG and no script.
//
// A picture is a row of pieces (one shape, one operator, one step). On the site each piece is its
// own <svg> in a wrapping row, so a wide picture folds onto a narrow screen instead of shrinking
// until the lettering cannot be read. A piece is only as tall as its own shape and labels, and
// says where its centre line is (`cy`), so each row lines its shapes up and takes no more room
// than it needs. `toSvg` lays the same pieces out as one image.
//
// The format is documented for writers in media-house/illustrations.md.
import rough from 'roughjs';
import { parse } from 'yaml';
import { GLYPHS } from './glyphs.mjs';

const LABEL = 15; // px, the handwriting
const NOTE = 13;
const LEAD = 19; // line height of a label
const NOTE_LEAD = 16;
const PAD = 6;
const POINTER = 26; // room for the little arrow between a label and its shape
const TONES = ['warm', 'cool', 'soft', 'plain'];
const OPS = { '+': '+', '=': '=', '->': '→', '→': '→', '-': '−', '−': '−', x: '×', '×': '×', vs: 'vs', '≠': '≠', '!=': '≠' };

export class SketchError extends Error {}
const bad = (message) => {
	throw new SketchError(message);
};

// ---------------------------------------------------------------------------------------------
// Text: no browser at build time, so widths come from a table measured once from the font.

const width = (text, size) => [...text].reduce((w, ch) => w + (GLYPHS[ch] ?? GLYPHS.default), 0) * size;

/** Capitals, wrapped to a width. Returns the lines and the box they need. */
function block(text, max, size = LABEL, lead = LEAD) {
	const words = String(text ?? '').toUpperCase().split(/\s+/).filter(Boolean);
	const lines = [];
	let line = '';
	for (const word of words) {
		const next = line ? `${line} ${word}` : word;
		if (line && width(next, size) > max) {
			lines.push(line);
			line = word;
		} else line = next;
	}
	if (line) lines.push(line);
	return { lines, size, lead, w: Math.max(0, ...lines.map((l) => width(l, size))), h: lines.length * lead };
}
const none = { lines: [], w: 0, h: 0 };

// ---------------------------------------------------------------------------------------------
// Drawing: a tiny element tree, so the same picture can become HTML for the page or an SVG file.

const el = (tag, attrs = {}, children = []) => ({ tag, attrs, children });
const r = (n) => Math.round(n * 10) / 10;
const tidy = (d) => d.replace(/-?\d+\.\d+(e-?\d+)?/g, (n) => String(r(Number(n))));

function pen(seed) {
	const gen = rough.generator();
	let n = 0;
	const base = (more) => ({ roughness: 1.15, bowing: 1.1, seed: seed + (n += 7), ...more });
	const wash = (tone) => (tone && tone !== 'plain' ? { fill: '#000', fillStyle: 'solid' } : {});
	const out = (drawable, tone, dim) =>
		gen.toPaths(drawable).map((p) =>
			p.stroke === 'none'
				? el('path', { class: `sk-fill sk-${tone}${dim ? ' sk-dim' : ''}`, d: tidy(p.d) })
				: el('path', { class: 'sk-ink', d: tidy(p.d) }),
		);
	const line = (x1, y1, x2, y2) => out(gen.line(x1, y1, x2, y2, base({ roughness: 0.7 })));
	return {
		line,
		circle: (cx, cy, d, tone, dim) => out(gen.circle(cx, cy, d, base(wash(tone))), tone, dim),
		rect: (x, y, w, h, tone, dim) => out(gen.rectangle(x, y, w, h, base(wash(tone))), tone, dim),
		path: (d, tone) => out(gen.path(d, base({ ...wash(tone), roughness: 0.8 })), tone),
		arrow(x1, y1, x2, y2, head = 6) {
			const a = Math.atan2(y2 - y1, x2 - x1);
			const barb = (turn) => line(x2, y2, x2 - head * Math.cos(a + turn), y2 - head * Math.sin(a + turn));
			return [...line(x1, y1, x2, y2), ...barb(0.55), ...barb(-0.55)];
		},
	};
}

/** Lines of lettering, centred on x, the first line's top at y. */
function words(x, y, b, cls = 'sk-text', anchor = 'middle') {
	if (!b.lines.length) return [];
	return [
		el(
			'text',
			{ class: cls, x: r(x), y: r(y + b.size * 0.82), 'text-anchor': anchor },
			b.lines.map((text, i) => el('tspan', { x: r(x), dy: i ? b.lead : 0 }, [text])),
		),
	];
}

// ---------------------------------------------------------------------------------------------
// Checking a description before drawing it. A typo should stop the build, not draw the wrong thing.

function keys(what, value, allowed, required = []) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) bad(`${what} must be a set of "key: value" lines`);
	for (const key of Object.keys(value)) if (!allowed.includes(key)) bad(`${what}: unknown key "${key}" (allowed: ${allowed.join(', ')})`);
	for (const key of required) if (value[key] === undefined || value[key] === '') bad(`${what}: "${key}" is missing`);
}
function label(what, value, max = 60) {
	if (value === undefined) return;
	if (typeof value !== 'string' && typeof value !== 'number') bad(`${what} must be text`);
	if (String(value).length > max) bad(`${what} is ${String(value).length} characters; keep a label under ${max}. A picture carries a few words, the post carries the rest`);
}
function tone(what, value) {
	if (value !== undefined && !TONES.includes(value)) bad(`${what}: tone "${value}" is not one of ${TONES.join(', ')}`);
}
function list(what, value, min, max) {
	if (!Array.isArray(value)) bad(`${what} must be a list`);
	if (value.length < min || value.length > max) bad(`${what} has ${value.length} entries; it takes ${min} to ${max}`);
}
function amount(what, value) {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) bad(`${what} must be a number above zero (write 5426, not "5,426")`);
}
const figure = (value, unit) => `${value.toLocaleString('en-GB')}${unit ? ` ${unit}` : ''}`;

// ---------------------------------------------------------------------------------------------
// equation: shapes joined by + = → to show how ideas combine.

function equation(spec, p) {
	keys('equation', spec, ['kind', 'alt', 'caption', 'parts'], ['parts']);
	list('parts', spec.parts, 1, 9);

	const parts = spec.parts.map((part, i) => {
		const what = `parts[${i + 1}]`;
		if (typeof part !== 'object' || part === null) {
			const op = OPS[String(part).trim()];
			if (!op) bad(`${what}: "${part}" is not an operator (${Object.keys(OPS).join(' ')}) or a shape`);
			return { op, w: op === 'vs' ? 48 : 44, top: none, bottom: none, bodyH: 0 };
		}
		const shape = part.shape ?? 'circle';
		tone(what, part.tone);
		if (shape === 'venn') {
			keys(what, part, ['shape', 'label', 'left', 'right', 'labelAt', 'tone']);
			for (const k of ['label', 'left', 'right']) label(`${what}.${k}`, part[k]);
			const at = part.labelAt ?? 'top';
			if (at !== 'top' && at !== 'bottom') bad(`${what}: labelAt is "top" or "bottom"`);
			const overlap = part.label ? block(part.label, 170) : none;
			const left = part.left ? block(part.left, 88) : none;
			const right = part.right ? block(part.right, 88) : none;
			const sidesH = Math.max(left.h, right.h);
			const sides = { h: sidesH, w: left.w + right.w + 24, left, right };
			const [top, bottom] = at === 'top' ? [overlap, sides] : [sides, overlap];
			return { shape, part, top, bottom, overlap, sides, at, bodyW: 158, bodyH: 100, w: Math.max(158, overlap.w, sides.w) + 20 };
		}
		if (shape !== 'circle' && shape !== 'box') bad(`${what}: shape "${shape}" is not circle, box or venn`);
		keys(what, part, ['shape', 'label', 'inside', 'labelAt', 'tone']);
		label(`${what}.label`, part.label);
		label(`${what}.inside`, part.inside, 24);
		const inside = part.inside !== undefined ? block(part.inside, shape === 'box' ? 120 : 76) : none;
		const bodyW = shape === 'box' ? Math.min(150, Math.max(88, inside.w + 30)) : 100;
		const bodyH = shape === 'box' ? 72 : 100;
		const text = part.label !== undefined ? block(part.label, 150) : none;
		const at = part.labelAt ?? 'top';
		if (at !== 'top' && at !== 'bottom') bad(`${what}: labelAt is "top" or "bottom"`);
		return { shape, part, inside, bodyW, bodyH, top: at === 'top' ? text : none, bottom: at === 'bottom' ? text : none, w: Math.max(bodyW, text.w) + 20 };
	});

	return parts.map((s) => {
		const zone = (side) => (s[side].h ? s[side].h + POINTER : 0);
		const bodyH = s.op ? 36 : s.bodyH;
		const h = PAD + zone('top') + bodyH + zone('bottom') + PAD;
		const cy = PAD + zone('top') + bodyH / 2; // the centre line the row is lined up on
		const cx = s.w / 2;
		const nodes = [];
		if (s.op) {
			if (s.op === '+') nodes.push(...p.line(cx - 11, cy, cx + 11, cy), ...p.line(cx, cy - 11, cx, cy + 11));
			else if (s.op === '=') nodes.push(...p.line(cx - 12, cy - 5, cx + 12, cy - 5), ...p.line(cx - 12, cy + 5, cx + 12, cy + 5));
			else if (s.op === '≠') nodes.push(...p.line(cx - 12, cy - 5, cx + 12, cy - 5), ...p.line(cx - 12, cy + 5, cx + 12, cy + 5), ...p.line(cx - 7, cy + 13, cx + 7, cy - 13));
			else if (s.op === '−') nodes.push(...p.line(cx - 11, cy, cx + 11, cy));
			else if (s.op === '×') nodes.push(...p.line(cx - 9, cy - 9, cx + 9, cy + 9), ...p.line(cx - 9, cy + 9, cx + 9, cy - 9));
			else if (s.op === '→') nodes.push(...p.arrow(cx - 16, cy, cx + 16, cy, 9));
			else nodes.push(...words(cx, cy - LEAD / 2, block('vs', 60)));
			return { w: s.w, h, cy, nodes, glue: true };
		}
		const up = cy - s.bodyH / 2; // the shape's top edge
		const down = cy + s.bodyH / 2;
		const kind = s.part.tone ?? 'warm';
		if (s.shape === 'venn') {
			const rad = 50;
			const half = 29; // half the distance between the two centres
			const lens = Math.sqrt(rad * rad - half * half);
			nodes.push(...p.circle(cx - half, cy, rad * 2, kind, true), ...p.circle(cx + half, cy, rad * 2, kind, true));
			nodes.push(...p.path(`M${cx} ${r(cy - lens)}A${rad} ${rad} 0 0 1 ${cx} ${r(cy + lens)}A${rad} ${rad} 0 0 1 ${cx} ${r(cy - lens)}Z`, kind).filter((n) => n.attrs.class !== 'sk-ink'));
			const over = s.at === 'top';
			if (s.overlap.h) {
				const y = over ? up - POINTER - s.overlap.h : down + POINTER;
				nodes.push(...words(cx, y, s.overlap));
				nodes.push(...(over ? p.arrow(cx, up - POINTER + 3, cx, cy - lens + 5) : p.arrow(cx, down + POINTER - 3, cx, cy + lens - 5)));
			}
			const reach = Math.max(54, (s.sides.left.w + s.sides.right.w) / 4 + 8);
			for (const [text, dir] of [[s.sides.left, -1], [s.sides.right, 1]]) {
				if (!text.h) continue;
				const x = cx + dir * reach;
				const y = over ? down + POINTER : up - POINTER - text.h;
				nodes.push(...words(x, y, text));
				nodes.push(...(over ? p.arrow(x, down + POINTER - 3, cx + dir * 52, down - 12) : p.arrow(x, up - POINTER + 3, cx + dir * 52, up + 12)));
			}
			return { w: s.w, h, cy, nodes };
		}
		if (s.shape === 'circle') nodes.push(...p.circle(cx, cy, 100, kind));
		else nodes.push(...p.rect(cx - s.bodyW / 2, up, s.bodyW, s.bodyH, kind));
		nodes.push(...words(cx, cy - s.inside.h / 2, s.inside));
		if (s.top.h) nodes.push(...words(cx, up - POINTER - s.top.h, s.top), ...p.arrow(cx, up - POINTER + 3, cx, up - 4));
		if (s.bottom.h) nodes.push(...words(cx, down + POINTER, s.bottom), ...p.arrow(cx, down + POINTER - 3, cx, down + 4));
		return { w: s.w, h, cy, nodes };
	});
}

// ---------------------------------------------------------------------------------------------
// flow: steps in order, each a box, with an arrow to the next.

function flow(spec, p) {
	keys('flow', spec, ['kind', 'alt', 'caption', 'steps'], ['steps']);
	list('steps', spec.steps, 2, 6);
	const steps = spec.steps.map((step, i) => {
		const what = `steps[${i + 1}]`;
		const s = typeof step === 'object' && step !== null ? step : { label: step };
		keys(what, s, ['label', 'note', 'tone'], ['label']);
		label(`${what}.label`, s.label, 40);
		label(`${what}.note`, s.note);
		tone(what, s.tone);
		const text = block(s.label, 140);
		const boxW = Math.max(92, text.w + 30);
		const note = s.note !== undefined ? block(s.note, Math.max(boxW, 130), NOTE, NOTE_LEAD) : none;
		return { text, note, boxW, tone: s.tone ?? 'soft', w: Math.max(boxW, note.w) + 12 };
	});
	const boxH = Math.max(...steps.map((s) => s.text.h)) + 28;
	const cy = PAD + boxH / 2;
	return steps.flatMap((s, i) => {
		const cx = s.w / 2;
		const box = {
			w: s.w,
			h: PAD + boxH + (s.note.h ? 8 + s.note.h : 0) + PAD,
			cy,
			nodes: [...p.rect(cx - s.boxW / 2, PAD, s.boxW, boxH, s.tone), ...words(cx, cy - s.text.h / 2, s.text), ...words(cx, PAD + boxH + 8, s.note, 'sk-text sk-note')],
		};
		return i ? [{ w: 40, h: PAD + boxH + PAD, cy, nodes: p.arrow(5, cy, 35, cy, 9), glue: true }, box] : [box];
	});
}

// ---------------------------------------------------------------------------------------------
// bars: how much, drawn to scale from zero.

function bars(spec, p) {
	keys('bars', spec, ['kind', 'alt', 'caption', 'unit', 'bars'], ['bars']);
	list('bars', spec.bars, 2, 6);
	label('unit', spec.unit, 16);
	const W = 420;
	const rows = spec.bars.map((bar, i) => {
		const what = `bars[${i + 1}]`;
		keys(what, bar, ['label', 'value', 'tone'], ['label', 'value']);
		label(`${what}.label`, bar.label);
		amount(`${what}.value`, bar.value);
		tone(what, bar.tone);
		return { text: block(bar.label, W - 16), value: bar.value, figure: block(figure(bar.value, spec.unit), 200), tone: bar.tone ?? 'soft' };
	});
	const most = Math.max(...rows.map((row) => row.value));
	const room = W - 12 - 10 - Math.max(...rows.map((row) => row.figure.w));
	const nodes = [];
	let y = PAD;
	for (const row of rows) {
		nodes.push(...words(8, y, row.text, 'sk-text', 'start'));
		y += row.text.h + 3;
		const long = Math.max(3, (row.value / most) * room);
		nodes.push(...p.rect(8, y, long, 26, row.tone), ...words(8 + long + 10, y + 13 - LEAD / 2, row.figure, 'sk-text', 'start'));
		y += 26 + 16;
	}
	return [{ w: W, h: y - 16 + PAD, nodes }];
}

// ---------------------------------------------------------------------------------------------
// stack: one whole, cut into the parts that fill it.

function stack(spec, p) {
	keys('stack', spec, ['kind', 'alt', 'caption', 'unit', 'parts'], ['parts']);
	list('parts', spec.parts, 2, 5);
	label('unit', spec.unit, 16);
	const W = 420;
	const left = 10;
	const span = W - 20;
	const sized = spec.parts.every((part) => part && part.value !== undefined);
	const parts = spec.parts.map((part, i) => {
		const what = `parts[${i + 1}]`;
		keys(what, part, ['label', 'value', 'tone'], ['label']);
		label(`${what}.label`, part.label);
		if (part.value !== undefined) amount(`${what}.value`, part.value);
		else if (spec.parts.some((other) => other.value !== undefined)) bad(`${what}: give every part a value, or none`);
		tone(what, part.tone);
		return { ...part, size: sized ? part.value : 1, tone: part.tone ?? (i % 2 ? 'soft' : 'warm') };
	});
	const total = parts.reduce((sum, part) => sum + part.size, 0);
	let x = left;
	for (const [i, part] of parts.entries()) {
		part.x = x;
		part.w = (part.size / total) * span;
		part.cx = x + part.w / 2;
		part.above = i % 2 === 0;
		x += part.w;
	}
	// labels alternate above and below; each gets the room between its neighbours on the same side
	for (const [i, part] of parts.entries()) {
		const before = parts[i - 2]?.cx ?? -Infinity;
		const after = parts[i + 2]?.cx ?? Infinity;
		const room = Math.min(170, part.cx - before - 10, after - part.cx - 10);
		part.text = block(part.label, room);
		part.figure = sized ? block(figure(part.value, spec.unit), room, NOTE, NOTE_LEAD) : none;
		part.h = part.text.h + part.figure.h;
		const widest = Math.max(part.text.w, part.figure.w);
		part.wide = widest;
		part.tx = Math.min(W - widest / 2 - 2, Math.max(widest / 2 + 2, part.cx)); // kept inside the picture
	}
	// thin parts side by side leave no room for their labels: say so, rather than draw words on top of words
	for (const [i, part] of parts.entries()) {
		const next = parts[i + 2];
		if (next && part.tx + part.wide / 2 + 6 > next.tx - next.wide / 2) {
			bad(`parts[${i + 1}] and parts[${i + 3}]: their labels would overlap, because the parts are too thin to label. Merge the small parts into one, shorten the labels, or use bars`);
		}
	}
	const zone = (above) => Math.max(0, ...parts.filter((part) => part.above === above).map((part) => part.h + POINTER));
	const top = PAD + zone(true);
	const barH = 48;
	const nodes = [];
	for (const part of parts) nodes.push(...p.rect(part.x, top, part.w, barH, part.tone).filter((n) => n.attrs.class !== 'sk-ink'));
	nodes.push(...p.rect(left, top, span, barH, 'plain'));
	for (const part of parts.slice(1)) nodes.push(...p.line(part.x, top + 1, part.x, top + barH - 1));
	for (const part of parts) {
		const y = part.above ? top - POINTER - part.h : top + barH + POINTER;
		nodes.push(...words(part.tx, y, part.text), ...words(part.tx, y + part.text.h, part.figure, 'sk-text sk-note'));
		nodes.push(...(part.above ? p.arrow(part.tx, top - POINTER + 3, part.cx, top - 4) : p.arrow(part.tx, top + barH + POINTER - 3, part.cx, top + barH + 4)));
	}
	return [{ w: W, h: top + barH + zone(false) + PAD, nodes }];
}

const KINDS = { equation, flow, bars, stack };

// ---------------------------------------------------------------------------------------------

const hash = (text) => {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return (h >>> 0) % 100000;
};

/**
 * Turn the text of a sketch block into its pieces.
 * @param {string} source  the YAML inside the block
 * @returns {{ kind: string, alt: string, caption?: string, pieces: { w: number, h: number, cy: number, nodes: object[], glue?: boolean }[] }}
 */
export function sketch(source) {
	let spec;
	try {
		spec = parse(source);
	} catch (error) {
		bad(`not valid YAML: ${error.message.split('\n')[0]}`);
	}
	if (!spec || typeof spec !== 'object' || Array.isArray(spec)) bad('a sketch is "key: value" lines, starting with kind');
	const build = KINDS[spec.kind];
	if (!build) bad(`kind "${spec.kind}" is not one of ${Object.keys(KINDS).join(', ')}`);
	if (typeof spec.alt !== 'string' || spec.alt.trim().length < 20) bad('"alt" is missing or too short: say in one sentence what the picture shows, for a reader who cannot see it');
	if (spec.caption !== undefined && typeof spec.caption !== 'string') bad('"caption" must be text');
	// the same description always draws the same wobble, so a rebuild does not change the page
	const pieces = build(spec, pen(hash(source.trim()) + 1)).map((piece) => ({ ...piece, w: Math.ceil(piece.w), h: Math.ceil(piece.h), cy: r(piece.cy ?? piece.h / 2) }));
	return { kind: spec.kind, alt: spec.alt.trim(), caption: spec.caption?.trim(), pieces };
}

/** The sketch blocks in a Markdown file: their text and the line each starts on. */
export function sketchBlocks(markdown) {
	return [...markdown.matchAll(/^```sketch[^\n]*\n([\s\S]*?)^```[ \t]*$/gm)].map((match) => ({
		source: match[1],
		line: markdown.slice(0, match.index).split('\n').length,
	}));
}

// ---------------------------------------------------------------------------------------------
// Output.

/** An operator or an arrow stays with the piece after it, so a row never ends on a dangling "+". */
function units(pieces) {
	const out = [];
	for (let i = 0; i < pieces.length; i++) {
		const unit = [pieces[i]];
		while (pieces[i].glue && pieces[i + 1]) unit.push(pieces[++i]);
		out.push(unit);
	}
	return out;
}

/** For the page: a <figure> as a hast tree, one <svg> per piece so the row can wrap. */
export function toHast({ kind, alt, caption, pieces }) {
	const node = (n) =>
		typeof n === 'string' ? { type: 'text', value: n } : { type: 'element', tagName: n.tag, properties: n.attrs, children: n.children.map(node) };
	const art = el(
		'div',
		{ class: 'sketch-art', role: 'img', 'aria-label': alt },
		// each unit is one line of text whose baseline is its pieces' centre line: the row then lines
		// its units up by baseline (see .sketch-art in global.css)
		units(pieces).map((unit) =>
			el(
				'span',
				{ class: 'sketch-unit' },
				unit.map((piece) =>
					el('svg', { viewBox: `0 0 ${piece.w} ${piece.h}`, width: piece.w, height: piece.h, style: `vertical-align:${r(piece.cy - piece.h)}px`, 'aria-hidden': 'true', focusable: 'false' }, piece.nodes),
				),
			),
		),
	);
	return node(el('figure', { class: `sketch sketch-${kind}` }, caption ? [art, el('figcaption', {}, [caption])] : [art]));
}

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const xml = (n) =>
	typeof n === 'string'
		? escape(n)
		: `<${n.tag}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${escape(v)}"`).join('')}>${n.children.map(xml).join('')}</${n.tag}>`;

const PAPER = {
	light: { bg: '#ebebee', ink: '#1d1d1f', muted: '#606065', wash: 0.5 },
	dark: { bg: '#0b0b0c', ink: '#d5d5d9', muted: '#98989d', wash: 0.45 },
};

/**
 * For anything that is not the page (a preview image, a video frame): the whole picture as one SVG,
 * with its colours written in. Pieces fill a row up to `maxWidth` and then start another.
 */
export function toSvg({ alt, pieces }, { maxWidth = 760, theme = 'light', margin = 20 } = {}) {
	const c = PAPER[theme];
	const rows = [[]];
	for (const unit of units(pieces)) {
		const row = rows.at(-1);
		if (row.length && [...row, ...unit].reduce((w, q) => w + q.w, 0) > maxWidth) rows.push([...unit]);
		else row.push(...unit);
	}
	const wide = Math.max(...rows.map((row) => row.reduce((w, q) => w + q.w, 0)));
	let y = margin;
	const groups = [];
	for (const row of rows) {
		let x = margin + (wide - row.reduce((w, q) => w + q.w, 0)) / 2;
		const above = Math.max(...row.map((q) => q.cy));
		for (const piece of row) {
			groups.push(el('g', { transform: `translate(${r(x)} ${r(y + above - piece.cy)})` }, piece.nodes));
			x += piece.w;
		}
		y += above + Math.max(...row.map((q) => q.h - q.cy));
	}
	const style = `.sk-ink{fill:none;stroke:${c.ink};stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.sk-fill{stroke:none}.sk-warm{fill:#f7883f;fill-opacity:${c.wash}}.sk-cool{fill:#7b44f6;fill-opacity:${c.wash}}.sk-soft{fill:${c.ink};fill-opacity:.1}.sk-dim{fill-opacity:.22}.sk-text{font-family:'Architects Daughter';font-size:${LABEL}px;fill:${c.ink}}.sk-note{font-size:${NOTE}px;fill:${c.muted}}`;
	const w = Math.ceil(wide + margin * 2);
	const h = Math.ceil(y + margin);
	return xml(
		el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: 'img', 'aria-label': alt }, [
			el('style', {}, [style]),
			el('rect', { width: w, height: h, fill: c.bg }),
			...groups,
		]),
	);
}
