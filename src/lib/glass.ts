/**
 * The glass's lens, ported from the Llama Bro demo app's LENS shader
 * (demo/designsystem/.../effects/glass/GlassShaders.kt, values from DemoGlass.kt).
 *
 * Within `bezel` of the rim the page is read from further in, by up to
 * `refraction` on a squared curve, as a convex edge bends light toward the
 * middle. Red bends `dispersion` more and blue as much less, so edges under the
 * rim fringe with colour. The middle is domed: it magnifies the page a little.
 *
 * On the web that is an SVG displacement map used as a backdrop-filter, which
 * only Chromium draws. Like the app's GlassTier, every other browser keeps the
 * "Light" glass from global.css: the same blur, veil and rim, without the bend.
 */
const STYLE = { bezel: 9, refraction: 22, dispersion: 0.2, dome: 1, domeReach: 0.3 };
const SVG_NS = 'http://www.w3.org/2000/svg';

const canLens = () =>
	typeof CSS !== 'undefined' &&
	CSS.supports('backdrop-filter', 'blur(1px)') &&
	// Only Chromium applies an SVG filter to what is behind an element.
	Boolean((navigator as { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands?.some((b) => b.brand === 'Chromium')) &&
	!matchMedia('(prefers-reduced-transparency: reduce)').matches;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The displacement at every pixel of a rounded rectangle of glass, as an image: red is x, green is y. */
function lensMap(width: number, height: number, radius: number, scale: number): string {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d')!;
	const image = ctx.createImageData(width, height);
	const cx = width / 2;
	const cy = height / 2;
	const m = Math.min(cx, cy);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const px = x + 0.5;
			const py = y + 0.5;
			const relX = px - cx;
			const relY = py - cy;
			const qx = Math.abs(relX) - (cx - radius);
			const qy = Math.abs(relY) - (cy - radius);
			const ox = Math.max(qx, 0);
			const oy = Math.max(qy, 0);
			const depth = radius - Math.hypot(ox, oy) - Math.min(Math.max(qx, qy), 0);
			// domed: read from nearer the glass's spine the deeper inside it
			const spineX = cx + Math.max(-(cx - m), Math.min(cx - m, relX));
			const spineY = cy + Math.max(-(cy - m), Math.min(cy - m, relY));
			const pull = 1 - STYLE.dome * STYLE.domeReach * smooth(Math.max(0, Math.min(1, depth / Math.max(m, 1))));
			let atX = spineX + (px - spineX) * pull;
			let atY = spineY + (py - spineY) * pull;
			if (depth > 0 && depth < STYLE.bezel) {
				let nx: number;
				let ny: number;
				if (qx > 0 && qy > 0) {
					const len = Math.hypot(ox, oy) || 1;
					nx = ox / len;
					ny = oy / len;
				} else if (qx > qy) {
					nx = 1;
					ny = 0;
				} else {
					nx = 0;
					ny = 1;
				}
				if (relX < 0) nx = -nx;
				if (relY < 0) ny = -ny;
				const k = 1 - depth / STYLE.bezel;
				const bend = STYLE.refraction * k * k;
				atX -= nx * bend;
				atY -= ny * bend;
			}
			// read inside the glass only
			atX = Math.max(0.5, Math.min(width - 0.5, atX));
			atY = Math.max(0.5, Math.min(height - 0.5, atY));
			const i = (y * width + x) * 4;
			image.data[i] = Math.round(255 * (0.5 + (atX - px) / scale));
			image.data[i + 1] = Math.round(255 * (0.5 + (atY - py) / scale));
			image.data[i + 2] = 128;
			image.data[i + 3] = 255;
		}
	}
	ctx.putImageData(image, 0, 0);
	return canvas.toDataURL();
}

const node = (name: string, attrs: Record<string, string | number>) => {
	const el = document.createElementNS(SVG_NS, name);
	for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
	return el;
};

let defs: SVGDefsElement | undefined;
let count = 0;

function lens(el: HTMLElement) {
	const width = Math.round(el.offsetWidth);
	const height = Math.round(el.offsetHeight);
	if (width < 8 || height < 8) return;
	const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, width / 2, height / 2);
	// twice the furthest any pixel is read from, so every displacement fits the map's 0 to 1
	const scale = 2 * (STYLE.refraction + Math.min(width, height) * 0.5 * STYLE.domeReach);

	if (!defs) {
		const svg = node('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
		svg.setAttribute('style', 'position:absolute;width:0;height:0');
		defs = node('defs', {}) as SVGDefsElement;
		svg.append(defs);
		document.body.append(svg);
	}
	const id = el.dataset.lensId ?? `lens-${++count}`;
	el.dataset.lensId = id;
	defs.querySelector(`#${id}`)?.remove();

	const filter = node('filter', {
		id,
		x: 0,
		y: 0,
		width,
		height,
		filterUnits: 'userSpaceOnUse',
		primitiveUnits: 'userSpaceOnUse',
		'color-interpolation-filters': 'sRGB',
	});
	const map = node('feImage', { x: 0, y: 0, width, height, result: 'map', preserveAspectRatio: 'none' });
	map.setAttribute('href', lensMap(width, height, radius, scale));
	filter.append(map);
	// one bend per colour: red a little more, blue a little less
	const channels = [
		['r', scale * (1 + STYLE.dispersion), '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'],
		['g', scale, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'],
		['b', scale * (1 - STYLE.dispersion), '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'],
	] as const;
	for (const [name, amount, matrix] of channels) {
		filter.append(
			node('feDisplacementMap', {
				in: 'SourceGraphic',
				in2: 'map',
				scale: amount,
				xChannelSelector: 'R',
				yChannelSelector: 'G',
				result: `${name}0`,
			}),
			node('feColorMatrix', { in: `${name}0`, type: 'matrix', values: matrix, result: name }),
		);
	}
	filter.append(
		node('feComposite', { in: 'r', in2: 'g', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'rg' }),
		node('feComposite', { in: 'rg', in2: 'b', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0 }),
	);
	defs.append(filter);

	const blur = getComputedStyle(el).getPropertyValue('--g-blur').trim() || '3px';
	el.style.backdropFilter = `blur(${blur}) url(#${id}) saturate(1.48) brightness(1.06)`;
}

export function initGlass() {
	// the light on the rim follows the pointer
	document.addEventListener(
		'pointermove',
		(event) => {
			const glass = (event.target as Element | null)?.closest?.<HTMLElement>('.glass.press');
			if (!glass) return;
			const box = glass.getBoundingClientRect();
			glass.style.setProperty('--mx', `${event.clientX - box.left}px`);
			glass.style.setProperty('--my', `${event.clientY - box.top}px`);
		},
		{ passive: true },
	);

	if (!canLens()) return;
	document.documentElement.dataset.glass = 'full';
	const observer = new ResizeObserver((entries) => {
		for (const entry of entries) lens(entry.target as HTMLElement);
	});
	document.querySelectorAll<HTMLElement>('[data-lens]').forEach((el) => observer.observe(el));
}
