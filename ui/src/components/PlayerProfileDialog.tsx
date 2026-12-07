import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { History, UserX, X } from "lucide-react";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import { MemberAvatar } from "./MemberAvatar";
import { translations, type Language } from "../i18n/translations";

export function PlayerProfileDialog({
	member,
	language,
	surfaceClassName = "",
	kickVoteLabel,
	roomPath,
	onClose,
	onKickVote,
}: {
	member: RoomMemberIdentity;
	language: Language;
	surfaceClassName?: string;
	kickVoteLabel?: string;
	roomPath: string;
	onClose: () => void;
	onKickVote?: () => void;
}) {
	const messages = translations[language];
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);

	return createPortal(
		<dialog
			ref={dialog}
			onClose={onClose}
			aria-labelledby="room-player-profile-title"
			className={`${surfaceClassName} m-auto w-sm max-w-[calc(100%-2rem)] rounded-xl border border-line bg-paper p-5 text-ink shadow-xl backdrop:bg-black/65`}
		>
			<div className="mb-5 flex items-center justify-between gap-3">
				<h2 id="room-player-profile-title" className="text-base font-semibold">
					{messages.profile}
				</h2>
				<button
					type="button"
					autoFocus
					aria-label={messages.closeProfile}
					className="grid size-9 cursor-pointer place-items-center rounded-md hover:bg-interactive"
					onClick={() => dialog.current?.close()}
				>
					<X size={24} aria-hidden="true" />
				</button>
			</div>
			<div className="flex items-center gap-4">
				<MemberAvatar avatarId={member.avatarId} size={64} />
				<dl className="m-0 min-w-0 space-y-2">
					<div>
						<dt className="text-xs text-muted">{messages.displayName}</dt>
						<dd className="wrap-anywhere font-semibold">
							{member.displayName}
						</dd>
					</div>
				</dl>
			</div>
			<Link
				className="primary-button mt-5 flex w-full items-center justify-center gap-2 no-underline"
				to={`/match-history?${new URLSearchParams({ player: member.userId })}`}
				state={{ returnToPrevious: true, roomPath }}
				onClick={onClose}
			>
				<History size={16} aria-hidden="true" />
				{messages.matchHistory}
			</Link>
			{onKickVote && (
				<button type="button" onClick={onKickVote} aria-haspopup="dialog"
					className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-danger-red/40 px-3 py-2 text-sm font-semibold text-danger-red hover:bg-danger-red/10">
					<UserX size={16} aria-hidden="true" />
					{kickVoteLabel}
				</button>
			)}
		</dialog>,
		document.body,
	);
}
