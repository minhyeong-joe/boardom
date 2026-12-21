import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { showRoomDialog } from "./roomChatFocus";

export function RoomVoteDialog({ title, description, blocked, onDismiss, children }: {
	title: string;
	description: string;
	blocked?: boolean;
	onDismiss: () => void;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const descriptionId = useId();
	useLayoutEffect(() => {
		const element = dialog.current;
		if (!element || blocked) return;
		const sync = () => {
			const otherModal = Array.from(document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]'))
				.some((other) => other !== element);
			if (otherModal && element.open) element.close();
			if (!otherModal && !element.open) showRoomDialog(element, true);
		};
		const observer = new MutationObserver(sync);
		observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "aria-modal"] });
		// Existing native dialogs open from effects, after their DOM nodes mount.
		let observing = true;
		queueMicrotask(() => { if (observing && element.isConnected) sync(); });
		return () => {
			observing = false;
			observer.disconnect();
			if (element.open) element.close();
		};
	}, [blocked]);

	return createPortal(
		<dialog
			ref={dialog}
			aria-labelledby={titleId}
			aria-describedby={descriptionId}
			onKeyDown={(event) => {
				if (event.key !== "Escape" || event.currentTarget.matches(":modal")) return;
				event.preventDefault();
				event.stopPropagation();
				onDismiss();
			}}
			onCancel={(event) => { event.preventDefault(); onDismiss(); }}
			className="room-ui room-chat-compatible-dialog m-auto w-sm max-w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-black/65"
		>
			<h2 id={titleId} className="text-base font-semibold text-ink">{title}</h2>
			<p id={descriptionId} className="mt-2 text-sm text-muted">{description}</p>
			{children}
		</dialog>,
		document.body,
	);
}

export function VoteCountdown({ deadline, label }: { deadline: number; label: string }) {
	const [clock, setClock] = useState(() => performance.now());
	useEffect(() => {
		const timer = window.setInterval(() => setClock(performance.now()), 100);
		return () => window.clearInterval(timer);
	}, []);
	const remainingMs = Math.min(30_000, Math.max(0, deadline - clock));
	const seconds = Math.ceil(remainingMs / 1000);
	return (
		<div className="flex items-center gap-2">
			<div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={30} aria-valuenow={seconds}
				className="h-1.5 flex-1 overflow-hidden rounded-full bg-interactive">
				<div className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-100 motion-safe:ease-linear ${remainingMs <= 5000 ? "bg-danger-fill" : "bg-action-green"}`}
					style={{ width: `${remainingMs / 300}%` }} />
			</div>
			<span aria-hidden="true" className="min-w-5 text-right text-xs tabular-nums text-muted">{seconds}</span>
		</div>
	);
}

export function VoteButtons({ yesLabel, noLabel, disabled, onVote }: {
	yesLabel: string;
	noLabel: string;
	disabled?: boolean;
	onVote: (yes: boolean) => void;
}) {
	return (
		<div className="mt-3 grid grid-cols-2 gap-2">
			<button type="button" className="primary-button disabled:opacity-50" disabled={disabled} onClick={() => onVote(true)}>
				{yesLabel}
			</button>
			<button type="button" autoFocus className="secondary-button disabled:opacity-50" disabled={disabled} onClick={() => onVote(false)}>
				{noLabel}
			</button>
		</div>
	);
}
