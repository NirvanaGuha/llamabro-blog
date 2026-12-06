#!/usr/bin/env node
// Checks the ```sketch blocks in a post and draws each one to an image, so whoever wrote it
// (a person or an agent) can look at the picture before it is published.
//
//   npm run sketch -- src/content/posts/<slug>.md [more.md ...] [--dark]
//
// Images go to .cache/sketches/<post>-<n>.png (and .svg). Nothing in the post is changed.
// It exits with an error if any block cannot be drawn, with the line the block starts on.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';
import { sketch, sketchBlocks, toSvg } from '../src/lib/sketch/render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const theme = args.includes('--dark') ? 'dark' : 'light';
const files = args.filter((a) => !a.startsWith('--'));
if (!files.length) {
	console.error('Usage: npm run sketch -- <post.md> [more.md ...] [--dark]');
	process.exit(1);
}

const out = join(root, '.cache', 'sketches');
mkdirSync(out, { recursive: true });

/**
 * The handwriting font ships as WOFF, which the image renderer cannot read. A WOFF file is an
 * ordinary font with each table compressed, so unpack it into .cache once.
 */
function unpackFont() {
	const woff = readFileSync(join(root, 'node_modules/@fontsource/architects-daughter/files/architects-daughter-latin-400-normal.woff'));
	const count = woff.readUInt16BE(12);
	const tables = Array.from({ length: count }, (_, i) => {
		const at = 44 + i * 20;
		const [offset, packed, length] = [woff.readUInt32BE(at + 4), woff.readUInt32BE(at + 8), woff.readUInt32BE(at + 12)];
		const bytes = woff.subarray(offset, offset + packed);
		return { tag: woff.subarray(at, at + 4), checksum: woff.readUInt32BE(at + 16), length, data: packed < length ? inflateSync(bytes) : bytes };
	});
	const head = Buffer.alloc(12 + count * 16);
	const power = 2 ** Math.floor(Math.log2(count));
	head.writeUInt32BE(woff.readUInt32BE(4), 0);
	head.writeUInt16BE(count, 4);
	head.writeUInt16BE(power * 16, 6);
	head.writeUInt16BE(Math.log2(power), 8);
	head.writeUInt16BE(count * 16 - power * 16, 10);
	const body = [];
	let offset = head.length;
	tables.forEach((table, i) => {
		const at = 12 + i * 16;
		table.tag.copy(head, at);
		head.writeUInt32BE(table.checksum, at + 4);
		head.writeUInt32BE(offset, at + 8);
		head.writeUInt32BE(table.length, at + 12);
		const padded = Buffer.alloc(Math.ceil(table.length / 4) * 4);
		table.data.copy(padded);
		body.push(padded);
		offset += padded.length;
	});
	const file = join(out, 'architects-daughter.ttf');
	writeFileSync(file, Buffer.concat([head, ...body]));
	return file;
}
const font = unpackFont();

let failed = false;
for (const file of files) {
	const blocks = sketchBlocks(readFileSync(resolve(file), 'utf8'));
	if (!blocks.length) console.log(`${file}: no sketch blocks`);
	blocks.forEach((block, i) => {
		try {
			const drawn = sketch(block.source);
			const svg = toSvg(drawn, { theme });
			const name = join(out, `${basename(file).replace(/\.mdx?$/, '')}-${i + 1}`);
			writeFileSync(`${name}.svg`, svg);
			const png = new Resvg(svg, { fitTo: { mode: 'zoom', value: 2 }, font: { fontFiles: [font], loadSystemFonts: false, defaultFontFamily: 'Architects Daughter' } }).render().asPng();
			writeFileSync(`${name}.png`, png);
			console.log(`✓ ${file}:${block.line}  ${drawn.kind}, ${drawn.pieces.length} piece${drawn.pieces.length === 1 ? '' : 's'}  →  ${name}.png`);
		} catch (error) {
			failed = true;
			console.error(`✗ ${file}:${block.line}  ${error.message}`);
		}
	});
}
process.exit(failed ? 1 : 0);
