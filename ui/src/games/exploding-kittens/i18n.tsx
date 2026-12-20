import type { CardKind } from "./cards";
import type { Action, Note, Scenario } from "./previewState";
import type { Language } from "../../i18n/translations";

const enCards = {
	beard: "Beard Cat",
	cattermelon: "Cattermelon",
	potato: "Hairy Potato Cat",
	rainbow: "Rainbow Ralphing Cat",
	taco: "Tacocat",
	feral: "Feral Cat",
	kitten: "Exploding Kitten",
	defuse: "Defuse",
	attack: "Attack (2×)",
	targeted: "Targeted Attack (2×)",
	skip: "Skip",
	see: "See the Future (3×)",
	alter: "Alter the Future (3×)",
	shuffle: "Shuffle",
	bottom: "Draw from the Bottom",
	favor: "Favor",
	nope: "Nope",
} satisfies Record<CardKind, string>;
const koCards: Record<CardKind, string> = {
	beard: "수염 고양이",
	cattermelon: "수박 고양이",
	potato: "털감자 고양이",
	rainbow: "무지개 고양이",
	taco: "타코 고양이",
	feral: "야생 고양이",
	kitten: "폭발하는 고양이",
	defuse: "해체",
	attack: "공격 (2×)",
	targeted: "지목 공격 (2×)",
	skip: "건너뛰기",
	see: "미래 보기 (3×)",
	alter: "미래 바꾸기 (3×)",
	shuffle: "섞기",
	bottom: "맨 아래에서 뽑기",
	favor: "부탁",
	nope: "안 돼",
};

const enCatEffect =
	"Use in a matching Cat pair, a matching triple, or a set of five different Cats.";
const koCatEffect =
	"같은 고양이 2장 또는 3장, 서로 다른 고양이 5장 조합에 사용합니다.";
const enEffects: Record<CardKind, string> = {
	beard: enCatEffect,
	cattermelon: enCatEffect,
	potato: enCatEffect,
	rainbow: enCatEffect,
	taco: enCatEffect,
	feral:
		"Substitute for a named Cat in a combo. A set of five different Cats can include one Feral Cat.",
	kitten: "Reveal immediately. Use a Defuse or explode and leave the game.",
	defuse:
		"Survive an Exploding Kitten and secretly put it anywhere in the draw pile.",
	attack:
		"End your turn and give the next player two turns. Pass on any turns you still owe.",
	targeted:
		"End your turn and give your target two turns. Pass on any turns you still owe.",
	skip: "End one turn immediately without drawing.",
	see: "Privately look at the top three cards of the draw pile.",
	alter: "Privately rearrange the top three cards of the draw pile.",
	shuffle: "Shuffle the draw pile.",
	bottom: "End your turn by drawing the bottom card.",
	favor: "Choose another player. They give you one card of their choice.",
	nope: "Cancel a pending action or counter the latest Nope. Exploding Kittens and Defuse resolve without a reaction window.",
};
const koEffects: Record<CardKind, string> = {
	beard: koCatEffect,
	cattermelon: koCatEffect,
	potato: koCatEffect,
	rainbow: koCatEffect,
	taco: koCatEffect,
	feral:
		"조합에서 이름이 있는 고양이를 대신합니다. 서로 다른 고양이 5장 조합에는 한 장만 넣을 수 있습니다.",
	kitten: "즉시 공개합니다. 해체 카드를 사용하지 못하면 폭발하여 탈락합니다.",
	defuse:
		"폭발을 막고 나서 고양이를 뽑을 카드 더미의 원하는 위치에 몰래 넣습니다.",
	attack:
		"내 차례를 끝내고 다음 플레이어에게 차례 두 번과 내가 남긴 차례를 넘깁니다.",
	targeted:
		"내 차례를 끝내고 지목한 플레이어에게 차례 두 번과 내가 남긴 차례를 넘깁니다.",
	skip: "카드를 뽑지 않고 차례 한 번을 끝냅니다.",
	see: "뽑을 카드 더미 맨 위 카드 세 장을 몰래 확인합니다.",
	alter: "뽑을 카드 더미 맨 위 카드 세 장의 순서를 몰래 바꿉니다.",
	shuffle: "뽑을 카드 더미를 섞습니다.",
	bottom: "더미의 맨 아래 카드 한 장을 뽑아 차례를 끝냅니다.",
	favor:
		"다른 플레이어를 지목합니다. 그 플레이어가 직접 고른 카드 한 장을 받습니다.",
	nope: '진행 중인 행동이나 직전 "안 돼"을 취소합니다. 폭발하는 고양이와 해체에는 사용할 수 없습니다.',
};

function ordinal(value: number) {
	const tens = value % 100;
	const suffix =
		tens >= 11 && tens <= 13
			? "th"
			: ({ 1: "st", 2: "nd", 3: "rd" }[value % 10] ?? "th");
	return `${value}${suffix}`;
}

type ScenarioText = Record<Scenario, [label: string, instruction: string]>;
const enScenarios: ScenarioText = {
	insert: [
		"Defuse & reinsert",
		"Draw the top card. A Defuse is used automatically. Choose the Kitten’s position from the top.",
	],
	retrieve: [
		"Retrieve a discard",
		"Play four different Cats and a Feral. After the Nope window, search the discard pile and take a card.",
	],
	alter: [
		"Alter the Future",
		"Play Alter the Future, rearrange the three cards, then draw to check your new top card.",
	],
	nope: [
		"Nope / Yup",
		"Start a simulated Attack. Play Nope, wait for the opponent to counter, then counter again or pass.",
	],
	pair: [
		"Two of a kind",
		"Play the two Tacocats and pick a player. A random card moves from their hand to yours.",
	],
	triple: [
		"Three of a kind",
		"Play the two Beard Cats and Feral, select a player and name a card. Try asking Mina for Defuse.",
	],
	attack: [
		"Targeted Attack",
		"Play Targeted Attack and choose a player from the table. After their two turns, watch play continue clockwise.",
	],
};
const koScenarios: ScenarioText = {
	insert: [
		"해체 후 다시 넣기",
		"맨 위 카드를 뽑으면 해체 카드가 자동으로 사용됩니다. 위에서부터 고양이를 넣을 위치를 고르세요.",
	],
	retrieve: [
		"버린 카드 가져오기",
		"서로 다른 고양이 4장과 야생 고양이를 내세요. 반응 시간이 끝나면 버린 카드 더미에서 한 장을 고르세요.",
	],
	alter: [
		"미래 바꾸기",
		"미래 바꾸기를 내고 세 장의 순서를 바꾼 뒤 카드를 뽑아 확인하세요.",
	],
	nope: [
		"안 돼 / 어쩔~",
		'모의 공격을 시작하고 "안 돼"를 내세요. 상대가 반격하면 다시 반격하거나 패스하세요.',
	],
	pair: [
		"같은 카드 2장",
		"타코 고양이 2장을 내고 상대를 고르세요. 상대의 카드 한 장을 무작위로 가져옵니다.",
	],
	triple: [
		"같은 카드 3장",
		"수염 고양이 2장과 야생 고양이를 내고 상대와 카드 이름을 고르세요. 미나에게 해체를 요청해 보세요.",
	],
	attack: [
		"지목 공격",
		"지목 공격을 내고 테이블에서 상대를 고르세요. 상대의 두 차례가 끝나면 시계 방향으로 계속 진행합니다.",
	],
};

export const previewText = {
	en: {
		title: "Exploding Kittens: Party Pack",
		preview: "Gameplay preview",
		scenario: "Scenario",
		players: "Players",
		restart: "Reset scenario",
		sound: "Game sound",
		you: "You",
		yourTurn: "Your turn",
		waiting: "Waiting for reactions",
		deck: "Draw pile",
		discard: "Discard pile",
		draw: "Draw card",
		empty: "Empty",
		hand: "Your hand",
		startAttack: "Start simulated attack",
		play: "Play selected",
		pick: "Select cards from your hand",
		chooseTarget: "Choose a target from the table.",
		request: "Card to request",
		choose: "Choose a card",
		confirm: "Confirm",
		requestNote:
			"This list shows the card types you can request. Your target’s hand is hidden.",
		cancel: "Cancel",
		resolve: "Keep this order",
		search: "Search discards",
		noMatches: "No matching cards",
		recentFirst: "Most recent first",
		take: "Take selected card",
		top: "Top",
		bottom: "Bottom",
		position: "Order from top",
		insert: "Insert Kitten",
		insertHint:
			"Choose where to put the Exploding Kitten back in the draw pile.",
		pass: "Pass",
		counter: "Play Nope",
		yup: "Play Yup",
		react: "Select a highlighted Nope card or pass.",
		stack: "Stack matching cards",
		expand: "Expand hand",
		selected: (count: number, total: number) => `${count} of ${total} selected`,
		eliminated: "Exploded",
		active: "Taking a turn",
		drag: "Drag to reorder",
		ordinal,
		history: "Game history",
		finished: "You exploded",
		select: "Select",
		target: "Target",
		up: "Move toward top",
		down: "Move toward bottom",
		names: [
			"Mina",
			"Theo",
			"Jules",
			"Sora",
			"Kai",
			"Luna",
			"Robin",
			"Nico",
			"Hazel",
		],
		cardCount: (count: number) => (count === 1 ? "1 card" : `${count} cards`),
		turnCount: (count: number) =>
			count === 1 ? "1 turn owed" : `${count} turns owed`,
		cards: enCards,
		effects: enEffects,
		scenarios: enScenarios,
		actions: {
			alter: "Alter the Future",
			retrieve: "Five different Cats",
			pair: "Two of a kind",
			triple: "Three of a kind",
			attack: "Targeted Attack",
		},
	},
	ko: {
		title: "익스플로딩 키튼: 파티팩",
		preview: "게임 미리보기",
		scenario: "시나리오",
		players: "인원",
		restart: "시나리오 다시 시작",
		sound: "게임 소리",
		you: "나",
		yourTurn: "내 차례",
		waiting: "반응을 기다리는 중",
		deck: "뽑을 카드 더미",
		discard: "버린 카드 더미",
		draw: "카드 뽑기",
		empty: "비어 있음",
		hand: "내 카드",
		startAttack: "모의 공격 시작",
		play: "선택한 카드 내기",
		pick: "손에서 카드를 고르세요",
		chooseTarget: "테이블에서 대상을 선택하세요.",
		request: "요청할 카드",
		choose: "카드 선택",
		confirm: "확인",
		requestNote:
			"요청할 수 있는 카드 종류를 보여 줍니다. 대상 플레이어의 손은 공개되지 않습니다.",
		cancel: "취소",
		resolve: "이 순서로 확정",
		search: "버린 카드 검색",
		noMatches: "검색 결과 없음",
		recentFirst: "최신순",
		take: "선택한 카드 가져오기",
		top: "맨 위",
		bottom: "맨 아래",
		position: "맨 위에서부터 순서",
		insert: "고양이 넣기",
		insertHint: "뽑을 카드 더미에서 폭발하는 고양이를 넣을 위치를 선택하세요.",
		pass: "패스",
		counter: '"안 돼" 내기',
		yup: '"어쩔~" 내기',
		react: '강조된 "안 돼" 카드를 선택하거나 패스하세요.',
		stack: "같은 카드 겹치기",
		expand: "카드 펼치기",
		selected: (count: number, total: number) => `${total}장 중 ${count}장 선택`,
		eliminated: "폭발",
		active: "차례 진행 중",
		drag: "끌어서 순서 바꾸기",
		ordinal: (value: number) => `${value}번째`,
		history: "게임 기록",
		finished: "폭발했습니다",
		select: "선택",
		target: "대상",
		up: "위로 이동",
		down: "아래로 이동",
		names: [
			"미나",
			"테오",
			"줄스",
			"소라",
			"카이",
			"루나",
			"로빈",
			"니코",
			"헤이즐",
		],
		cardCount: (count: number) => `카드 ${count}장`,
		turnCount: (count: number) => `남은 차례 ${count}번`,
		cards: koCards,
		effects: koEffects,
		scenarios: koScenarios,
		actions: {
			alter: "미래 바꾸기",
			retrieve: "서로 다른 고양이 5장",
			pair: "같은 카드 2장",
			triple: "같은 카드 3장",
			attack: "지목 공격",
		},
	},
} satisfies Record<
	Language,
	{
		cards: Record<CardKind, string>;
		actions: Record<Action, string>;
		scenarios: ScenarioText;
	} & Record<string, unknown>
>;

export type PreviewText = typeof previewText.en | typeof previewText.ko;

export function describeNote(language: Language, note: Note): string {
	const text = previewText[language];
	const player = note.seat === undefined ? text.you : text.names[note.seat];
	const title = note.card ? text.cards[note.card] : "";
	const action = note.action ? text.actions[note.action] : "";
	const ko = language === "ko";
	switch (note.key) {
		case "ready":
			return text.yourTurn;
		case "kitten":
			return ko
				? `${player} · 폭발하는 고양이를 뽑았습니다!`
				: `${player} drew an Exploding Kitten!`;
		case "defused":
			return note.seat === undefined
				? ko
					? "해체 성공."
					: "Defuse used."
				: ko
					? `${player} · 해체 성공`
					: `${player} used a Defuse.`;
		case "placed":
			return ko
				? `폭발하는 고양이를 위에서 ${text.ordinal(note.count ?? 1)}에 넣었습니다.`
				: `You placed the Exploding Kitten ${text.ordinal(note.count ?? 1)} from the top.`;
		case "order":
			return ko
				? "맨 위 카드 순서를 바꿨습니다."
				: "The top cards are in your new order.";
		case "retrieved":
			return ko
				? `버린 카드 더미에서 ${title} 카드를 가져왔습니다.`
				: `You retrieved ${title} from the discard pile.`;
		case "steal":
			return ko
				? `${player}의 ${title} 카드를 가져왔습니다.`
				: `You took ${title} from ${player}.`;
		case "miss":
			return ko
				? `${player}에게 가져올 카드가 없습니다.`
				: `${player} has no ${title || "cards to take"}.`;
		case "played":
			return ko ? `${player} · ${action}` : `${player} played ${action}.`;
		case "nope":
			return ko ? `${player} · 안 돼!` : `${player} played Nope!`;
		case "yup":
			return ko ? `${player} · 어쩔~` : `${player} countered with Yup!`;
		case "canceled":
			return ko ? `${action} 취소됨` : `${action} was canceled.`;
		case "attack":
			return ko ? `${player} · 차례 2번` : `${player} must take two turns.`;
		case "drawn":
			return ko ? `${title} 카드를 뽑았습니다.` : `You drew ${title}.`;
		case "opponentDraw":
			return ko
				? `${player} · 카드 뽑기${note.count ? " · 남은 차례 1번" : ""}`
				: `${player} drew a card.${note.count ? " One turn remains." : ""}`;
		case "turn":
			return text.yourTurn;
		case "explode":
			return ko
				? "해체 카드가 없어 폭발했습니다!"
				: "You had no Defuse and exploded!";
		case "opponentExplode":
			return ko
				? `${player} · 해체 카드가 없어 폭발했습니다!`
				: `${player} had no Defuse and exploded!`;
	}
}
