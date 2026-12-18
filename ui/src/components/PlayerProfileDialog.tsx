import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { Crown, History, UserPlus, UserX, X } from "lucide-react";
import type { Socket } from "socket.io-client";
import { friendLimitError } from "../api/friendsApi";
import { roomToast } from "../realtime/roomToast";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import { MemberAvatar } from "./MemberAvatar";
import { ModalDialog } from "./ModalDialog";
import { translations, type Language } from "../i18n/translations";
import { friendsText } from "../i18n/friendsText";
import { RoomEvents } from "../realtime/roomEvents";
import { useFriends } from "./friends/friendsContext";

export function PlayerProfileDialog({
	member,
	language,
	kickVoteLabel,
	roomPath,
	hostTransfer,
	onClose,
	onKickVote,
}: {
	member: RoomMemberIdentity;
	language: Language;
	kickVoteLabel?: string;
	roomPath: string;
	hostTransfer?: { socket: Socket; roomId: string; disabled?: boolean };
	onClose: () => void;
	onKickVote?: () => void;
}) {
	const messages = translations[language];
	const friends = useFriends();
	const friendLabels = friendsText[language];
	const friendRequestPending = friends?.hasOutgoingRequest(member);
	const alreadyFriends = friends?.friends.some(({ userId }) => userId === member.userId);
	const [sendingFriendRequest, setSendingFriendRequest] = useState(false);
	const [friendRequestError, setFriendRequestError] = useState<ReturnType<typeof friendLimitError> | "requestFailed">();
	const labels = messages.hostTransfer;
	const dialog = useRef<HTMLDialogElement>(null);
	const transferTitleId = useId();
	const [confirmTransfer, setConfirmTransfer] = useState(false);
	const [transferring, setTransferring] = useState(false);
	const [transferError, setTransferError] = useState("");
	useEffect(() => {
		dialog.current?.showModal();
	}, []);

	async function addFriend() {
		if (!friends || sendingFriendRequest) return;
		setSendingFriendRequest(true);
		setFriendRequestError(undefined);
		try {
			await friends.requestFriend(member);
		} catch (error) {
			setFriendRequestError(friendLimitError(error) ?? "requestFailed");
		} finally {
			setSendingFriendRequest(false);
		}
	}

	async function transfer() {
		if (!hostTransfer || hostTransfer.disabled || !hostTransfer.socket.connected || transferring) return;
		setTransferring(true);
		setTransferError("");
		try {
			const result: { ok: boolean; code?: string } = await hostTransfer.socket.timeout(5_000).emitWithAck(
				RoomEvents.TRANSFER_HOST, { roomId: hostTransfer.roomId, targetUserId: member.userId },
			);
			if (!dialog.current) return;
			if (result.ok) {
				roomToast(labels.success(member.displayName), "success");
				onClose();
			} else {
				setTransferError(result.code === "TARGET_UNAVAILABLE" ? labels.unavailable
					: result.code === "NOT_HOST" ? labels.notHost : labels.failed);
			}
		} catch {
			if (dialog.current) setTransferError(labels.failed);
		} finally {
			if (dialog.current) setTransferring(false);
		}
	}

	const profile = createPortal(
		<dialog
			ref={dialog}
			onClose={(event) => { if (event.target === event.currentTarget) onClose(); }}
			aria-labelledby="room-player-profile-title"
			className="room-ui m-auto w-sm max-w-[calc(100%-2rem)] rounded-xl border border-line bg-paper p-5 text-ink shadow-xl backdrop:bg-black/65"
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
				<MemberAvatar avatarId={member.avatarId} size={64} previewName={member.displayName} />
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
			{friends && member.userId !== friends.accountId && (
				<>
					<button type="button" className="secondary-button mt-2 flex w-full items-center justify-center gap-2"
						disabled={friendRequestPending || alreadyFriends || sendingFriendRequest}
						onClick={() => void addFriend()}>
						<UserPlus size={16} aria-hidden="true" />
						{alreadyFriends ? friendLabels.alreadyFriends : friendRequestPending ? friendLabels.requestPending : friendLabels.addFriend}
					</button>
					{friendRequestError && <p role="alert" className="mt-1 text-center text-xs text-danger-red">{friendLabels[friendRequestError]}</p>}
				</>
			)}
			{hostTransfer && (
				<button type="button" aria-haspopup="dialog" disabled={hostTransfer.disabled}
					onClick={() => { setTransferError(""); setConfirmTransfer(true); }}
					className="secondary-button mt-2 flex w-full items-center justify-center gap-2">
					<Crown size={16} aria-hidden="true" />{labels.label}
				</button>
			)}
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

	return <>
		{profile}
		{confirmTransfer && (
			<ModalDialog titleId={transferTitleId} dismissible={!transferring} onClose={() => setConfirmTransfer(false)}
				className="room-ui m-auto w-sm max-w-[calc(100%-2rem)] rounded-xl border border-line bg-paper p-5 text-ink shadow-xl backdrop:bg-black/65">
				<h2 id={transferTitleId} className="m-0 wrap-anywhere text-base font-semibold">{labels.confirm(member.displayName)}</h2>
				{transferError && <p role="alert" className="mt-3 mb-0 text-sm text-danger-red">{transferError}</p>}
				<div className="mt-4 flex flex-wrap justify-end gap-2">
					<button type="button" autoFocus onClick={() => setConfirmTransfer(false)} disabled={transferring} className="secondary-button">
						{messages.cancel}
					</button>
					<button type="button" disabled={transferring || !hostTransfer || hostTransfer.disabled}
						onClick={() => void transfer()} className="primary-button">
						{transferring ? messages.working : labels.label}
					</button>
				</div>
			</ModalDialog>
		)}
	</>;
}
