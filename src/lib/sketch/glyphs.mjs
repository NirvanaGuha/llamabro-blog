// How wide each character of the handwriting font (Architects Daughter) is, as a share of the
// font size. There is no browser when the site is built, so labels are wrapped and placed from
// this table. The figures are the font's own advance widths, read from the file in
// node_modules/@fontsource/architects-daughter. Labels are drawn in capitals, so there are no
// lower-case letters here. A character that is missing takes `default`.
export const GLYPHS = {
	default: 0.66,
	' ': 0.4,
	A: 0.641, B: 0.711, C: 0.708, D: 0.648, E: 0.592, F: 0.692, G: 0.692, H: 0.605, I: 0.151,
	J: 0.529, K: 0.605, L: 0.692, M: 0.827, N: 0.627, O: 0.67, P: 0.638, Q: 0.713, R: 0.713,
	S: 0.643, T: 0.623, U: 0.562, V: 0.627, W: 0.94, X: 0.6, Y: 0.534, Z: 0.784,
	0: 0.631, 1: 0.128, 2: 0.572, 3: 0.509, 4: 0.681, 5: 0.708, 6: 0.627, 7: 0.615, 8: 0.648, 9: 0.569,
	'.': 0.141, ',': 0.178, ':': 0.167, ';': 0.124, '!': 0.135, '?': 0.506, "'": 0.162, '"': 0.236,
	'(': 0.298, ')': 0.352, '-': 0.311, '+': 0.524, '=': 0.492, '/': 0.455, '%': 0.519, '&': 0.67,
	'<': 0.476, '>': 0.472, '×': 0.471, '−': 0.311, '~': 0.444, '#': 0.638, '*': 0.508, '@': 1.043,
	'[': 0.425, ']': 0.541, _: 0.687, '|': 0.146, $: 0.557, '°': 0.22, 'µ': 0.49,
	// curly quotes and dashes, which the font draws about as wide as their plain forms
	'’': 0.162, '‘': 0.162, '“': 0.236, '”': 0.236, '–': 0.4, '—': 0.6,
};
