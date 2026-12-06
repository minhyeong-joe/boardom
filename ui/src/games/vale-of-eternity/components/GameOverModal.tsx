import { X } from "lucide-react";
import { createPortal } from "react-dom";
import type { Player } from "../types/game";
import { CardImage } from "./CardStack";
import { ValePlayerAvatar } from "./PlayerArea";
import { useI18n } from "../i18n";

const RANK_MEDAL = ["", "🥇", "🥈", "🥉"];

function rankPlayers(players: Player[]): Array<Player & { rank: number }> {
	const sorted = [...players].sort((a, b) => {
		if (b.score !== a.score) return b.score - a.score;
		return b.summonedCards.length - a.summonedCards.length;
	});

	const ranked: Array<Player & { rank: number }> = [];
	for (let i = 0; i < sorted.length; i++) {
		const p = sorted[i];
		let rank: number;
		if (i === 0) {
			rank = 1;
		} else {
			const prev = ranked[i - 1];
			const sameAsPrev =
				prev.score === p.score &&
				prev.summonedCards.length === p.summonedCards.length;
			rank = sameAsPrev ? prev.rank : i + 1;
		}
		ranked.push({ ...p, rank });
	}
	return ranked;
}

interface GameOverModalProps {
	players: Player[];
	onClose: () => void;
}

export function GameOverModal({ players, onClose }: GameOverModalProps) {
	const { t } = useI18n();
	const ranked = rankPlayers(players);

	return createPortal(
		<div
			className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4"
			onClick={onClose}
		>
			<div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
			<div
				className="relative bg-paper border border-line/80 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
				onClick={(e) => e.stopPropagation()}
			>
				{/* Header */}
				<div className="px-6 py-4 border-b border-line/60 flex items-center justify-between">
					<h2 className="text-ink font-bold text-lg">{t("gameOver")}</h2>
					<button
						onClick={onClose}
						className="text-muted hover:text-ink transition-colors cursor-pointer"
					>
						<X size={14} aria-hidden="true" className="inline-block" />
					</button>
				</div>

				{/* Rankings */}
				<div className="px-6 py-4 flex flex-col gap-3">
					{ranked.map((p) => {
						const medal = RANK_MEDAL[p.rank] ?? `#${p.rank}`;
						const rankLabel =
							p.rank === 1
								? "1st"
								: p.rank === 2
									? "2nd"
									: p.rank === 3
										? "3rd"
										: `${p.rank}th`;

						return (
							<div
								key={p.id}
								className="bg-surface/60 border border-line/50 rounded-lg p-4"
							>
								{/* Top row: rank + avatar + name + score */}
								<div className="flex items-center gap-3 mb-3">
									<span className="text-xl w-5 text-center flex-shrink-0">
										{medal}
									</span>
									<span className="text-muted text-xs uppercase tracking-wider flex-shrink-0">
										{rankLabel}
									</span>
									<ValePlayerAvatar player={p} size={28} />
									<span className="text-ink font-semibold text-sm flex-1 truncate">
										{p.username}
									</span>
									<div className="text-right flex-shrink-0">
										<span className="text-warning font-bold text-lg">
											{p.score}
										</span>
										<span className="text-muted text-xs ml-1">{t("pts")}</span>
									</div>
								</div>

								{/* Summoned cards */}
								<div>
									<span className="text-muted text-[10px] uppercase tracking-wider block mb-2">
										{t("summoned")} ({p.summonedCards.length})
									</span>
									{p.summonedCards.length === 0 ? (
										<span className="text-muted text-xs">{t("none")}</span>
									) : (
										<div className="flex flex-wrap gap-1.5">
											{p.summonedCards.map((card) => (
												<CardImage
													key={card.id}
													card={card}
													width={56}
													height={82}
												/>
											))}
										</div>
									)}
								</div>
							</div>
						);
					})}
				</div>

				{/* Footer */}
				<div className="px-6 py-4 border-t border-line/60 flex justify-end">
					<button
						onClick={onClose}
						className="px-5 py-2 bg-raised hover:bg-interactive border border-line/70 text-ink text-sm font-medium rounded-lg transition-colors cursor-pointer"
					>
						{t("close")}
					</button>
				</div>
			</div>
		</div>,
		document.body,
	);
}
