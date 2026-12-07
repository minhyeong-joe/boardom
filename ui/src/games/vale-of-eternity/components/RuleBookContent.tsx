import { ArrowRight } from "lucide-react";
import salamander from "../../../assets/vale-of-eternity/cards/fire/Salamander.webp";
import hestia from "../../../assets/vale-of-eternity/cards/fire/Hestia.webp";
import {
	player,
	player2,
	mockGameState,
	mockActionGameState,
	ranked,
	RANK_MEDAL,
} from "../data/mockUpGame";
import { PlayerArea, PlayerAvatar } from "./PlayerArea";
import { FamilyZoneHeader, GameBoard } from "./GameBoard";
import { CardImage } from "./CardStack";
import { useI18n } from "../i18n";
import { ruleNoteLabels, ruleNotes } from "../data/ruleNotes";
import { translations } from "../../../i18n/translations";

export function RuleBookResource({ rulebookUrl }: { rulebookUrl: string }) {
	const { lang } = useI18n();
	return <>
		<a href={rulebookUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-positive">
			{translations[lang].officialRulebook}
		</a>
		<RuleBookContent />
	</>;
}

export function RuleBookContent() {
	const { lang } = useI18n();
	const ko = lang === "ko";
	const text = (en: string, ko: string) => lang === "ko" ? ko : en;
	const important = ruleNoteLabels.important[lang];
	const reminder = ruleNoteLabels.reminder[lang];
	const saleRewards = [
		["fire", text("Fire cards -> 3 red stones", "불 카드 -> 빨간 마법석 3개")],
		["water", text("Water cards -> 1 blue stone", "물 카드 -> 파란 마법석 1개")],
		["earth", text("Earth cards -> 4 red stones", "대지 카드 -> 빨간 마법석 4개")],
		["wind", text("Wind cards -> 1 red, 1 blue stones", "바람 카드 -> 빨간 마법석 1개, 파란 마법석 1개")],
		["dragon", text("Dragon cards -> 1 purple stone", "용 카드 -> 보라 마법석 1개")],
	] as const;
	return (
		<article className="vale-rulebook">
			{/* Card Section */}
			<h2 className="text-xl font-semibold text-ink my-8">
				{text("The Cards", "카드")}
			</h2>

			<div className="flex flex-col sm:flex-row gap-4 mb-6">
				{/* card image */}
				<div className="flex-shrink-0 sm:text-center">
					<div className="relative inline-block">
						<img
							src={salamander}
							alt={text("cards", "카드")}
							className="rounded-lg border border-field-line shadow-xl w-[320px] max-w-full"
						/>
						<a
							className="vale-card-callout absolute left-[10%] top-[57%] flex items-center justify-center w-10 h-10 bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl cursor-pointer"
							href="#card-name" aria-label={text("Name of the card", "카드 이름")}
						>
							1
						</a>
						<a
							className="vale-card-callout absolute left-[-6%] top-[15%] flex items-center justify-center w-10 h-10 bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl cursor-pointer"
							href="#card-summon-cost" aria-label={text("Summoning cost", "소환 비용")}
						>
							2
						</a>
						<a
							className="vale-card-callout absolute left-[-6%] top-[3%] flex items-center justify-center w-10 h-10 bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl cursor-pointer"
							href="#card-family" aria-label={text("Card family", "카드 속성")}
						>
							3
						</a>
						<a
							className="vale-card-callout absolute left-[60%] top-[73%] flex items-center justify-center w-10 h-10 bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl cursor-pointer"
							href="#card-effect" aria-label={text("Card effect", "카드 효과")}
						>
							4
						</a>

						<a
							className="vale-card-callout absolute left-[-6%] top-[73%] flex items-center justify-center w-10 h-10 bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl cursor-pointer"
							href="#card-effect-type" aria-label={text("Effect type", "효과 유형")}
						>
							5
						</a>
					</div>
				</div>
				{/* card description */}
				<div className="flex-shrink-5">
					<p className="text-ink mb-4">
						{text(
							"Each card represents a creature",
							"각 카드는 하나의 생물을 나타냅니다",
						)}
					</p>
					<div className="flex items-center gap-1 mb-2">
						<span className="flex items-center justify-center w-10 h-10 aspect-square bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl mr-2">
							1
						</span>
						<p className="text-ink" id="card-name">
							{text("Name of the card", "카드 이름")}
						</p>
					</div>
					<div className="flex items-center gap-1 mb-2">
						<span className="flex items-center justify-center w-10 h-10 aspect-square bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl mr-2">
							2
						</span>
						<a
							className="text-ink underline cursor-pointer"
							href="#summon-cost"
							id="card-summon-cost"
						>
							{text("Summoning cost", "소환 비용")}
						</a>
					</div>
					<div className="flex items-center gap-1 mb-2">
						<span className="flex items-center justify-center w-10 h-10 aspect-square bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl mr-2">
							3
						</span>
						<p className="text-ink" id="card-family">
							{text("Family of the card", "카드 속성")}
						</p>
					</div>
					<p className="text-muted mb-4 mt-2 ml-12">
						{text(
							"There are 5 families in the game:",
							"게임에는 5가지 속성이 있습니다:",
						)}{" "}
						<span className="text-info font-bold">
							<span className="vale-sprite description-water inline-block align-middle" />
							{text("Water", "물")}
						</span>
						,{" "}
						<span className="text-danger-red font-bold">
							<span className="vale-sprite description-fire inline-block align-middle" />
							{text("Fire", "불")}
						</span>
						,{" "}
						<span className="text-positive font-bold">
							<span className="vale-sprite description-earth inline-block align-middle" />
							{text("Earth", "대지")}
						</span>
						,{" "}
						<span className="text-pink-400 font-bold">
							<span className="vale-sprite description-wind inline-block align-middle" />
							{text("Wind", "바람")}
						</span>
						, {text("and", "그리고")}{" "}
						<span className="text-[color:var(--vale-family-wind)] font-bold">
							<span className="vale-sprite description-dragon inline-block align-middle" />
							{text("Dragon", "용")}
						</span>
						.{" "}
						{text(
							"Each family has its own unique play-style and mechanics.",
							"각 속성은 고유한 플레이 방식과 메커니즘을 가집니다.",
						)}
					</p>
					<div className="flex items-center gap-1 mb-2">
						<span className="flex items-center justify-center w-10 h-10 aspect-square bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl mr-2">
							4
						</span>
						<p className="text-ink" id="card-effect">
							{text("Effect of the card", "카드 효과")}
						</p>
					</div>
					<p className="text-muted mb-4 mt-2 ml-12">
						{text(
							"There are various effect that give players benefits.",
							"플레이어에게 이득을 주는 다양한 효과가 있습니다.",
						)}
					</p>
					<p className="vale-rulebook-note vale-rulebook-note-reminder mb-4">
						<strong>{reminder}</strong>{" "}{ruleNotes.choosePlayer.text[lang]}{" "}
						{text(
							"Effects that specify an opponent must target another player.",
							"상대방을 지정하는 효과는 다른 플레이어를 대상으로 해야 합니다.",
						)}
					</p>
					<div className="flex items-center gap-1 mb-2">
						<span className="flex items-center justify-center w-10 h-10 aspect-square bg-paper font-bold text-lg rounded-full border border-field-line text-ink shadow-xl mr-2">
							5
						</span>
						<p className="text-ink" id="card-effect-type">
							{text("Type of the effect", "효과 종류")}
						</p>
					</div>
					<p className="text-muted mb-4 mt-2 ml-12">
						{text(
							"There are 4 types of effects:",
							"효과 종류는 다음과 같습니다:",
						)}{" "}
					</p>
					<div className="flex items-center gap-1">
						<div className="vale-sprite description-instant x150 shadow-xl mr-2 ml-12" />
						<p className="text-ink">
							{text("Instant:", "즉발:")}
						</p>
					</div>
					<p className="text-muted mb-4 ml-20">
						{text(
							"Triggers only when the card is being summoned.",
							"카드를 소환할 때에만 발동합니다.",
						)}
					</p>
					<div className="flex items-center gap-1">
						<div className="vale-sprite description-permanent x150 shadow-xl mr-2 ml-12" />
						<p className="text-ink">
							{text("Permanent:", "지속:")}
						</p>
					</div>
					<p className="text-muted mb-4 ml-20">
						{text(
							"Always active after the card has been summoned.",
							"카드가 소환된 뒤 항상 적용됩니다.",
						)}
					</p>
					<div className="flex items-center gap-1">
						<div className="vale-sprite description-active x150 shadow-xl mr-2 ml-12" />
						<p className="text-ink">
							{text("Active:", "환기:")}
						</p>
					</div>
					<p className="text-muted mb-4 ml-20">
						{text(
							"Activates once per round during the",
							"환기 단계 동안 라운드마다 한 번 발동할 수 있습니다:",
						)}{" "}
						<a
							className="font-bold cursor-pointer underline"
							href="#resolution-phase"
						>
							{text("Resolution Phase", "환기 단계")}
						</a>
					</p>
				</div>
			</div>
			{/* End of Card Section */}

			<hr className="border-field-line/80 my-6" />

			{/* Magic Stone Section */}
			<h2
				className="text-xl font-semibold text-ink my-8"
				id="magic-stones"
			>
				{text("Magic Stones", "마법석")}
			</h2>
			<p className="text-ink mb-4">
				{text(
					"Players usually earn magic stones by",
					"플레이어는 보통 사냥한 카드를",
				)}{" "}
				<a
					className="cursor-pointer underline"
					href="#sell-card"
				>
					{text("selling cards", "판매하여")}
				</a>{" "}
				{text("that they hunted.", "마법석을 얻습니다.")}{" "}
				<span id="summon-cost">
					{text(
						"They can then use these magic stones to",
						"이 마법석을 사용해 손패의 카드를",
					)}{" "}
					<a
						className="cursor-pointer underline"
						href="#summon-card"
					>
						{text("summon a card", "소환")}
					</a>{" "}
					{text("from their hand or", "하거나 자신의")}{" "}
					<a
						className="cursor-pointer underline"
						href="#remove-card"
					>
						{text("remove a card", "카드를 제거")}
					</a>{" "}
					{text("from their", "할 수 있습니다:")}{" "}
					<a
						className="cursor-pointer underline"
						href="#player-area"
					>
						{text("area", "구역")}
					</a>
					.
				</span>{" "}
				{text(
					"There are 3 types of magic stones.",
					"마법석은 3종류입니다.",
				)}
			</p>
			<div className="flex sm:flex-row flex-col justify-start gap-8 mb-2">
				<div className="flex-col items-center justify-center gap-1 mb-2">
					<div className="vale-sprite stone-1 mx-auto" />
					<p className="text-muted text-center">
						{text(
							"Red stone is worth 1.",
							"빨간 마법석의 값은 1입니다.",
						)}
					</p>
				</div>
				<div className="flex-col items-center justify-center gap-1 mb-2">
					<div className="vale-sprite stone-3 mx-auto" />
					<p className="text-muted text-center">
						{text(
							"Blue stone is worth 3.",
							"파란 마법석의 값은 3입니다.",
						)}
					</p>
				</div>
				<div className="flex-col items-center justify-center gap-1 mb-2">
					<div className="vale-sprite stone-6 mx-auto" />
					<p className="text-muted text-center">
						{text(
							"Purple stone is worth 6.",
							"보라 마법석의 값은 6입니다.",
						)}
					</p>
				</div>
			</div>
			<p className="text-muted mb-4 mt-2">
				{text(
					"*The value of magic stones can be adjusted by card effects, and these effects can stack.",
					"*마법석의 값은 카드 효과로 조정될 수 있으며, 이러한 효과는 중첩될 수 있습니다.",
				)}
			</p>
			<ul className="list-disc list-inside text-muted mb-8 ml-6">
				<li className="vale-rulebook-note vale-rulebook-note-important mb-2">
					<strong>{important}</strong>{" "}
					{text(
						"A player cannot have more than 4 magic stones, regardless of their type(s)",
						"플레이어는 종류와 관계없이 마법석을 4개보다 많이 보유할 수 없습니다.",
					)}
					<p className="text-muted italic ml-6 mt-1">
						{text(
							"Hestia card's effect allows player to keep up to 6 magic stones.",
							"헤스티아의 효과는 플레이어가 마법석을 최대 6개까지 보유할 수 있게 합니다.",
						)}
					</p>
					<img
						src={hestia}
						alt={text("cards", "카드")}
						className="rounded-lg border border-field-line shadow-xl max-w-full ml-3 my-3"
					/>
				</li>
				<li className="mb-2">
					{text(
						"If a player exceeds this limit, they must keep 4 magic stones and discard the rest.",
						"플레이어가 이 한도를 넘으면 마법석 4개만 남기고 나머지는 버려야 합니다.",
					)}
				</li>
				<li>
					{text(
						"Players do not receive change when they pay more than the required cost.",
						"필요 비용보다 많이 지불해도 거스름은 받지 않습니다.",
					)}
				</li>
				{/* End of Magic Stone Section */}

				<li className="list-none">
					<hr className="border-field-line/80 my-6" />
				</li>

				{/* Area Section */}
			</ul>
			<h2
				className="text-xl font-semibold text-ink my-8"
				id="player-area"
			>
				{text("The Area", "구역")}
			</h2>
			<p className="text-ink mb-4">
				{text(
					"An area is a zone that a player uses to display the card that they have summoned.",
					"구역은 플레이어가 소환한 카드를 놓아 두는 공간입니다.",
				)}
				</p>
			<ul className="list-disc list-inside text-ink mb-4 ml-6">
				<li className="my-2">
					{text(
						"The max number of summoned cards that each player may have in their area is equal to the number of the current round.",
						"각 플레이어가 자신의 구역에 둘 수 있는 소환 카드의 최대 수는 현재 라운드 수와 같습니다.",
					)}{" "}
					<br />
					<span className="text-muted italic ml-6">
						{text(
							"E.g) In 5th round, the max number of cards you can summon is equal to 5.",
							"예) 5라운드에는 최대 5장의 카드를 소환해 둘 수 있습니다.",
						)}
					</span>
				</li>
				<li className="vale-rulebook-note vale-rulebook-note-important my-2">
					<strong>{important}</strong>{" "}
					{text(
						"You cannot have more summoned cards that the current round number. You may",
						"현재 라운드 수보다 많은 소환 카드를 보유할 수 없습니다. 새 카드를 위한 공간을 만들려면",
					)}{" "}
					<a
						className="underline cursor-pointer"
						href="#remove-card"
					>
						{text("remove a card", "카드를 제거")}
					</a>{" "}
					{text(
						"from your area to make space for a new card.",
						"할 수 있습니다.",
					)}
				</li>
			</ul>

			<div className="min-w-0 overflow-x-auto rounded-lg bg-paper">
				<PlayerArea
					player={player}
					isSelf={true}
					isMyTurn={true}
					phase={"hunting"}
					round={mockGameState.round}
					gameStatus={"in-progress"}
					isHost={true}
					isReady={true}
				/>
			</div>
			<p className="text-ink mb-4 mt-2">
				{text(
					"This is how your area looks like in game (",
					"게임에서 내 구역은 다음처럼 보입니다 (",
				)}
				<span className="italic">
					{text(
						"hover over cards to see their information",
						"카드에 마우스를 올리면 정보를 볼 수 있습니다",
					)}
				</span>
				)
			</p>
			<ul className="list-disc list-inside text-muted mb-8 ml-6">
				<li className="my-2">
					{text("Your", "내")}{" "}
					<b className="text-ink">
						{text("current score", "현재 점수")}
					</b>
					{text(" and", "와")}{" "}
					<b className="text-ink">
						{text("number of", "보유한")}{" "}
						<a
							className="underline cursor-pointer"
							href="#magic-stones"
						>
							{text("magic stones", "마법석")}
						</a>
					</b>{" "}
					{text(
						"are displayed on top left below your username.",
						"수는 사용자 이름 아래 왼쪽 위에 표시됩니다.",
					)}
					<p className="text-muted italic ml-8 mt-1">
						{text(
							"You can also see current values of your magic stones and total value of your magic stones. (This includes bonus from card effects)",
							"마법석의 현재 값과 총값도 볼 수 있습니다. 카드 효과 보너스가 포함됩니다.",
						)}
					</p>
				</li>
				<li className="my-2">
					{text("Your", "내")}{" "}
					<b className="text-ink">
						{text("summoned cards", "소환 카드")}
					</b>
					{text(
						" are displayed on the left indicated with current number of summoned cards and max number of summoned cards for current round.",
						"는 왼쪽에 표시되며, 현재 소환 카드 수와 이번 라운드의 최대 소환 카드 수가 함께 표시됩니다.",
					)}
				</li>
				<li className="my-2">
					{text("Your", "내")}{" "}
					<b className="text-ink">
						{text("hand cards", "손패")}
					</b>
					{text(
						" are displayed on the right. These cards are",
						"는 오른쪽에 표시됩니다. 이 카드는 상대에게",
					)}{" "}
					<b className="text-ink">{text("HIDDEN", "비공개")}</b>
					{text(" from your opponent.", "입니다.")}
				</li>
			</ul>
			{/* End of Area Section */}

			<hr className="border-field-line/80 my-6" />

			{/* How to Play Section */}
			<h2 className="text-xl font-semibold text-ink my-8">
				{text("How to Play", "게임 방법")}
			</h2>
			<p className="text-muted mb-4">
				{text(
					"The game is played over several rounds (max 10 rounds). Each round is divided into 3 phases.",
					"게임은 여러 라운드에 걸쳐 진행되며 최대 10라운드까지 진행됩니다. 각 라운드는 3단계로 나뉩니다.",
				)}
			</p>
			<p className="text-ink text-[30px] mb-4">
				<a
					className="cursor-pointer"
					href="#hunting-phase"
				>
					{text("Hunting", "사냥")}
				</a>{" "}
				<ArrowRight aria-hidden="true" size={18} className="inline-block text-lg mx-1 align-middle" />{" "}
				<a
					className="cursor-pointer"
					href="#action-phase"
				>
					{text("Action", "행동")}
				</a>{" "}
				<ArrowRight aria-hidden="true" size={18} className="inline-block text-lg mx-1 align-middle" />{" "}
				<a
					className="cursor-pointer"
					href="#resolution-phase"
				>
					{text("Resolution", "환기")}
				</a>
			</p>

			<ol className="list-decimal list-inside text-muted mb-4 ml-6">
				{/* Hunting Phase */}
				<li id="hunting-phase">
					<h3 className="inline text-xl font-semibold text-ink">{text("Hunting Phase", "사냥 단계")}</h3>

				<p className="text-muted mb-2 mt-2">
					{text(
						"At the beginning of each round, as many cards as twice the number of players are drawn from the draw pile.",
						"각 라운드가 시작될 때 플레이어 수의 2배만큼 카드를 덱에서 공개합니다.",
					)}
				</p>
				<p className="text-muted mb-4 ml-4">
					{text(
						"If the draw pile runs out, the discarded pile will be shuffled and reused.",
						"덱이 떨어지면 버린 카드 더미를 섞어 다시 사용합니다.",
					)}
				</p>
				</li>
			</ol>

			<div className="vale-board-example min-w-0">
				<GameBoard
					zones={mockGameState.boardZones}
					drawPileCount={mockGameState.drawPileCount}
					discardPileCount={mockGameState.discardPileCount}
					myPlayerColor={player.color}
					myUserId={player.id}
					players={mockGameState.players}
					boardMarkers={mockGameState.boardMarkers}
					phase={mockGameState.phase}
					activeHunterUserId={player2.id}
					isMyTurn={false}
				/>
			</div>

			<p className="text-muted text-sm mb-4 ml-6">
				{text(
					"*Example - 8 cards revealed in a 4-player game. Purple player has hunted",
					"*예시 - 4인 게임에서는 카드 8장이 공개됩니다. 보라 플레이어는 불 속성의",
				)}{" "}
				<b className="text-ink">{text("Agni", "아그니")}</b>
				{text(
					" from fire family and placed a marker on it.",
					"를 사냥해 그 위에 마커를 놓았습니다.",
				)}
			</p>

			<div className="list-decimal list-inside text-muted mb-4 ml-6">
				<ul className="list-disc list-inside text-muted mb-4 ml-6">
					<li className="text-muted mb-4 mt-2">
						{text(
							"Starting from the first player, each player chooses a card and places their player marker on it to",
							"선 플레이어부터 각 플레이어는 카드를 하나 선택하고 자신의 마커를 놓아",
						)}{" "}
						<b className="text-ink">
							{text('"hunt"', '"사냥"')}
						</b>
						{text(
							" it. Players may not choose a card if there is already a player marker on it.",
							"합니다. 이미 플레이어 마커가 놓인 카드는 선택할 수 없습니다.",
						)}
					</li>
					<li className="text-muted mb-4 mt-2">
						{text(
							"Then, from the last player, each player chooses a second card and places their player marker on it.",
							"그다음 마지막 플레이어부터 각 플레이어가 두 번째 카드를 선택해 마커를 놓습니다.",
						)}{" "}
						<span className="text-positive">
							{text("The order is", "순서는")}{" "}
							<b>{text("snake-draft", "스네이크 드래프트")}</b>
							{text(
								" style such that last player chooses two cards consecutively and the first player chooses their second card at the end.",
								" 방식입니다. 마지막 플레이어가 두 장을 연속으로 고르고, 선 플레이어는 마지막에 두 번째 카드를 고릅니다.",
							)}
						</span>
					</li>
				</ul>
				{/* End of Hunting Phase */}

				{/* Action Phase */}
				<li id="action-phase" value={2}>
					<h3 className="inline text-xl font-semibold text-ink">{text("Action Phase", "행동 단계")}</h3>
				</li>

				<ul className="list-disc list-inside text-muted mb-4 ml-6">
					<li className="list-none">
						<p className="text-muted mb-4 mt-2">
						{text(
							"After all players have placed their markers, the hunting phase ends and the action phase begins. Starting from the first player, each player can take as many actions as desired during their turn.",
							"모든 플레이어가 마커를 놓으면 사냥 단계가 끝나고 행동 단계가 시작됩니다. 선 플레이어부터 각 플레이어는 자신의 턴에 원하는 만큼 행동할 수 있습니다.",
						)}
					</p>
					</li>
					<li className="text-muted mb-4 mt-2">
						{text(
							"Players can take the following actions in any order:",
							"플레이어는 다음 행동을 원하는 순서로 할 수 있습니다:",
						)}
						<ul className="list-disc list-inside text-muted mb-4 ml-6">
							<li className="text-muted mb-4 mt-2">
								<a
									className="font-bold text-ink cursor-pointer underline"
									href="#sell-card"
								>
									{text("Sell:", "판매:")}
								</a>{" "}
								{text(
									"Sell a card from your hunted cards for its stone value.",
									"사냥한 카드 중 하나를 판매해 해당 마법석을 얻습니다.",
								)}
							</li>
							<li className="text-muted mb-4 mt-2">
								<a
									className="font-bold text-ink cursor-pointer underline"
									href="#tame-card"
								>
									{text("Tame:", "길들이기:")}
								</a>{" "}
								{text(
									"Tame a card on the board that you have hunted and retrieve it to your hand.",
									"보드에서 사냥한 카드를 길들여서 손패로 가져옵니다.",
								)}
							</li>
							<li className="text-muted mb-4 mt-2">
								<a
									className="font-bold text-ink cursor-pointer underline"
									href="#summon-card"
								>
									{text("Summon:", "소환:")}
								</a>{" "}
								{text(
									"Summon a card from your hand to your area by paying its summoning cost.",
									"소환 비용을 지불하고 손패의 카드를 자신의 구역에 소환합니다.",
								)}
							</li>
							<li className="text-muted mb-4 mt-2">
								<a
									className="font-bold text-ink cursor-pointer underline"
									href="#remove-card"
								>
									{text("Remove:", "제거:")}
								</a>{" "}
								{text(
									"Remove a card from your area to free up space for summoning.",
									"소환 공간을 만들기 위해 자신의 구역에서 카드를 제거합니다.",
								)}
							</li>
						</ul>
					</li>
					<li className="text-muted mb-2 mt-2">
						{text(
							"Once player is done with their actions, the player must click",
							"행동을 마친 플레이어는 플레이어 구역 아래쪽의",
						)}{" "}
						<span className="vale-game-surface">
							<button type="button" className="text-xs py-1.5 px-4 rounded-lg bg-action-gold hover:bg-action-gold-hover border border-amber-500/70 text-white font-semibold transition-colors cursor-pointer mx-1">
								{text("End Turn", "턴 종료")}
							</button>
						</span>
						{""}
						{text(
							"at the bottom of their player area.",
							"버튼을 눌러야 합니다.",
						)}
					</li>
					<li className="list-none">
						<b className="text-ink ml-4">
						{text(
							"NOTE: Players can't end a turn while player marker is on a card; it MUST be retrieved by selling or taming that card.",
							"참고: 플레이어 마커가 카드 위에 남아 있으면 턴을 종료할 수 없습니다. 해당 카드를 판매하거나 길들여서 반드시 회수해야 합니다.",
						)}
					</b>
					</li>
				</ul>
			</div>

			<p className="text-muted text-xl font-bold mb-4 mt-8">
				{text(
					"Game Board example during action phase",
					"행동 단계의 게임 보드 예시",
				)}
			</p>
			<div className="vale-board-example min-w-0">
				<GameBoard
					zones={mockActionGameState.boardZones}
					drawPileCount={mockActionGameState.drawPileCount}
					discardPileCount={mockActionGameState.discardPileCount}
					myPlayerColor={player.color}
					myUserId={player.id}
					players={mockActionGameState.players}
					boardMarkers={mockActionGameState.boardMarkers}
					phase={mockActionGameState.phase}
					activeHunterUserId={player2.id}
					isMyTurn={true}
				/>
			</div>
			<div className="list-decimal list-inside text-muted mb-4 ml-6">
				<ul className="list-disc list-inside text-muted mb-4 ml-6">
					{/* Action Phase - sell a card */}
					<li className="list-none">
						<p
						className="text-muted text-xl font-bold my-4"
						id="sell-card"
					>
						{text("Sell a card", "카드 판매")}
					</p>
					</li>
					<li className="list-none">
						<ul className="list-disc list-inside text-muted mb-4 ml-6">
						<li className="text-muted mb-4 mt-2">
							{text(
								"When player chooses to sell a card, the card is discarded and the player immediately receives",
								"플레이어가 카드를 판매하면 그 카드는 버려지고 즉시",
							)}{" "}
							<a
								className="cursor-pointer underline"
								href="#magic-stones"
							>
								{text("magic stones", "마법석")}
							</a>{" "}
							{text(
								"by the card's family.",
								"을 카드 속성에 따라 얻습니다.",
							)}
						</li>
						<li className="list-none">
							<ul className="m-0 flex list-none flex-wrap gap-3 p-0">
								{saleRewards.map(([family, label]) => (
										<li key={family} className="flex min-w-0 max-w-full basis-36 flex-col items-center text-center text-muted">
											<FamilyZoneHeader family={family} />
											<span>{label}</span>
										</li>
								))}
							</ul>
						</li>
						<li className="vale-rulebook-note vale-rulebook-note-reminder mb-4 mt-2">
							<strong>{reminder}</strong>{" "}
							{text(
								"You cannot have more than 4 magic stones, regardless of their type(s).",
								"종류와 관계없이 마법석은 4개보다 많이 보유할 수 없습니다.",
							)}
						</li>
					</ul>
					</li>
					{/* End of Action Phase - sell a card */}

					{/* Action Phase - tame a card */}
					<li className="list-none">
						<p
						className="text-muted text-xl font-bold my-4"
						id="tame-card"
					>
						{text("Tame a card", "카드 길들이기")}
					</p>
					</li>
					<li className="list-none">
						<ul className="list-disc list-inside text-muted mb-4 ml-6">
						<li className="text-muted mb-4 mt-2">
							{text(
								"Tamed card is retrieved to player's hand and becomes hidden from other players.",
								"길들인 카드는 플레이어의 손패로 들어가며 다른 플레이어에게 보이지 않습니다.",
							)}
						</li>
						<li className="vale-rulebook-note vale-rulebook-note-reminder mb-4 mt-2">
							<strong>{reminder}</strong>{" "}
							{text(
								"There is no hand limit.",
								"손패 제한은 없습니다.",
							)}
						</li>
					</ul>
					</li>
					{/* End of Action Phase - tame a card */}
				</ul>
			</div>

			<p className="text-muted text-xl font-bold mb-4 mt-8">
				{text(
					"Player Area example during action phase",
					"행동 단계의 플레이어 구역 예시",
				)}
			</p>
			<div className="min-w-0 overflow-x-auto rounded-lg bg-paper">
				<PlayerArea
					player={player}
					isSelf={true}
					isMyTurn={true}
					phase={"action"}
					round={mockGameState.round}
					gameStatus={"in-progress"}
					isHost={true}
					isReady={true}
				/>
			</div>
			<div className="list-decimal list-inside text-muted mb-4 ml-6">
				<ul className="list-disc list-inside text-muted mb-4 ml-6">
					{/* Action Phase - summon a card */}
					<li className="list-none">
						<p
						className="text-muted text-xl font-bold my-4"
						id="summon-card"
					>
						{text("Summon a Card", "카드 소환")}
					</p>
					</li>
					<li className="list-none">
						<ul className="list-disc list-inside text-muted mb-4 ml-6">
						<li className="text-muted mb-4 mt-2">
							{text("If your", "내")}{" "}
							<a
								className="cursor-pointer underline"
								href="#player-area"
							>
								{text("area", "구역")}
							</a>{" "}
							{text(
								"is full, you cannot summon a card unless you remove a card from your area first.",
								"이 가득 찼다면 먼저 구역의 카드를 제거하지 않는 한 새 카드를 소환할 수 없습니다.",
							)}
						</li>
						<li className="vale-rulebook-note vale-rulebook-note-important mb-4 mt-2">
							<strong>{important}</strong>{" "}
							{text(
								"The number of areas you have is equal to the number of the current round.",
								"보유할 수 있는 구역 카드 수는 현재 라운드 수와 같습니다.",
							)}
						</li>
						<li className="text-muted mb-4 mt-2">
							{text(
								"Pay as many magic stones as required by the card's summoning cost to summon into your area.",
								"카드의 소환 비용 이상으로 마법석을 지불해 자신의 구역에 소환합니다.",
							)}
						</li>
						<li className="text-muted mb-4 mt-2">
							{text(
								"Even if you pay more than the cost, you don't get any change.",
								"비용보다 더 많이 지불해도 거스름은 받지 않습니다.",
							)}
						</li>
						<li className="text-muted mb-4 mt-2">
							{text(
								"You can only summon one card at a time, even if there's remaining value from magic stones that you paid. You can summon another card by paying its cost again with other magic stones.",
								"지불한 마법석 값이 남더라도 한 번에 한 장만 소환할 수 있습니다. 다른 마법석으로 다시 비용을 지불하면 다른 카드를 소환할 수 있습니다.",
							)}
							<p className="text-muted italic ml-6 mt-1">
								{text("You can try summoning a card from", "위의")}{" "}
								<b>
									{text("Player Area example", "플레이어 구역 예시")}
								</b>
								{text(
									" above and see how cost payment works.",
									"에서 카드를 소환해 비용 지불이 어떻게 작동하는지 확인할 수 있습니다.",
								)}
							</p>
						</li>
						<li className="text-muted mb-4 mt-2 font-bold">
							{text(
								"NOTE: The cost of the card can be reduced by card effects, and these effects can stack. However, the cost cannot be reduced below 0.",
								"참고: 카드 비용은 카드 효과로 감소할 수 있고, 이러한 효과는 중첩될 수 있습니다. 단, 비용은 0보다 낮아질 수 없습니다.",
							)}
						</li>
						<li className="text-muted mb-4 mt-2">
							{text(
								"Resolve the Instant effect",
								"소환한 카드에 즉발 효과가 있다면",
							)}
							<div className="vale-sprite description-instant inline-block align-middle mx-1" />
							{text(
								"of the summoned card, if any.",
								"그 효과를 즉시 처리합니다.",
							)}
						</li>
						<li className="vale-rulebook-note vale-rulebook-note-important mb-4 mt-2">
							<strong>{important}</strong>{" "}{ruleNotes.instantRequired.text[lang]}
						</li>
					</ul>
					</li>
					{/* End of Action Phase - summon a card */}
					{/* Action Phase - remove a card */}
					<li className="list-none">
						<p
						className="text-muted text-xl font-bold my-4"
						id="remove-card"
					>
						{text("Remove a Card", "카드 제거")}
					</p>
					</li>
					<li className="list-none">
						<ul className="list-disc list-inside text-muted mb-4 ml-6">
						<li className="text-muted mb-4 mt-2">
							{text(
								"Discards a summoned card from a player's own area",
								"플레이어 자신의 구역에 있는 소환 카드를 버립니다.",
							)}
						</li>
						<li className="text-muted mb-4 mt-2">
							{text(
								"The cost required to remove a card is equal to the number of current round.",
								"카드를 제거하는 데 필요한 비용은 현재 라운드 수와 같습니다.",
							)}
							<p className="text-muted italic ml-6 mt-1">
								{text("You can try removing a card in", "위의")}{" "}
								<b>
									{text("Player Area example", "플레이어 구역 예시")}
								</b>
								{text(
									" above and see it costs 5 in 5th round",
									"에서 카드를 제거해 5라운드에는 비용이 5임을 확인할 수 있습니다.",
								)}
							</p>
						</li>
					</ul>
					</li>
				</ul>
				{/* End of Action Phase */}

				{/* Resolution Phase */}
				<li id="resolution-phase" value={3}>
					<h3 className="inline text-xl font-semibold text-ink">{text("Resolution Phase", "환기 단계")}</h3>
				</li>
				<ul className="list-disc list-inside text-muted mb-4 ml-6">
					<li className="list-none">
						<div className="flex items-center gap-1 mb-2 mt-3">
						<div className="vale-sprite description-active align-middle mx-1 x150" />
						<p className="text-muted text-start ml-2">
							{text(
								"From the first player, each player takes turns to resolve the active effects of summoned cards.",
								"선 플레이어부터 각 플레이어는 차례대로 소환 카드의 환기 효과를 발동합니다.",
							)}
						</p>
					</div>
					</li>
					<li className="text-muted mb-4 mt-2">
						{text(
							"Active effect is triggered once per round during resolution phase.",
							"환기 효과는 환기 단계 동안 라운드마다 한 번 사용할 수 있습니다.",
						)}
					</li>
					<li className="text-muted mb-4 mt-2">
						{text(
							"You choose the order in which to resolve your Active effects.",
							"플레이어는 원하는 순서로 효과를 발동할 수 있습니다.",
						)}
						<p className="text-muted italic ml-6 mt-1">
							{text(
								"TIP: Order of activation can be crucial in maximizing as they can chain effectively with one another in specific order.",
								"팁: 특정 순서로 효과를 연결하면 효율이 크게 달라질 수 있으므로 발동 순서가 중요합니다.",
							)}
						</p>
					</li>
					<li className="vale-rulebook-note vale-rulebook-note-important mb-4 mt-2">
						<strong>{important}</strong>{" "}{ruleNotes.activeRequired.text[lang]}
					</li>
					<li className="text-muted mb-4 mt-2">
						{text(
							"Once player has activated all active effects of summoned cards, the next player takes their turn.",
							"플레이어가 소환 카드의 환기 효과를 모두 사용하면 다음 플레이어가 차례를 진행합니다.",
						)}
					</li>
				</ul>
				{/* End of Resolution Phase */}
			</div>
			{/* End of How to Play Section */}
			<p className="text-muted text-xl font-bold mb-4 mt-8">
				{text(
					"Player Area example during resolution phase",
					"환기 단계의 플레이어 구역 예시",
				)}
			</p>
			<div className="min-w-0 overflow-x-auto rounded-lg bg-paper">
				<PlayerArea
					player={player}
					isSelf={true}
					isMyTurn={true}
					phase={"resolution"}
					round={mockGameState.round}
					gameStatus={"in-progress"}
					isHost={true}
					isReady={true}
				/>
			</div>

			<hr className="border-field-line/80 my-6" />

			{/* Game End Section */}
			<h2 className="text-xl font-semibold text-ink my-8">
				{text("End of Game and Victory", "게임 종료와 승리")}
			</h2>
			<p className="text-muted font-bold mb-4 mt-8">
				{text(
					"If the end game condition has been met at the end of the round, the game ends.",
					"라운드 종료 시 게임 종료 조건이 충족되면 게임이 끝납니다.",
				)}
				<br />
				{text(
					"There are two kinds of end game conditions:",
					"게임 종료 조건은 두 가지입니다:",
				)}
			</p>
			<ul className="list-disc list-inside text-muted mb-4 ml-6">
				<li className="text-muted mb-2 mt-2">
					{text(
						"Any player has a score of 60 or more at the end of the round.",
						"라운드 종료 시 어떤 플레이어든 60점 이상입니다.",
					)}
				</li>
				<li className="text-muted mb-2 mt-2">
					{text(
						"Or, the 10th round ends.",
						"또는 10라운드가 끝납니다.",
					)}
				</li>
			</ul>

			{/* Gameover Modal example */}
			<div className="vale-game-surface relative bg-paper border border-line/80 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
				{/* Header */}
				<div className="px-6 py-4 border-b border-line/60 flex items-center justify-between">
					<h2 className="text-ink font-bold text-lg">
						{text("Game Over", "게임 종료")}
					</h2>

				</div>

				{/* Rankings */}
				<div className="px-6 py-4 flex flex-col gap-3">
					{ranked.map((p) => {
						const medal = RANK_MEDAL[p.rank] ?? `#${p.rank}`;
						const rankLabel = ko
							? `${p.rank}위`
							: p.rank === 1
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
									<PlayerAvatar color={p.color} size={28} />
									<span className="text-ink font-semibold text-sm flex-1 truncate">
										{p.username}
									</span>
									<div className="text-right flex-shrink-0">
										<span className="text-warning font-bold text-lg">
											{p.score}
										</span>
										<span className="text-muted text-xs ml-1">
											{text("pts", "점")}
										</span>
									</div>
								</div>

								{/* Summoned cards */}
								<div>
									<span className="text-muted text-[10px] uppercase tracking-wider block mb-2">
										{text("Summoned", "소환 카드")} (
										{p.summonedCards.length})
									</span>
									{p.summonedCards.length === 0 ? (
										<span className="text-muted text-xs">
											{text("None", "없음")}
										</span>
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
			</div>
			{/* End of Gameover Modal example */}

			<p className="text-muted mb-4 mt-4">
				{text(
					"At the end of the game, player with the highest score wins. If there is a tie, the player with more summoned cards wins. If there's still a tie, then the tied players share the victory.",
					"게임 종료 시 점수가 가장 높은 플레이어가 승리합니다. 동점이면 소환 카드가 더 많은 플레이어가 승리합니다. 그래도 동점이면 해당 플레이어들이 공동 승리합니다.",
				)}
			</p>
			<p className="text-muted mb-4 ml-6">
				{text("Note that even if", "예를 들어")}{" "}
				<b>{text("Player 3", "플레이어 3")}</b>
				{text(" and", "과")} <b>{text("Player 2", "플레이어 2")}</b>
				{text(" have the same score,", "가 같은 점수라도")}{" "}
				<b>{text("Player 2", "플레이어 2")}</b>
				{text(" wins because", "가 승리합니다. 왜냐하면")}{" "}
				<b>{text("Player 2", "플레이어 2")}</b>
				{text(" has more summoned cards than", "가")}{" "}
				<b>{text("Player 3", "플레이어 3")}</b>
				{text(".", "보다 소환 카드가 더 많기 때문입니다.")}
			</p>

			{/* End of Game End Section */}

		</article>
	);
}
