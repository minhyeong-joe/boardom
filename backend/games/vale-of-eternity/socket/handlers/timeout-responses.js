export function timeoutResponses({ type, context }, player) {
	if (type === "stoneOverflow") {
		const kept = { ...player.stones };
		let excess = kept.red + kept.blue + kept.purple - context.cap;
		for (const color of ["red", "blue", "purple"]) {
			const discard = Math.min(excess, kept[color]);
			kept[color] -= discard;
			excess -= discard;
		}
		return [kept];
	}
	const options = context.options ?? [];
	if (type === "cards") return [options.slice(0, context.minCount ?? context.count ?? 1)];
	if (type === "choice" && context.pickCount > 1) return [options.slice(0, context.pickCount)];
	return options;
}
