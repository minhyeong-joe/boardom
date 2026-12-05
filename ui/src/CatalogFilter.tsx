import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export function CatalogFilter<Value extends string | number>({
	label,
	anyLabel,
	options,
	selected,
	onChange,
}: {
	label: string;
	anyLabel: string;
	options: { value: Value; label: string }[];
	selected: Value[];
	onChange: (values: Value[]) => void;
}) {
	const [open, setOpen] = useState(false);
	const filter = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const id = useId();
	const summary = options
		.filter(({ value }) => selected.includes(value))
		.map((option) => option.label)
		.join(", ") || anyLabel;

	useEffect(() => {
		if (!open) return;

		function closeOnOutsidePress(event: PointerEvent) {
			if (event.target instanceof Node && !filter.current?.contains(event.target)) {
				setOpen(false);
			}
		}

		document.addEventListener("pointerdown", closeOnOutsidePress);
		return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
	}, [open]);

	return (
		<div
			className="catalog-filter"
			ref={filter}
			onBlur={(event) => {
				if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
			}}
			onKeyDown={(event) => {
				if (event.key === "Escape" && open) {
					event.preventDefault();
					event.stopPropagation();
					setOpen(false);
					trigger.current?.focus();
				}
			}}
		>
			<span className="catalog-filter-label" id={`${id}-label`}>{label}</span>
			<button
				className="catalog-filter-toggle"
				type="button"
				ref={trigger}
				aria-expanded={open}
				aria-controls={`${id}-options`}
				aria-labelledby={`${id}-label ${id}-summary`}
				onClick={() => setOpen((wasOpen) => !wasOpen)}
			>
				<span id={`${id}-summary`} title={summary}>{summary}</span>
				<ChevronDown size={17} aria-hidden="true" />
			</button>
			<div
				className="catalog-filter-options"
				id={`${id}-options`}
				role="group"
				aria-labelledby={`${id}-label`}
				hidden={!open}
			>
				{options.map(({ value, label: optionLabel }) => (
					<label key={value}>
						{optionLabel}
						<input
							type="checkbox"
							checked={selected.includes(value)}
							onChange={(event) => onChange(event.target.checked
								? [...selected, value]
								: selected.filter((choice) => choice !== value))}
						/>
					</label>
				))}
			</div>
		</div>
	);
}
