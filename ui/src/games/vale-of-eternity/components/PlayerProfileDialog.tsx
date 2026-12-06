import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { History, X } from "lucide-react";
import type {
	RoomMemberIdentity,
	RoomPlayerProfile,
} from "../../../../../shared/room-member";
import { getRoomPlayerProfile } from "../../../api/roomProfileApi";
import { MemberAvatar } from "../../../components/MemberAvatar";
import { translations } from "../../../i18n/translations";
import { useI18n } from "../i18n";

export function PlayerProfileDialog({
	member,
	roomPath,
	onClose,
}: {
	member: RoomMemberIdentity;
	roomPath: string;
	onClose: () => void;
}) {
	const { lang } = useI18n();
	const messages = translations[lang];
	const dialog = useRef<HTMLDialogElement>(null);
	const [profile, setProfile] = useState<RoomPlayerProfile>();
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		dialog.current?.showModal();
	}, []);

	useEffect(() => {
		const controller = new AbortController();
		void getRoomPlayerProfile(member.userId, controller.signal)
			.then((result) => {
				if (!controller.signal.aborted) setProfile(result);
			})
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true);
			});
		return () => controller.abort();
	}, [attempt, member.userId]);

	return createPortal(
		<dialog
			ref={dialog}
			onClose={onClose}
			aria-labelledby="room-player-profile-title"
			className="vale-game-surface m-auto w-sm max-w-[calc(100%-2rem)] rounded-xl border border-line bg-paper p-5 shadow-xl backdrop:bg-black/65"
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
		</dialog>,
		document.body,
	);
}
