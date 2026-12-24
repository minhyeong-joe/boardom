import { privateEventCard, type CardKind } from "./cards";
import { EXPLODING_KITTENS_FIRST_PLAYER_MODES } from "../../../../shared/exploding-kittens-room.mjs";
import type {
	ExplodingKittensGameState,
	ExplodingKittensHistoryEvent,
} from "../../../../shared/exploding-kittens-game.mjs";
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
	kitten:
		"Show it as soon as you draw it. If you have no Defuse, you explode and are out.",
	defuse:
		"Save yourself from an Exploding Kitten. Put the Kitten back anywhere in the Draw Pile without showing anyone where.",
	attack:
		"End your turn and give the next player two turns. Pass on any turns you still owe.",
	targeted:
		"End your turn and give any player, including yourself, two turns plus any turns you still owe.",
	skip: "End one turn immediately without drawing.",
	see: "Privately look at the top three cards of the draw pile.",
	alter: "Privately rearrange the top three cards of the draw pile.",
	shuffle: "Shuffle the draw pile.",
	bottom: "End your turn by drawing the bottom card.",
	favor: "Choose another player. They give you one card of their choice.",
	nope: "Stop another player’s card or combo before it takes effect. Play a Nope on another Nope to make it a Yup. You can’t Nope an Exploding Kitten or a Defuse.",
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
		"내 차례를 끝내고 나 자신을 포함한 플레이어 한 명에게 차례 두 번과 내가 남긴 차례를 넘깁니다.",
	skip: "카드를 뽑지 않고 차례 한 번을 끝냅니다.",
	see: "뽑을 카드 더미 맨 위 카드 세 장을 몰래 확인합니다.",
	alter: "뽑을 카드 더미 맨 위 카드 세 장의 순서를 몰래 바꿉니다.",
	shuffle: "뽑을 카드 더미를 섞습니다.",
	bottom: "더미의 맨 아래 카드 한 장을 뽑아 차례를 끝냅니다.",
	favor:
		"다른 플레이어를 지목합니다. 그 플레이어가 직접 고른 카드 한 장을 받습니다.",
	nope: "다른 플레이어의 카드나 조합이 효과를 내기 전에 막습니다. ‘안 돼’에 ‘안 돼’를 내면 ‘어쩔~’이 되어 처음 효과가 적용됩니다. 폭발하는 고양이와 해체에는 사용할 수 없습니다.",
};

function ordinal(value: number) {
	const tens = value % 100;
	const suffix =
		tens >= 11 && tens <= 13
			? "th"
			: ({ 1: "st", 2: "nd", 3: "rd" }[value % 10] ?? "th");
	return `${value}${suffix}`;
}

export const cardText = {
	en: {
		cards: enCards,
		effects: enEffects,
		top: "Top",
		bottom: "Bottom",
		yup: "Yup",
		cardCount: (count: number) => (count === 1 ? "1 card" : `${count} cards`),
		selected: (count: number, total: number) => `${count} of ${total} selected`,
		select: "Select",
		inspect: (name: string) => `Inspect ${name}`,
		discard: "Discard Pile",
		position: "Order from top",
		insert: "Insert Kitten",
		insertHint:
			"Choose where to put the Exploding Kitten back in the Draw Pile.",
		request: "Card to request",
		requestNote:
			"These are the cards you can ask for. Your target’s hand stays secret.",
		recentFirst: "Most recent first",
		search: "Search discards",
		noMatches: "No matching cards",
		take: "Take selected card",
		ordinal,
		resolve: "Keep this order",
		dragOrderHint: "Drag-and-drop to change order of cards",
		up: "Move toward top",
		down: "Move toward bottom",
	},
	ko: {
		cards: koCards,
		effects: koEffects,
		top: "맨 위",
		bottom: "맨 아래",
		yup: "어쩔~",
		cardCount: (count: number) => `카드 ${count}장`,
		selected: (count: number, total: number) => `${total}장 중 ${count}장 선택`,
		select: "선택",
		inspect: (name: string) => `${name} 상세 설명`,
		discard: "버린 카드 더미",
		position: "맨 위에서부터 순서",
		insert: "고양이 넣기",
		insertHint: "뽑을 카드 더미에서 폭발하는 고양이를 넣을 위치를 선택하세요.",
		request: "요청할 카드",
		requestNote:
			"요청할 수 있는 카드입니다. 대상 플레이어의 손은 비공개입니다.",
		recentFirst: "최신순",
		search: "버린 카드 검색",
		noMatches: "검색 결과 없음",
		take: "선택한 카드 가져오기",
		ordinal: (value: number) => `${value}번째`,
		resolve: "이 순서로 확정",
		dragOrderHint: "카드를 끌어다 놓아 순서를 바꾸세요.",
		up: "위로 이동",
		down: "아래로 이동",
	},
};
export type CardText = typeof cardText.en;

export const guideText = {
	en: {
		cards: "Card Library",
		search: "Search cards",
		empty: "No cards match your search.",
		artwork: "Card artwork",
		variant: (number: number) => `Artwork ${number}`,
		artworkCount: (count: number) =>
			count === 1 ? "1 illustration" : `${count} illustrations`,
		sameEffect: "Different artwork. Same effect.",
		cardTitle: "Card",
		deckCounts: "Cards by player count",
		deckNote:
			"These counts include the cards dealt into players’ hands. There is one fewer Exploding Kitten than players.",
		ranges: ["2–3 players", "4–7 players", "8–10 players"],
		goal: "Stay in the game. The last player who hasn’t exploded wins.",
		openingHand:
			"You start with eight cards, including a Defuse. Keep your hand secret.",
		turn: {
			title: "On your turn",
			choose: "Play or pass",
			play: "Play",
			playText:
				"Put a card face up on the Discard Pile and follow its effect. You can keep playing cards.",
			pass: "Pass",
			passText:
				"If you’re done playing cards or have none you want to play, go straight to drawing.",
			draw: "Draw to end your turn",
			drawText:
				"Take the top card of the Draw Pile. Play normally continues clockwise. The room’s first-player setting decides who goes first.",
		},
		drawPile: "Draw Pile",
		reminder: "Remember",
		drawReminder:
			"Drawing usually ends your turn. If a Skip or an Attack ends your turn first, skip the draw.",
		example: {
			title: "Example turn",
			intro: "You think the top card might be an Exploding Kitten.",
			steps: [
				{
					title: "Peek at the top",
					body: "Play See the Future. You spot an Exploding Kitten at the top of the Draw Pile.",
				},
				{
					title: "Try an Attack",
					body: "You try to end your turn and make the next player take two turns.",
				},
				{
					title: "Another player says Nope",
					body: "Your Attack is stopped. It’s still your turn, so that Kitten is still your problem.",
				},
				{
					title: "Shuffle, then draw",
					body: "Play Shuffle to mix the Draw Pile. Now draw its top card to finish your turn.",
				},
			],
		},
		attackReminder:
			"If you still owe two turns, an Attack passes four to its target. If you’ve finished one, it passes three.",
		nopeReminder:
			"Cards already played stay in the Discard Pile. You can’t Nope a regular draw, an Exploding Kitten, or a Defuse.",
		topics: [
			{
				id: "defuse",
				title: "Draw an Exploding Kitten?",
				paragraphs: [
					"Show it to everyone. If you have a Defuse, it will be played from your hand. Choose where to put the Kitten back in the Draw Pile. You can put it anywhere, and the other players won’t see where.",
					"If you have no Defuse, you explode. Discard your hand and you’re out of the game.",
				],
			},
			{
				id: "attack",
				title: "Taking extra turns",
				paragraphs: [
					"Attack sends two turns to the next player. Targeted Attack lets you choose any player, including yourself. Play continues clockwise from that player once they finish their turns.",
					"While you’re taking extra turns, a Skip, a draw, or a Defuse finishes one turn at a time.",
				],
			},
			{
				id: "nope",
				title: "Nope and Yup",
				paragraphs: [
					"Use a Nope to stop another player’s card or Cat combo before it takes effect, even when it isn’t your turn. A Nope on a Nope is a Yup and lets the original play go through. Another Nope can stop it again.",
				],
			},
			{
				id: "cats",
				title: "Cat combos",
				paragraphs: [
					"Two of a kind. Play two matching Cats and take a random card from another player’s hand.",
					"Three of a kind. Play three matching Cats, choose another player, and name a card, such as Defuse. If they have one, take it. Otherwise you get nothing.",
					"Five different Cats. Play all five different Cats, or four different Cats and one Feral Cat, to take any card from the Discard Pile. If you take an Exploding Kitten, show it immediately and Defuse it or explode.",
					"A Feral Cat can stand in for a Cat in a combo. You can play a Nope on any of these combos.",
				],
			},
		],
	},
	ko: {
		cards: "카드 모음",
		search: "카드 검색",
		empty: "검색 결과가 없습니다.",
		artwork: "카드 그림",
		variant: (number: number) => `그림 ${number}`,
		artworkCount: (count: number) => `그림 ${count}종`,
		sameEffect: "그림이 달라도 카드 효과는 같습니다.",
		cardTitle: "카드",
		deckCounts: "인원별 카드 수",
		deckNote:
			"처음 손에 받는 카드도 이 수에 포함됩니다. 폭발하는 고양이는 플레이어보다 한 장 적습니다.",
		ranges: ["2~3명", "4~7명", "8~10명"],
		goal: "폭발하지 않고 끝까지 살아남은 마지막 플레이어가 이깁니다.",
		openingHand:
			"해체 카드를 포함한 카드 8장으로 시작합니다. 손에 든 카드는 비공개입니다.",
		turn: {
			title: "내 차례에 할 일",
			choose: "카드 내기 또는 패스",
			play: "카드 내기",
			playText:
				"카드 한 장을 앞면으로 버린 카드 더미에 놓고 효과를 적용하세요. 원하면 계속 카드를 낼 수 있습니다.",
			pass: "패스",
			passText: "더 낼 카드가 없거나 내고 싶지 않다면 바로 카드를 뽑으세요.",
			draw: "카드를 뽑고 차례 끝내기",
			drawText:
				"뽑을 카드 더미 맨 위에서 한 장을 뽑습니다. 보통 다음 차례는 시계 방향으로 넘어갑니다. 첫 차례는 방 설정에 따라 정합니다.",
		},
		drawPile: "뽑을 카드 더미",
		reminder: "기억하세요",
		drawReminder:
			"보통 카드를 뽑으면 차례가 끝납니다. 건너뛰기나 공격으로 차례를 먼저 끝내면 카드를 뽑지 않습니다.",
		example: {
			title: "차례 예시",
			intro: "더미 맨 위에 폭발하는 고양이가 있는 것 같아요.",
			steps: [
				{
					title: "맨 위 카드 확인하기",
					body: "미래 보기를 냅니다. 뽑을 카드 더미 맨 위에서 폭발하는 고양이를 발견합니다.",
				},
				{
					title: "공격 내기",
					body: "공격으로 내 차례를 끝내고 다음 플레이어에게 두 차례를 넘기려 합니다.",
				},
				{
					title: "다른 플레이어가 안 돼!",
					body: "공격이 막힙니다. 여전히 내 차례이고, 폭발하는 고양이도 그대로 있습니다.",
				},
				{
					title: "섞은 뒤 카드 뽑기",
					body: "섞기를 내서 더미를 섞습니다. 이제 맨 위 카드를 뽑고 차례를 마칩니다.",
				},
			],
		},
		attackReminder:
			"두 차례가 남았을 때 공격을 내면 새 대상이 네 차례를 합니다. 이미 한 차례를 끝냈다면 세 차례를 넘깁니다.",
		nopeReminder:
			"이미 낸 카드는 버린 카드 더미에 남습니다. 일반 카드 뽑기, 폭발하는 고양이, 해체에는 안 돼를 낼 수 없습니다.",
		topics: [
			{
				id: "defuse",
				title: "폭발하는 고양이를 뽑았다면?",
				paragraphs: [
					"카드를 모두에게 보여 주세요. 해체 카드가 있으면 자동으로 사용됩니다. 폭발하는 고양이를 뽑을 카드 더미의 원하는 위치에 몰래 넣으세요.",
					"해체 카드가 없으면 폭발합니다. 손에 든 카드를 모두 버리고 게임에서 탈락합니다.",
				],
			},
			{
				id: "attack",
				title: "차례를 여러 번 해야 할 때",
				paragraphs: [
					"공격을 내면 다음 플레이어가 두 차례를 합니다. 지목 공격은 나 자신을 포함해 차례를 넘길 플레이어를 고를 수 있습니다. 그 사람이 모든 차례를 마치면 시계 방향으로 계속 진행합니다.",
					"추가 차례 중에 건너뛰거나 카드를 뽑거나 해체하면 차례 한 번만 끝납니다.",
				],
			},
			{
				id: "nope",
				title: "안 돼와 어쩔~",
				paragraphs: [
					"다른 플레이어가 낸 카드나 고양이 조합의 효과가 시작되기 전에 ‘안 돼’를 낼 수 있습니다. 내 차례가 아니어도 됩니다. ‘안 돼’에 ‘안 돼’를 다시 내면 ‘어쩔~’이 되어 처음 효과가 적용됩니다.",
				],
			},
			{
				id: "cats",
				title: "고양이 조합",
				paragraphs: [
					"같은 고양이 2장. 다른 플레이어의 손에서 무작위로 카드 한 장을 가져옵니다.",
					"같은 고양이 3장. 다른 플레이어를 고르고 해체처럼 원하는 카드의 이름을 말합니다. 상대에게 그 카드가 있으면 한 장을 가져옵니다.",
					"서로 다른 고양이 5장. 서로 다른 고양이 다섯 장이나 서로 다른 고양이 네 장과 야생 고양이 한 장을 내고, 버린 카드 더미에서 카드 한 장을 고릅니다. 폭발하는 고양이를 가져오면 바로 공개하고 해체하거나 폭발합니다.",
					"야생 고양이는 조합에 필요한 고양이 한 장을 대신합니다. 이 조합들에도 안 돼를 낼 수 있습니다.",
				],
			},
		],
	},
};

export const kittensRoomText = {
	en: {
		firstPlayerModeHelp: "How the first player is chosen",
		firstPlayer: {
			rotating: {
				label: "Rotating",
				description: "The starting seat moves one seat clockwise each game.",
			},
			randomized: {
				label: "Random",
				description: "A player is picked at random to go first each game.",
			},
		},
		paceHelp: {
			label: "Time by pace",
			descriptions: {
				chill:
					"10 seconds to play a Nope. Take your time on your turn and with other choices.",
				slow: "45 seconds for your turn, 8 to play a Nope, and 20 for other choices.",
				fast: "30 seconds for your turn, 6 to play a Nope, and 12 for other choices.",
			},
		},
		waiting: "Waiting Room",
		coming:
			"You can take a seat and get ready while the game table is being prepared.",
		tableUnavailable: "The game table isn’t available here yet.",
		errors: {
			WRONG_PASSWORD: "The room password is incorrect.",
			INVALID_PAYLOAD: "Check the room settings and try again.",
			ROOM_NOT_FOUND: "This room is no longer available.",
			ROOM_FULL: "The room is full.",
			GAME_IN_PROGRESS: "The game has already started.",
			SPECTATING_DISABLED: "This room doesn’t allow spectators.",
			default: "Couldn’t complete the room request. Please try again.",
		},
	},
	ko: {
		firstPlayerModeHelp: "선 플레이어를 정하는 방식",
		firstPlayer: {
			rotating: {
				label: "순서대로",
				description: "새 게임마다 시작 자리가 시계 방향으로 한 칸 이동합니다.",
			},
			randomized: {
				label: "무작위",
				description: "새 게임마다 첫 플레이어를 무작위로 정합니다.",
			},
		},
		paceHelp: {
			label: "진행 속도별 제한 시간",
			descriptions: {
				chill:
					"안 돼를 낼 시간은 10초입니다. 내 차례와 다른 선택은 시간 제한이 없습니다.",
				slow: "내 차례는 45초, 안 돼는 8초, 다른 선택은 20초입니다.",
				fast: "내 차례는 30초, 안 돼는 6초, 다른 선택은 12초입니다.",
			},
		},
		waiting: "대기실",
		coming: "게임 테이블이 준비되는 동안 자리에 앉아 준비할 수 있습니다.",
		tableUnavailable: "이곳에서는 아직 게임 테이블을 이용할 수 없습니다.",
		errors: {
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			INVALID_PAYLOAD: "방 설정을 확인하고 다시 시도해 주세요.",
			ROOM_NOT_FOUND: "더 이상 이용할 수 없는 방입니다.",
			ROOM_FULL: "방이 가득 찼습니다.",
			GAME_IN_PROGRESS: "게임이 이미 시작되었습니다.",
			SPECTATING_DISABLED: "이 방에서는 관전할 수 없습니다.",
			default: "방 요청을 완료할 수 없습니다. 다시 시도해 주세요.",
		},
	},
};

export function kittensFirstPlayerOptions(language: Language) {
	return EXPLODING_KITTENS_FIRST_PLAYER_MODES.map((value) => ({
		value,
		...kittensRoomText[language].firstPlayer[value],
	}));
}

export function kittensRoomError(language: Language, code: string) {
	const errors: Record<string, string> = kittensRoomText[language].errors;
	return Object.hasOwn(errors, code) ? errors[code] : errors.default;
}

export const matchText = {
	en: {
		table: "Exploding Kittens table",
		hand: "Your hand",
		draw: "Draw",
		discard: "Discard Pile",
		empty: "Empty",
		selectValidCards: "Select valid card(s)",
		chooseTarget: "Choose a target from the table.",
		chooseCat: "Choose which Cat your Feral Cats match.",
		invalidCards: "Choose an action card or a valid Cat combo.",
		pair: "Two of a kind",
		triple: "Three of a kind",
		retrieve: "Five different Cats",
		done: "Done",
		pass: "Pass",
		stack: "Stack matching cards",
		expand: "Expand hand",
		watching: (name: string) => `Watching ${name}`,
		watchHint: "Select a player at the table to see their hand.",
		readOnly: "You’re watching this player’s choices.",
		sound: "Game sounds",
		history: "Game history",
		bots: "Play with Bots",
		practice: "Bot practice",
		bot: "Bot",
		you: "You",
		noAction: "Wait for your turn.",
		waitRoom: "Waiting for players to get ready.",
		choose: "Choose a card to give",
		give: "Give card",
		return: "Return to waiting room",
		tableDetails: "Play details",
		chooseAgainst: (name: string) => `Choose a card to request from ${name}`,
		confirmTarget: (name: string) => `Play against ${name}?`,
		privateActions: {
			peek: "See the future",
			reorder: "Alter the future",
			retrieve: "Choose a card from the discard pile",
			insert: "Put the kitten back",
		},
		waitForHost: "Waiting for host to start the game.",
		phases: {
			turn: "Taking a turn",
			reaction: "Waiting for Nope",
			peek: "Looking at the Draw Pile",
			reorder: "Altering the Future",
			favor: "Choosing a card for Favor",
			retrieve: "Taking a card from the Discard Pile",
			insert: "Putting the Kitten back",
			feedback: "Resolving the play",
			finished: "Game finished",
		},
		beats: {
			reveal: "Exploding Kitten!",
			transfer: "Transferring a card",
			retrieve: "Taking a card from the discard pile",
			defuse: "Defuse used",
			insert: "Kitten returned",
			explode: "A player exploded",
		},
		owed: (count: number) => `${count} turns left`,
		turn: (name: string) => `${name}’s turn`,
		attacksQueued: (count: number) =>
			`${count} ${count === 1 ? "attack" : "attacks"} stacked`,
		attackTarget: "Current attack target",
		target: "Target",
		turnsLeft: (count: number) =>
			`${count} ${count === 1 ? "turn" : "turns"} left`,
		attackIfResolved: (count: number) =>
			`${count} turns if the attack goes through`,
		playGoesThrough: "Goes through if nobody Nopes",
		playIsBlocked: "Blocked unless someone plays a Yup",
		blocks: (action: string) => `Blocks ${action}`,
		counters: (action: string) =>
			`Counters ${action}, restoring the original play`,
		playReaction: (action: string, against: string) =>
			`Play ${action} against ${against}, or pass.`,
		cardTaken: (card: string, name: string) => `${card} went to ${name}`,
		cardReceived: (card: string, name: string) =>
			`You got ${card} from ${name}`,
		cardRetrieved: (card: string, name: string) =>
			`${name} picked up ${card} from the discard pile`,
		passed: "You passed.",
		noNope: "You do not have any Nope card.",
		nopePending: "Deciding",
		waitingFor: "Waiting for",
		resolvingReaction: "Resolving the play…",
		inserted: (position: string) =>
			`You placed the Exploding Kitten ${position} from the top.`,
		winner: (name: string) => `${name} wins!`,
		ended: "The game ended early.",
		standings: "Final standings",
		rank: (place: number) => `Place ${place}`,
		winnerBadge: "Winner",
		exploded: "Exploded",
		forfeit: "Left the game",
		spectatorChat: "Spectators can read chat during the game.",
		rejected: "That play is no longer available. Try again.",
		startIssues: {
			INVALID_PLAYER_COUNT:
				"At least two players are needed. Bot practice needs an open seat.",
			PLAYERS_DISCONNECTED: "Wait for everyone to reconnect.",
			PLAYERS_NOT_READY: "Wait for everyone to get ready.",
			HOST_NOT_SEATED: "Take a seat before starting.",
			TEST_BOTS_DISABLED: "Bot practice is unavailable.",
		},
		events: {
			skip: "skipped a turn",
			peek: "looked at the top of the draw pile",
			reorder: "altered the future",
			shuffle: "shuffled the draw pile",
			kitten: "revealed an Exploding Kitten",
			defuse: "used a Defuse",
			insert: "put the Exploding Kitten back in the draw pile",
			explode: "exploded",
			forfeit: "left the game",
		},
	},
	ko: {
		table: "익스플로딩 키튼 테이블",
		hand: "내 카드",
		draw: "카드 뽑기",
		discard: "버린 카드 더미",
		empty: "비어 있음",
		selectValidCards: "낼 수 있는 카드 선택",
		chooseTarget: "테이블에서 대상을 선택하세요.",
		chooseCat: "야생 고양이가 대신할 고양이를 고르세요.",
		invalidCards: "행동 카드 한 장이나 유효한 고양이 조합을 고르세요.",
		pair: "같은 고양이 2장",
		triple: "같은 고양이 3장",
		retrieve: "서로 다른 고양이 5장",
		done: "완료",
		pass: "패스",
		stack: "같은 카드 모으기",
		expand: "카드 펼치기",
		watching: (name: string) => `${name}의 시점`,
		watchHint: "테이블에서 플레이어를 선택하면 손에 든 카드를 볼 수 있습니다.",
		readOnly: "이 플레이어의 선택을 관전 중입니다.",
		sound: "게임 효과음",
		history: "게임 기록",
		bots: "봇과 플레이",
		practice: "봇 연습 게임",
		bot: "봇",
		you: "나",
		noAction: "내 차례를 기다리세요.",
		waitRoom: "플레이어들이 준비할 때까지 기다리는 중입니다.",
		choose: "줄 카드 고르기",
		give: "카드 주기",
		return: "대기실로 돌아가기",
		tableDetails: "진행 상황 자세히 보기",
		chooseAgainst: (name: string) => `${name} 님에게 요청할 카드 고르기`,
		confirmTarget: (name: string) => `${name} 님을 대상으로 카드를 낼까요?`,
		privateActions: {
			peek: "미래 보기",
			reorder: "미래 바꾸기",
			retrieve: "버린 카드 더미에서 카드 고르기",
			insert: "고양이 다시 넣기",
		},
		waitForHost: "방장이 게임을 시작하기를 기다리는 중입니다.",
		phases: {
			turn: "차례 진행 중",
			reaction: "안 돼를 기다리는 중",
			peek: "뽑을 카드 확인 중",
			reorder: "미래를 바꾸는 중",
			favor: "부탁으로 줄 카드를 고르는 중",
			retrieve: "버린 카드 더미에서 고르는 중",
			insert: "고양이를 다시 넣는 중",
			feedback: "카드 효과 적용 중",
			finished: "게임 종료",
		},
		beats: {
			reveal: "폭발하는 고양이!",
			transfer: "카드를 주고받는 중",
			retrieve: "버린 카드 더미에서 카드를 가져오는 중",
			defuse: "해체 카드 사용",
			insert: "고양이를 다시 넣었습니다",
			explode: "플레이어 폭발",
		},
		owed: (count: number) => `남은 차례 ${count}번`,
		turn: (name: string) => `${name}의 차례`,
		attacksQueued: (count: number) => `쌓인 공격 ${count}개`,
		attackTarget: "현재 공격 대상",
		target: "대상",
		turnsLeft: (count: number) => `남은 차례 ${count}번`,
		attackIfResolved: (count: number) => `공격이 적용되면 차례 ${count}번`,
		playGoesThrough: "안 돼 카드가 나오지 않으면 효과가 적용됩니다",
		playIsBlocked: "돼 카드가 나오기 전까지 효과가 막힙니다",
		blocks: (action: string) => `${action} 효과를 막음`,
		counters: (action: string) => `${action} 효과를 막아 처음 효과를 되살림`,
		playReaction: (action: string, against: string) =>
			`${against}에 대응해 ${action} 카드를 내거나 패스하세요.`,
		cardTaken: (card: string, name: string) =>
			`${card} 카드가 ${name} 님에게 넘어갔습니다`,
		cardReceived: (card: string, name: string) =>
			`${name} 님에게서 ${card} 카드를 받았습니다`,
		cardRetrieved: (card: string, name: string) =>
			`${name} 님이 버린 카드 더미에서 ${card} 카드를 가져갔습니다`,
		passed: "패스했습니다.",
		noNope: "안 돼 카드가 없습니다.",
		nopePending: "결정 중",
		waitingFor: "응답을 기다리는 중",
		resolvingReaction: "카드 효과 적용 중…",
		inserted: (position: string) =>
			`폭발하는 고양이를 맨 위에서 ${position}에 넣었습니다.`,
		winner: (name: string) => `${name} 승리!`,
		ended: "게임이 일찍 끝났습니다.",
		standings: "최종 순위",
		rank: (place: number) => `${place}위`,
		winnerBadge: "우승",
		exploded: "폭발",
		forfeit: "게임에서 나감",
		spectatorChat: "관전자는 게임 중 채팅을 읽을 수 있습니다.",
		rejected: "지금은 이 행동을 할 수 없습니다. 다시 시도해 주세요.",
		startIssues: {
			INVALID_PLAYER_COUNT:
				"플레이어가 최소 두 명 필요합니다. 봇 연습에는 빈자리가 필요합니다.",
			PLAYERS_DISCONNECTED: "모두 다시 연결될 때까지 기다리세요.",
			PLAYERS_NOT_READY: "모두 준비할 때까지 기다리세요.",
			HOST_NOT_SEATED: "게임을 시작하려면 자리에 앉으세요.",
			TEST_BOTS_DISABLED: "봇 연습을 이용할 수 없습니다.",
		},
		events: {
			skip: "차례를 건너뜀",
			peek: "뽑을 카드 더미 맨 위의 카드를 확인함",
			reorder: "미래를 바꿈",
			shuffle: "뽑을 카드 더미를 섞음",
			kitten: "폭발하는 고양이를 공개함",
			defuse: "해체 카드를 사용함",
			insert: "폭발하는 고양이를 뽑을 카드 더미에 다시 넣음",
			explode: "폭발했습니다",
			forfeit: "게임에서 나감",
		},
	},
};

export function playName(
	language: Language,
	play: NonNullable<ExplodingKittensHistoryEvent["play"]>,
) {
	return play.kind === "pair" ||
		play.kind === "triple" ||
		play.kind === "retrieve"
		? matchText[language][play.kind]
		: cardText[language].cards[play.kind];
}

export function eventDetails(
	language: Language,
	game: ExplodingKittensGameState,
	event: ExplodingKittensHistoryEvent,
) {
	const text = matchText[language];
	const play = event.play;
	const titles = cardText[language].cards;
	const ko = language === "ko";
	const actor = game.seats.find(
		(seat) => seat.userId === (event.actorId ?? play?.actorId),
	);
	const target = game.seats.find(
		(seat) => seat.userId === (event.targetId ?? play?.targetId),
	);
	const player = (name?: string) => (
		<span className="font-semibold text-focus-blue">{name}</span>
	);
	const subject = ko ? (
		<>{player(actor?.displayName)} 님이</>
	) : (
		player(actor?.displayName)
	);
	const other = player(target?.displayName);
	const action = (label: string) => <strong>{label}</strong>;
	const privateCard =
		event.type === "transfer" || event.type === "draw"
			? privateEventCard(game, event.id)
			: undefined;
	const shownCard = event.card ?? privateCard;
	const cards = play?.cards ?? event.cards ?? (shownCard ? [shownCard] : []);
	const effect = play && playName(language, play);
	const wanted = play?.wanted && titles[play.wanted];
	let sentence;
	switch (event.type) {
		case "deal":
		case "turn":
			sentence = ko ? (
				<>
					{player(actor?.displayName)} 님의 <strong>차례</strong>
				</>
			) : (
				<>
					{player(actor?.displayName)}’s <strong>turn</strong>
				</>
			);
			break;
		case "play":
			sentence = ko ? (
				<>
					{subject} {target && <>{other}에게 </>}
					{wanted && <>{wanted} 카드를 요청하는 </>}
					{action(
						`${effect}${play && ["pair", "triple", "retrieve"].includes(play.kind) ? " 조합을" : " 카드를"} 사용함`,
					)}
				</>
			) : (
				<>
					{subject} <strong>used {effect}</strong>
					{target && <> on {other}</>}
					{wanted && <> and asked for {action(wanted)}</>}.
				</>
			);
			break;
		case "nope":
		case "yup": {
			const name = event.type === "nope" ? titles.nope : cardText[language].yup;
			const original = game.history.find(
				(item) => item.id === event.playId,
			)?.play;
			const previous = game.history.find(
				(item) => item.id === event.reactionTo,
			);
			const against =
				previous?.type === "nope"
					? titles.nope
					: previous?.type === "yup"
						? cardText[language].yup
						: original && playName(language, original);
			sentence = ko ? (
				<>
					{subject} {action(`${name} 카드를 냄`)}
				</>
			) : (
				<>
					{subject} <strong>played {name}</strong>.
				</>
			);
			if (against)
				sentence = (
					<>
						{sentence}{" "}
						<span>
							{event.type === "nope"
								? text.blocks(against)
								: text.counters(against)}
						</span>
					</>
				);
			break;
		}
		case "canceled":
			sentence = ko ? (
				<>
					{player(actor?.displayName)} 님의 {effect} {action("효과가 막힘")}
				</>
			) : (
				<>
					{player(actor?.displayName)}’s {effect} <strong>was stopped</strong>.
				</>
			);
			break;
		case "draw": {
			const bottom = event.source === "bottom";
			const name = privateCard && titles[privateCard.kind];
			sentence = name ? (
				ko ? (
					<>
						{bottom && "더미 맨 아래에서 "}
						{action(`${name} 카드`)}를 뽑았습니다.
					</>
				) : (
					<>
						You drew {action(name)}
						{bottom && " from the bottom of the deck"}.
					</>
				)
			) : (
				<>
					{subject}{" "}
					{action(
						ko
							? bottom
								? "더미 맨 아래에서 카드를 뽑음"
								: "카드를 뽑음"
							: bottom
								? "drew a card from the bottom of the deck"
								: "drew a card",
					)}
					{!ko && "."}
				</>
			);
			break;
		}
		case "attack":
			sentence = ko ? (
				<>
					{other} 님이 {action(`차례를 ${event.owed}번 진행하게 됨`)}
				</>
			) : (
				<>
					{other} <strong>must take {event.owed} turns</strong>.
				</>
			);
			break;
		case "transfer": {
			const card = privateCard && titles[privateCard.kind];
			sentence = ko ? (
				<>
					{subject} {other}에게서{" "}
					{action(
						event.transferred
							? `${card ? `${card} 카드` : "카드"}를 가져옴`
							: "카드를 가져오지 못함",
					)}
				</>
			) : (
				<>
					{subject}{" "}
					{action(
						event.transferred
							? card
								? `took the ${card} card`
								: "took a card"
							: "didn’t take a card",
					)}{" "}
					from {other}.
				</>
			);
			break;
		}
		case "retrieve": {
			const card = event.card && titles[event.card.kind];
			sentence = ko ? (
				<>
					{subject} 버린 카드 더미에서 {action(`${card} 카드를 가져옴`)}
				</>
			) : (
				<>
					{subject} {action(`took ${card}`)} from the discard pile.
				</>
			);
			break;
		}
		case "explode":
			sentence = (
				<>
					{subject} {action(`${text.events.explode}!`)}
				</>
			);
			break;
		case "finish":
			sentence = actor ? (
				<>
					{subject} {action(ko ? "승리함" : "won the game.")}
				</>
			) : (
				action(text.ended)
			);
			break;
		default:
			sentence = (
				<>
					{subject} {action(text.events[event.type])}
					{!ko && "."}
				</>
			);
	}
	return { actor: event.type === "attack" ? target : actor, sentence, cards };
}

export function matchProgress(
	language: Language,
	game: ExplodingKittensGameState,
) {
	const text = matchText[language];
	const actor = game.seats.find((seat) => seat.userId === game.activePlayerId);
	const phase = game.feedback
		? game.feedback.beat === "deal"
			? undefined
			: text.beats[game.feedback.beat]
		: text.phases[game.phase];
	return [
		actor && text.turn(actor.displayName),
		game.owedTurns > 1 && text.owed(game.owedTurns),
		game.phase !== "turn" && phase,
	]
		.filter(Boolean)
		.join(" · ");
}
