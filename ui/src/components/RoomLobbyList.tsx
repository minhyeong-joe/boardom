import { ArrowDown, ArrowUp, ChevronsUpDown, Eye, Lock, LockOpen, Plus, Search, SearchX } from "lucide-react";
import { useState } from "react";
import type { Language } from "../i18n/translations";
import type { GameConnection } from "../realtime/useGameConnection";
import type { LobbyRoom } from "../realtime/useRoomLobby";

type LobbyLabel = "searchRooms" | "createRoom" | "rooms" | "roomName" | "host" | "players" | "firstPlayerMode" | "status" | "access" | "spectators" | "waiting" | "private" | "public" | "noRooms" | "join" | "joinAsSpectator" | "inProgress" | "gameOver";

export function RoomLobbyList<Room extends LobbyRoom>({
	rooms, language, connection, busy = false, className = "p-3 sm:p-6", t, roomsAvailable, firstPlayerLabel, maxScore, onCreate, onJoin,
}: {
	rooms: Room[];
	language: Language;
	connection: GameConnection;
	busy?: boolean;
	className?: string;
	t: (key: LobbyLabel) => string;
	roomsAvailable: (count: number) => string;
	firstPlayerLabel?: (mode: Room["firstPlayerMode"]) => string;
	maxScore?: { label: string; defaultValue: number };
	onCreate: () => void;
	onJoin: (room: Room) => void;
}) {
	const [searchQuery, setSearchQuery] = useState("");
	const [roomSort, setRoomSort] = useState<{
		key: "name" | "host" | "players" | "status" | "access";
		direction: "asc" | "desc";
	}>({ key: "name", direction: "asc" });
	const query = searchQuery.trim().toLowerCase();

	const filteredRooms = rooms
		.filter(
			(room) =>
				room.name.toLowerCase().includes(query) ||
				room.hostUsername.toLowerCase().includes(query),
		)
		.sort((a, b) => {
			let result = 0;
			switch (roomSort.key) {
				case "name":
					result = a.name.localeCompare(b.name, language);
					break;
				case "host":
					result = a.hostUsername.localeCompare(b.hostUsername, language);
					break;
				case "players": {
					const fillA = a.currentPlayers / a.maxPlayers;
					const fillB = b.currentPlayers / b.maxPlayers;
					result =
						fillB - fillA ||
						a.currentPlayers - b.currentPlayers ||
						a.maxPlayers - b.maxPlayers;
					break;
				}
				case "status": {
					const statusOrder = { waiting: 0, "in-progress": 1, finished: 2 };
					result = statusOrder[a.status] - statusOrder[b.status];
					break;
				}
				case "access":
					result = Number(a.isPrivate) - Number(b.isPrivate);
					break;
			}
			return (
				(roomSort.direction === "asc" ? result : -result) ||
				a.id.localeCompare(b.id)
			);
		});
	const toggleRoomSort = (key: typeof roomSort.key) =>
		setRoomSort((current) => ({
			key,
			direction:
				current.key === key
					? current.direction === "asc"
						? "desc"
						: "asc"
					: key === "players"
						? "desc"
						: "asc",
		}));
	const sortHeader = (
		label: string,
		key: typeof roomSort.key,
		align: "left" | "center" = "left",
	) => (
		<button
			type="button"
			onClick={() => toggleRoomSort(key)}
			className={`inline-flex items-center gap-1 border-0 bg-transparent p-0 text-inherit uppercase tracking-wide hover:text-ink ${align === "center" ? "justify-center" : ""}`}
		>
			{label}
			{roomSort.key !== key ? (
				<ChevronsUpDown size={12} aria-hidden="true" />
			) : roomSort.direction === "asc" ? (
				<ArrowUp size={12} aria-hidden="true" />
			) : (
				<ArrowDown size={12} aria-hidden="true" />
			)}
		</button>
	);
	const sortDirection = (key: typeof roomSort.key) =>
		roomSort.key === key ? (roomSort.direction === "asc" ? "ascending" : "descending") : "none";

	const column = "pb-3 pr-3 text-center text-xs font-semibold uppercase tracking-wide text-muted";
	const desktopColumn = "hidden sm:table-cell";

	return (
		<div className={className}>
			<div className="rounded-xl border border-line bg-paper p-3 shadow-sm sm:p-6">
				<div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
					<p className="m-0 text-sm text-muted" role="status">
						{connection === "connected" && roomsAvailable(filteredRooms.length)}
					</p>
					<div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
						<div className="relative min-w-28 flex-1 sm:flex-none">
							<Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
							<input
								type="search"
								placeholder={t("searchRooms")}
								aria-label={t("searchRooms")}
								value={searchQuery}
								onChange={(event) => setSearchQuery(event.target.value)}
								className="min-h-10 w-full rounded-lg border border-field-line bg-field py-2 pr-3 pl-9 text-sm text-ink sm:w-52"
							/>
						</div>
						<button type="button" onClick={onCreate} disabled={connection !== "connected" || busy}
							className="inline-flex min-h-10 items-center gap-2 rounded-lg border-0 bg-action-blue px-3 py-2 text-sm font-semibold whitespace-nowrap text-white hover:enabled:bg-action-blue-hover">
							<Plus size={16} aria-hidden="true" />{t("createRoom")}
						</button>
					</div>
				</div>

				<div className="overflow-x-auto" role="region" tabIndex={0} aria-label={t("rooms")}>
					<table className="w-full border-collapse">
						<thead>
							<tr className="border-b border-line">
								<th scope="col" aria-sort={sortDirection("name")} className={`${column} text-left!`}>{sortHeader(t("roomName"), "name")}</th>
								<th scope="col" aria-sort={sortDirection("host")} className={`${column} ${desktopColumn} text-left!`}>{sortHeader(t("host"), "host")}</th>
								<th scope="col" aria-sort={sortDirection("players")} className={column}>{sortHeader(t("players"), "players", "center")}</th>
								{firstPlayerLabel && <th scope="col" className={`${column} ${desktopColumn}`}>{t("firstPlayerMode")}</th>}
								{maxScore && <th scope="col" className={`${column} ${desktopColumn}`}>{maxScore.label}</th>}
								<th scope="col" aria-sort={sortDirection("status")} className={`${column} ${desktopColumn}`}>{sortHeader(t("status"), "status", "center")}</th>
								<th scope="col" aria-sort={sortDirection("access")} className={`${column} ${desktopColumn}`}>{sortHeader(t("access"), "access", "center")}</th>
								<th scope="col"><span className="sr-only">{t("join")}</span></th>
							</tr>
						</thead>
						<tbody className="divide-y divide-line">
							{connection === "connected" && filteredRooms.length === 0 && (
								<tr>
									<td colSpan={6 + Number(Boolean(firstPlayerLabel)) + Number(Boolean(maxScore))} className="py-9 text-center text-sm text-muted">
										<div className="flex flex-col items-center gap-2">
											<SearchX size={26} aria-hidden="true" />
											<span>{t("noRooms")}</span>
										</div>
									</td>
								</tr>
							)}
							{filteredRooms.map((room) => {
								const isFull = room.currentPlayers >= room.maxPlayers;
								const waiting = room.status === "waiting";
								const canJoin = room.status !== "finished" && ((waiting && !isFull) || room.allowSpectators);
								const joinLabel = t(canJoin && (!waiting || isFull) ? "joinAsSpectator" : "join");
								const status = t(waiting ? "waiting" : room.status === "finished" ? "gameOver" : "inProgress");
								const access = t(room.isPrivate ? "private" : "public");
								const AccessIcon = room.isPrivate ? Lock : LockOpen;
								const mode = firstPlayerLabel?.(room.firstPlayerMode);
								const score = room.maxScore ?? maxScore?.defaultValue;

								return (
									<tr key={room.id} className="hover:bg-surface">
										<td className="py-3 pr-2 wrap-anywhere sm:pr-3">
											<span className="font-semibold text-ink">{room.name}</span>
											<div className="mt-1 grid gap-1 text-xs text-muted sm:hidden">
												<span>{room.hostUsername}</span>
												<span className="flex flex-wrap items-center gap-x-1.5">
													<AccessIcon size={12} aria-label={access} role="img" />
												{status}{mode && ` · ${mode}`}
												</span>
												{maxScore && <span>{maxScore.label} · {score}</span>}
											</div>
										</td>
										<td className={`${desktopColumn} py-3 pr-3 text-sm wrap-anywhere text-muted`}>{room.hostUsername}</td>
										<td className="py-3 pr-2 text-center text-sm sm:pr-3">
											<span className={isFull ? "text-danger-red" : "text-muted"}>{room.currentPlayers}/{room.maxPlayers}</span>
											{(room.allowSpectators || !!room.currentSpectators) && (
												<span className="flex items-center justify-center gap-1 whitespace-nowrap text-muted sm:ml-2 sm:inline-flex">
													<Eye size={14} aria-label={t("spectators")} role="img" />{room.currentSpectators ?? 0}
												</span>
											)}
										</td>
										{firstPlayerLabel && <td className={`${desktopColumn} py-3 pr-3 text-center text-sm text-muted`}>{mode}</td>}
										{maxScore && <td className={`${desktopColumn} py-3 pr-3 text-center text-sm tabular-nums text-muted`}>{score}</td>}
										<td className={`${desktopColumn} py-3 pr-3 text-center`}>
											<span className={`inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${waiting
												? "border-positive-line bg-positive-surface text-positive"
												: "border-warning-line bg-warning-surface text-warning"}`}>{status}</span>
										</td>
										<td className={`${desktopColumn} py-3 pr-3 text-center`}>
											<AccessIcon size={16} className={room.isPrivate ? "text-warning" : "text-muted"} aria-label={access} role="img" />
										</td>
										<td className="py-3 text-center">
											<button type="button" onClick={() => onJoin(room)} disabled={!canJoin || connection !== "connected" || busy}
												className="min-h-9 rounded-lg border-0 bg-action-blue px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-white hover:enabled:bg-action-blue-hover">
												{joinLabel}
											</button>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
				<div className="mt-3 flex flex-wrap gap-4 border-t border-line pt-3 text-xs text-muted">
					<span className="inline-flex items-center gap-1.5"><Lock size={14} aria-hidden="true" className="text-warning" />{t("private")}</span>
					<span className="inline-flex items-center gap-1.5"><LockOpen size={14} aria-hidden="true" />{t("public")}</span>
				</div>
			</div>
		</div>
	);
}
