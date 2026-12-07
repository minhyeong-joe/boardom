import { Eye } from "lucide-react";
import type { ReactNode } from "react";
import type { RoomMemberIdentity } from "../../../shared/room-member";
import { MemberAvatar } from "./MemberAvatar";

export function RoomSpectators({ spectators, label, myPlayerId, onOpenProfile, idleIndicator }: {
  spectators?: (RoomMemberIdentity & { isIdle?: boolean })[];
  label: string;
  myPlayerId: string | null;
  onOpenProfile: (userId: string) => void;
  idleIndicator?: ReactNode;
}) {
  return (
    <>
	{spectators && (
		<div className="group relative z-50 text-sm text-muted">
			<div
				role="group"
				className="peer flex items-center gap-1.5 rounded px-2 py-1"
				aria-label={`${label}: ${spectators.length}`}
				tabIndex={spectators.length > 0 ? 0 : undefined}
			>
				<Eye size={14} aria-hidden="true" className="inline-block" />
				<span aria-hidden="true">{spectators.length}</span>
			</div>
			{spectators.length > 0 && (
				<ul className="absolute left-1/2 top-full hidden max-h-48 w-max max-w-56 -translate-x-1/2 overflow-y-auto rounded border border-line bg-paper p-2 group-hover:block group-focus-within:block">
					{spectators.map((viewer) => (
						<li
							key={viewer.userId}
							className="flex items-center gap-2 px-1 py-0.5 break-all"
						>
							{viewer.userId === myPlayerId ? (
								<>
									<MemberAvatar
										avatarId={viewer.avatarId}
										size={20}
									/>
									{viewer.displayName}
								</>
							) : (
								<button
									type="button"
									aria-haspopup="dialog"
									onClick={() => onOpenProfile(viewer.userId)}
									className="flex cursor-pointer items-center gap-2 rounded text-left hover:underline"
								>
									<MemberAvatar
										avatarId={viewer.avatarId}
										size={20}
									/>
									{viewer.displayName}
								</button>
							)}
							{viewer.isIdle && idleIndicator}
						</li>
					))}
				</ul>
			)}
		</div>
	)}
    </>
  );
}
