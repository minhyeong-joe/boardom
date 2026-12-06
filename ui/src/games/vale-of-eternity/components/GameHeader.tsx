import { ListOrdered, DoorOpen, Info, Eye, Play, CircleDot, Zap, Settings, LogOut, UserRound, Lock, LockOpen, Crosshair, Hourglass, EyeOff, X, Check, Menu } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState, useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { IdleIndicator } from "./IdleIndicator";
import type { Phase, Player, GameStatus } from "../types/game";
import { RoomSettingsModal } from "./RoomSettingsModal";
import type { RoomSettingsFormData } from "./RoomSettingsModal";
import { useI18n } from "../i18n";
import { GameReference } from "./GameReference";
import { MemberAvatar } from "../../../components/MemberAvatar";
import type { RoomDetail } from "../sockets/contract";

// ─── Phase config ──────────────────────────────────────────────────────────

const PHASE_CFG: Partial<
	Record<Phase, { colorClass: string; icon: LucideIcon }>
> = {
	hunting: {
		colorClass: "text-positive bg-positive-surface border-positive-line",
		icon: Crosshair,
	},
	action: {
		colorClass: "text-warning   bg-warning-surface   border-warning-line",
		icon: Zap,
	},
	resolution: {
		colorClass: "text-info     bg-info-surface     border-info-line",
		icon: Hourglass,
	},
};

// ─── Props ─────────────────────────────────────────────────────────────────

interface GameHeaderProps {
	status: GameStatus;
	round: number | null;
	phase: Phase | "";
	players: Player[];
	activePlayerId: string | null;
	myPlayerId: string | null;
	onLeave: () => void;
	onEndEarly?: () => void;
	onStartGame?: () => void;
	/** Room metadata for the info chip + settings */
	roomName?: string;
	roomHost?: string;
	isPrivate?: boolean;
	/** True when the current player is the host */
	isHost?: boolean;
	isSpectator?: boolean;
	spectators?: RoomDetail["spectators"];
	onOpenProfile: (userId: string) => void;
	canPlay?: boolean;
	onSwitchRole?: () => void;
	/** Current settings passed to the settings modal form */
	roomSettings?: RoomSettingsFormData;
	/** Number of players currently in the room (caps min maxPlayers in settings) */
	currentPlayerCount?: number;
	onSaveSettings?: (data: RoomSettingsFormData, confirmRemoveSpectators?: boolean) => void;
	onReady?: () => void;
	roomPlayers?: RoomDetail["players"];
}

// ─── Component ─────────────────────────────────────────────────────────────

export function GameHeader({
	status,
	round,
	phase,
	players,
	activePlayerId,
	myPlayerId,
	onLeave,
	onEndEarly,
	onStartGame,
	roomName,
	roomHost,
	isPrivate,
	isHost,
	isSpectator,
	spectators,
	onOpenProfile,
	canPlay,
	onSwitchRole,
	roomSettings,
	currentPlayerCount = 2,
	onSaveSettings,
	onReady,
	roomPlayers,
}: GameHeaderProps) {
	const { t, phaseName } = useI18n();
	const [showSettings, setShowSettings] = useState(false);
	const [tooltipPos, setTooltipPos] = useState<{
		left: number;
		top: number;
	} | null>(null);
	const [menuOpen, setMenuOpen] = useState(false);
	const [dropdownTop, setDropdownTop] = useState(0);
	const triggerRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLElement>(null);
	const dropdownRef = useRef<HTMLDivElement>(null);

	const closeMenu = useCallback(() => setMenuOpen(false), []);

	const handleMenuToggle = useCallback(() => {
		if (!menuOpen && headerRef.current) {
			setDropdownTop(headerRef.current.getBoundingClientRect().bottom);
		}
		setMenuOpen((prev) => !prev);
	}, [menuOpen]);

	useEffect(() => {
		if (!menuOpen) return;
		const handleClick = (e: MouseEvent) => {
			const target = e.target as Node;
			if (
				headerRef.current?.contains(target) ||
				dropdownRef.current?.contains(target)
			) return;
			closeMenu();
		};
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") closeMenu();
		};
		document.addEventListener("mousedown", handleClick);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("mousedown", handleClick);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [menuOpen, closeMenu]);

	const handleRoomInfoEnter = useCallback(() => {
		if (!triggerRef.current) return;
		const r = triggerRef.current.getBoundingClientRect();
		setTooltipPos({ left: r.left, top: r.bottom + 6 });
	}, []);

	const handleRoomInfoLeave = useCallback(() => setTooltipPos(null), []);

	const phaseConf = phase
		? PHASE_CFG[phase as import("../types/game").Phase]
		: null;
	const activePlayer = players.find((p) => p.id === activePlayerId);
	const isMyTurn = activePlayerId === myPlayerId;
	const spectatorStatus = roomSettings && (
		<div className="flex items-center gap-2 text-xs text-muted">
			{roomSettings.allowSpectators ? <Eye size={16} className="w-4 shrink-0 text-center text-muted" aria-hidden="true" /> : <EyeOff size={16} className="w-4 shrink-0 text-center text-muted" aria-hidden="true" />}
			<span>{t(roomSettings.allowSpectators ? "spectatorsAllowed" : "spectatorsNotAllowed")}</span>
		</div>
	);
	const startingOrder = roomSettings && (
		<div className="flex items-center gap-2 text-xs text-muted">
			<ListOrdered size={14} aria-hidden="true" className="inline-block w-4 shrink-0 text-center text-muted" />
			<span>{t("firstPlayerMode")} · {t(roomSettings.firstPlayerMode)}</span>
		</div>
	);

	const isAllReady = roomPlayers ? roomPlayers.every((p) => p.isReady && p.isConnected) : false;
	const amIReady = roomPlayers
		? roomPlayers.find((p) => p.userId === myPlayerId)?.isReady
		: false;

	const canStartGame = isHost && isAllReady && players.length > 1;

	return (
		<>
			<header ref={headerRef} className="relative z-30 bg-paper/80 backdrop-blur-sm border-b border-line/50 px-4 py-2.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
				<div className="col-span-2 col-start-1 row-start-1 flex min-w-0 items-center gap-3 xl:col-span-1">
				{/* Title */}
				<h1 className="title-glow text-base font-bold text-ink flex-shrink-0 text-center leading-tight">
				<span className="whitespace-nowrap">Vale of Eternity</span>
			</h1>

				{/* Room name + info icon */}
				{roomName && (
					<div
						ref={triggerRef}
						className="hidden sm:flex min-w-0 items-center gap-1.5 text-muted text-sm cursor-default select-none"
						onMouseEnter={handleRoomInfoEnter}
						onMouseLeave={handleRoomInfoLeave}
					>
						<DoorOpen size={14} aria-hidden="true" className="inline-block text-muted text-xs" />
						<span className="font-medium text-ink/90 max-w-32 truncate">
							{roomName}
						</span>
						<Info size={14} aria-hidden="true" className="inline-block text-muted text-xs" />
					</div>
				)}

				</div>

				{/* Game info cluster — changes based on game status */}
				<div className="col-span-3 col-start-1 row-start-2 flex min-w-0 flex-wrap items-center justify-center gap-3 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:max-w-lg">
					{spectators && (
						<div className="group relative z-50 text-sm text-muted">
							<div
								role="group"
								className="peer flex items-center gap-1.5 rounded px-2 py-1"
								aria-label={`${t("spectators")}: ${spectators.length}`}
								tabIndex={spectators.length > 0 ? 0 : undefined}
							>
								<Eye size={14} aria-hidden="true" className="inline-block" />
								<span aria-hidden="true">{spectators.length}</span>
							</div>
							{spectators.length > 0 && (
								<ul className="absolute left-1/2 top-full hidden max-h-48 w-max max-w-56 -translate-x-1/2 overflow-y-auto rounded border border-line bg-paper p-2 group-hover:block group-focus-within:block">
									{spectators.map((viewer) => (
										<li key={viewer.userId} className="flex items-center gap-2 px-1 py-0.5 break-all">
											{viewer.userId === myPlayerId ? (
												<><MemberAvatar avatarId={viewer.avatarId} size={20} />{viewer.displayName}</>
											) : (
												<button
													type="button"
													aria-haspopup="dialog"
													onClick={() => onOpenProfile(viewer.userId)}
													className="flex cursor-pointer items-center gap-2 rounded text-left hover:underline"
												>
													<MemberAvatar avatarId={viewer.avatarId} size={20} />{viewer.displayName}
												</button>
											)}
											{viewer.isIdle && <IdleIndicator />}
										</li>
									))}
								</ul>
							)}
						</div>
					)}
					{isSpectator && <span className="text-xs font-semibold text-warning">{t("spectating")}</span>}
					{status === "waiting" && onSwitchRole && (
						<button type="button" onClick={onSwitchRole} disabled={isSpectator && !canPlay}
							className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50">
							{t(isSpectator ? "play" : "spectate")}
						</button>
					)}
					{status === "waiting" || status === "finished" ? (
						/* ── Waiting / finished: start button (host) or waiting label ── */
						isHost ? (
							<button
								onClick={onStartGame}
								className={`flex items-center gap-2 px-5 py-1.5 rounded-lg bg-action-green hover:bg-action-green-hover border border-emerald-500/70 text-white font-bold text-sm transition-colors ${canStartGame ? "cursor-pointer" : "opacity-50 cursor-not-allowed"}`}
								disabled={!canStartGame}
							>
								<Play size={14} aria-hidden="true" className="inline-block text-[11px]" />
								{status === "finished" ? t("newGame") : t("startGame")}
							</button>
						) : !isSpectator ? (
							<button
								onClick={onReady}
								className={`flex items-center gap-2 px-5 py-1.5 rounded-lg border text-white font-bold text-sm transition-colors cursor-pointer ${
									amIReady
										? "bg-rose-700/80 hover:bg-rose-700 border-rose-600/70"
										: "bg-action-green hover:bg-action-green-hover border-emerald-500/70"
								}`}
							>
								{amIReady ? <X size={12} aria-hidden="true" /> : <Check size={12} aria-hidden="true" />}
								{amIReady ? t("cancelReady") : t("ready")}
							</button>
						) : null
					) : (
						/* ── In-progress: round / phase / turn / dots ── */
						<>
							{/* Round */}
							<div className="flex items-center gap-1.5 text-sm text-muted">
								<CircleDot size={14} aria-hidden="true" className="inline-block text-muted text-xs" />
								{t("round")} <strong className="text-ink">{round}</strong>/10
							</div>

							{/* Phase badge */}
							{phaseConf && (
								<span
									className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${phaseConf.colorClass}`}
								>
									<phaseConf.icon size={12} aria-hidden="true" />
									{t("phase", { phase: phaseName(phase as Phase) })}
								</span>
							)}

							{/* Turn indicator */}
							{activePlayer && (
								<div className="flex items-center gap-1.5">
									{isMyTurn ? (
										<span className="text-positive text-xs font-bold animate-pulse">
											<Zap size={14} aria-hidden="true" className="inline-block mr-1 text-[10px]" />
											{t("yourTurnBang")}
										</span>
									) : (
										<span className="text-muted text-xs">
											{t("playerTurn", { name: activePlayer.username })}
										</span>
									)}
								</div>
							)}

							{/* Turn order dots */}
							<div className="hidden sm:flex items-center gap-1">
								{players.map((p) => (
									<div
										key={p.id}
										title={p.username}
										className={`w-2 h-2 rounded-full transition-all ${
											p.id === activePlayerId
												? "scale-125 ring-1 ring-white/40"
												: "opacity-40"
										} ${
											p.color === "purple"
												? "bg-purple-500"
												: p.color === "green"
													? "bg-teal-500"
													: p.color === "black"
														? "bg-slate-500"
														: "bg-gray-300"
										}`}
									/>
								))}
							</div>
						</>
					)}
				</div>

				{/* Right side: Settings (host only, waiting only) + Leave */}
				<div className="col-start-3 row-start-1 hidden min-w-0 items-center justify-end gap-3 sm:flex">
					{isHost && status === "waiting" && roomSettings && onSaveSettings && (
						<button
							onClick={() => setShowSettings(true)}
							className="flex items-center gap-1.5 text-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
							title={t("roomSettings")}
						>
							<Settings size={14} aria-hidden="true" className="inline-block" />
							<span>{t("settings")}</span>
						</button>
					)}

					{onEndEarly && (
						<button type="button" onClick={onEndEarly} aria-haspopup="dialog"
							className="cursor-pointer whitespace-nowrap text-sm text-muted transition-colors hover:text-ink">
							{t("endEarly")}
						</button>
					)}
					<button
						onClick={onLeave}
						className="flex items-center gap-1.5 text-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
					>
						<LogOut size={14} aria-hidden="true" className="inline-block" />
						<span>{t("leave")}</span>
					</button>
				</div>

				<button
					onClick={handleMenuToggle}
					className="col-start-3 row-start-1 justify-self-end sm:hidden flex items-center justify-center w-8 h-8 text-muted hover:text-ink transition-colors duration-200 cursor-pointer flex-shrink-0"
					aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
					aria-expanded={menuOpen}
				>
					{menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
				</button>
			</header>
			<GameReference />

			{/* Room settings modal */}
			{showSettings && roomSettings && onSaveSettings && (
				<RoomSettingsModal
					currentSettings={roomSettings}
					isPrivate={isPrivate}
					minPlayers={currentPlayerCount}
					spectators={spectators}
					isSpectator={isSpectator}
					onClose={() => setShowSettings(false)}
					onSave={(data, confirmRemoveSpectators) => {
						onSaveSettings(data, confirmRemoveSpectators);
						setShowSettings(false);
					}}
				/>
			)}

			{menuOpen &&
				createPortal(
					<div
						ref={dropdownRef}
						className="vale-game-surface fixed left-0 right-0 z-[9998] bg-paper/95 backdrop-blur-sm border-b border-line/50"
						style={{ top: dropdownTop }}
					>
						<div className="flex flex-col px-4 py-3 gap-1">
							{/* Room info */}
							{roomName && (
								<>
									<div className="px-3 py-2 space-y-1.5">
										<div className="flex items-center gap-2 text-sm text-ink/90">
											<DoorOpen size={14} aria-hidden="true" className="inline-block text-muted w-4 text-center text-xs" />
											<span className="font-medium">{roomName}</span>
										</div>
										{roomHost && (
											<div className="flex items-center gap-2 text-xs text-muted">
												<UserRound size={14} aria-hidden="true" className="inline-block text-muted w-4 text-center" />
												<span>{t("host")}: <span className="text-ink font-medium">{roomHost}</span></span>
											</div>
										)}
										<div className="flex items-center gap-2 text-xs text-muted">
											{isPrivate ? (
												<>
													<Lock size={14} aria-hidden="true" className="inline-block text-warning w-4 text-center" />
													<span className="text-warning">{t("private")}</span>
												</>
											) : (
												<>
													<LockOpen size={14} aria-hidden="true" className="inline-block text-muted w-4 text-center" />
													<span>{t("public")}</span>
												</>
											)}
										</div>
										{startingOrder}
										{spectatorStatus}
									</div>
									<div className="my-1 border-t border-line/50" />
								</>
							)}


							{/* Settings (host, waiting only) */}
							{isHost && status === "waiting" && roomSettings && onSaveSettings && (
								<button
									onClick={() => { setShowSettings(true); closeMenu(); }}
									className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted hover:text-ink hover:bg-raised/30 transition-colors duration-200 cursor-pointer text-left"
								>
									<Settings size={14} aria-hidden="true" className="inline-block w-4 text-center" />
									{t("settings")}
								</button>
							)}

							{onEndEarly && (
								<button type="button" onClick={() => { onEndEarly(); closeMenu(); }} aria-haspopup="dialog"
									className="cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-raised/30 hover:text-ink">
									{t("endEarly")}
								</button>
							)}
							{/* Leave */}
							<button
								onClick={() => { onLeave(); closeMenu(); }}
								className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted hover:text-ink hover:bg-raised/30 transition-colors duration-200 cursor-pointer text-left"
							>
								<LogOut size={14} aria-hidden="true" className="inline-block w-4 text-center" />
								{t("leave")}
							</button>
						</div>
					</div>,
					document.body,
				)}

			{/* Room info tooltip — portalled to escape header stacking context */}
			{tooltipPos &&
				createPortal(
					<div
						className="vale-game-surface fixed z-[9999] pointer-events-none"
						style={{ left: tooltipPos.left, top: tooltipPos.top }}
					>
						<div className="bg-paper border border-line/70 rounded-lg shadow-xl p-3 w-52 space-y-2">
							{roomName && (
								<div className="flex items-center gap-2 text-sm text-muted">
									<DoorOpen size={14} aria-hidden="true" className="inline-block text-muted text-xs" />
									<span className="font-medium text-ink/90 truncate">
										{roomName}
									</span>
								</div>
							)}
							{roomHost && (
								<div className="flex items-center gap-2 text-xs text-muted">
									<UserRound size={14} aria-hidden="true" className="inline-block text-muted w-3 text-center" />
									<span>
										{t("host")}:{" "}
										<span className="text-ink font-medium">{roomHost}</span>
									</span>
								</div>
							)}
							<div className="flex items-center gap-2 text-xs text-muted">
								{isPrivate ? (
									<>
										<Lock size={14} aria-hidden="true" className="inline-block text-warning w-3 text-center" />
										<span className="text-warning">{t("private")}</span>
									</>
								) : (
									<>
										<LockOpen size={14} aria-hidden="true" className="inline-block text-muted w-3 text-center" />
										<span>{t("public")}</span>
									</>
								)}
							</div>
							{startingOrder}
							{spectatorStatus}
						</div>
					</div>,
					document.body,
				)}
		</>
	);
}
