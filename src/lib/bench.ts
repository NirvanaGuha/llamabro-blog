import type { CollectionEntry } from 'astro:content';

type Report = CollectionEntry<'benchmarks'>['data'];
type Result = Report['results'][number];

export interface Row extends Result {
	deviceName: string;
	modelName: string;
	/** Share of full speed kept after sustained load, 0 to 1. */
	sustainedRatio?: number;
}

const one = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-GB');

/** Joins each result to its device and model, failing the build on a typo. */
export function rows(report: Report, id = 'report'): Row[] {
	const devices = new Map(report.devices.map((d) => [d.id, d]));
	const models = new Map(report.models.map((m) => [m.id, m]));
	return report.results.map((r) => {
		const device = devices.get(r.device);
		const model = models.get(r.model);
		if (!device) throw new Error(`${id}: result uses unknown device "${r.device}"`);
		if (!model) throw new Error(`${id}: result uses unknown model "${r.model}"`);
		return {
			...r,
			deviceName: device.name,
			modelName: [model.name, model.quant].filter(Boolean).join(' '),
			sustainedRatio: r.sustainedGenTps ? r.sustainedGenTps / r.genTps : undefined,
		};
	});
}

/** The numbers shown at the top of a report. Only those the data supports. */
export function headline(all: Row[]) {
	const stats: { label: string; value: string; detail: string }[] = [];
	if (!all.length) return stats;
	const where = (r: Row) => `${r.modelName} on ${r.deviceName} (${r.backend.toUpperCase()})`;

	const fastest = all.reduce((a, b) => (b.genTps > a.genTps ? b : a));
	stats.push({ label: 'Fastest generation', value: `${one(fastest.genTps)} tok/s`, detail: where(fastest) });

	const withPrompt = all.filter((r) => r.promptTps !== undefined);
	if (withPrompt.length) {
		const best = withPrompt.reduce((a, b) => (b.promptTps! > a.promptTps! ? b : a));
		stats.push({ label: 'Fastest prompt reading', value: `${one(best.promptTps!)} tok/s`, detail: where(best) });
	}

	const withTtft = all.filter((r) => r.ttftMs !== undefined);
	if (withTtft.length) {
		const quickest = withTtft.reduce((a, b) => (b.ttftMs! < a.ttftMs! ? b : a));
		stats.push({ label: 'Quickest first token', value: `${one(quickest.ttftMs!)} ms`, detail: where(quickest) });
	}

	const withSustained = all.filter((r) => r.sustainedRatio !== undefined);
	if (withSustained.length) {
		const worst = withSustained.reduce((a, b) => (b.sustainedRatio! < a.sustainedRatio! ? b : a));
		stats.push({
			label: 'Biggest thermal drop',
			value: `−${Math.round((1 - worst.sustainedRatio!) * 100)}%`,
			detail: where(worst),
		});
	}

	const withRam = all.filter((r) => r.peakRamMB !== undefined);
	if (withRam.length) {
		const heaviest = withRam.reduce((a, b) => (b.peakRamMB! > a.peakRamMB! ? b : a));
		stats.push({ label: 'Highest peak memory', value: `${one(heaviest.peakRamMB! / 1024)} GB`, detail: where(heaviest) });
	}
	const withLoad = all.filter((r) => r.loadTimeS !== undefined);
	if (withLoad.length && stats.length < 4) {
		const slowest = withLoad.reduce((a, b) => (b.loadTimeS! > a.loadTimeS! ? b : a));
		stats.push({ label: 'Slowest load', value: `${one(slowest.loadTimeS!)} s`, detail: where(slowest) });
	}
	return stats.slice(0, 4);
}

/** Results grouped by model for the chart, fastest device first. */
export function byModel(all: Row[]) {
	const groups = new Map<string, Row[]>();
	for (const r of all) groups.set(r.modelName, [...(groups.get(r.modelName) ?? []), r]);
	return [...groups].map(([model, items]) => ({ model, items: items.sort((a, b) => b.genTps - a.genTps) }));
}

export { one as formatNumber };
