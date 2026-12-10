import type { Language } from "../../i18n/translations";
import type { CodenamesFirstTurn } from "../../../../shared/codenames-room.mjs";
import type { CardIdentity } from "./components/WordCard";

export const codenamesLobbyText = {
	en: {
		firstPlayerMode: "First turn",
		firstPlayerModeHelp: "How the starting team is chosen",
		firstTurns: {
			"red-first": { label: "Red first", description: "Red takes the first turn." },
			"blue-first": { label: "Blue first", description: "Blue takes the first turn." },
			randomized: { label: "Randomized", description: "Either team can take the first turn." },
		},
		leaveQuestion: "Leave this room?",
		errors: {
			TEAM_FULL: "That team is full.",
			NOT_HOST: "Only the host can do that.",
			NOT_A_PLAYER: "Take a seat to join a team.",
			SPECTATING_DISABLED: "Spectating is turned off.",
			TEAMS_UNASSIGNED: "Everyone needs to join a team.",
			TEAMS_INVALID: "Each team needs at least two players.",
			PLAYERS_NOT_READY: "Everyone must be connected, and guests must mark themselves ready.",
			WRONG_PASSWORD: "Incorrect room password.",
			ROOM_NOT_FOUND: "This room is no longer available.",
			ROOM_FULL: "This room is full.",
			NOT_IN_ROOM: "Your place in this room is no longer available.",
			ROOM_MEMBERSHIP_UNAVAILABLE: "If you’re in another room, leave it before joining this one.",
			INVALID_PAYLOAD: "Check the room settings and try again.",
			default: "The room request could not be completed.",
		},
	},
	ko: {
		firstPlayerMode: "선공 팀",
		firstPlayerModeHelp: "선공 팀을 정하는 방법",
		firstTurns: {
			"red-first": { label: "빨간 팀 선공", description: "빨간 팀이 먼저 시작합니다." },
			"blue-first": { label: "파란 팀 선공", description: "파란 팀이 먼저 시작합니다." },
			randomized: { label: "무작위", description: "선공 팀을 무작위로 정합니다." },
		},
		leaveQuestion: "이 방에서 나가시겠어요?",
		errors: {
			TEAM_FULL: "이 팀은 인원이 가득 찼습니다.",
			NOT_HOST: "방장만 할 수 있습니다.",
			NOT_A_PLAYER: "팀에 참가하려면 먼저 플레이어로 참가하세요.",
			SPECTATING_DISABLED: "관전이 꺼져 있습니다.",
			TEAMS_UNASSIGNED: "모든 플레이어가 팀에 참가해야 합니다.",
			TEAMS_INVALID: "각 팀에 최소 2명이 필요합니다.",
			PLAYERS_NOT_READY: "모든 플레이어가 접속하고, 방장을 제외한 플레이어는 준비를 마쳐야 합니다.",
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			ROOM_NOT_FOUND: "더 이상 이용할 수 없는 방입니다.",
			ROOM_FULL: "이 방은 인원이 가득 찼습니다.",
			NOT_IN_ROOM: "더 이상 이 방에 참가하고 있지 않습니다.",
			ROOM_MEMBERSHIP_UNAVAILABLE: "다른 방에 참가 중이라면 먼저 나가 주세요.",
			INVALID_PAYLOAD: "방 설정을 확인하고 다시 시도해 주세요.",
			default: "방 요청을 완료하지 못했습니다.",
		},
	},
} satisfies Record<Language, {
	firstPlayerMode: string;
	firstPlayerModeHelp: string;
	firstTurns: Record<CodenamesFirstTurn, { label: string; description: string }>;
	leaveQuestion: string;
	errors: Record<string, string> & { default: string };
}>;

export function codenamesRoomError(language: Language, code: string) {
	const errors: Record<string, string> = codenamesLobbyText[language].errors;
	return errors[code] ?? errors.default;
}

export const codenamesWaitingText = {
	en: {
		waitingArea: "Waiting area",
		teams: { red: "Red Team", blue: "Blue Team" },
		joinTeam: { red: "Join Red Team", blue: "Join Blue Team" },
		openSlot: "Open slot",
		waitingCount: (count: number) => `${count} ${count === 1 ? "player" : "players"} waiting to join a team`,
		allReady: "Both teams are ready",
		duetTest: "Two-player test mode is available. Join the same team to play against an automated team.",
		duetReady: "Ready for the two-player test",
		matchInProgress: "Match in progress",
		matchFinished: "Match finished",
		returnToWaitingRoom: "Return to waiting room",
		returnToWaiting: "Return to waiting",
		volunteer: "Volunteer for spymaster",
		volunteered: "Spymaster volunteer",
		gameStarted: "Game started",
		gameHistory: "Game History",
		noHistory: "No game history yet.",
	},
	ko: {
		waitingArea: "대기 중인 플레이어",
		teams: { red: "빨간 팀", blue: "파란 팀" },
		joinTeam: { red: "빨간 팀 참가", blue: "파란 팀 참가" },
		openSlot: "빈 자리",
		waitingCount: (count: number) => `${count}명이 팀 참가 대기 중`,
		allReady: "양 팀이 준비되었습니다",
		duetTest: "2인 테스트를 할 수 있습니다. 같은 팀에 참가하면 자동으로 플레이하는 상대 팀과 겨룹니다.",
		duetReady: "2인 테스트를 시작할 수 있습니다",
		matchInProgress: "게임 진행 중",
		matchFinished: "게임 종료",
		returnToWaitingRoom: "대기실로 돌아가기",
		returnToWaiting: "대기 상태로 돌아가기",
		volunteer: "팀장 지원",
		volunteered: "팀장 지원 중",
		gameStarted: "게임이 시작되었습니다",
		gameHistory: "게임 기록",
		noHistory: "아직 게임 기록이 없습니다.",
	},
};

export const codenamesText = {
	en: {
		identities: { red: "Red agent", blue: "Blue agent", bystander: "Bystander", assassin: "Assassin" },
	},
	ko: {
		identities: { red: "빨간 팀 요원", blue: "파란 팀 요원", bystander: "행인", assassin: "암살자" },
	},
} satisfies Record<Language, { identities: Record<CardIdentity, string> }>;

export const codenamesRules = {
	en: {
		intro: "Find all your team’s agents before the other team finds theirs. Your spymaster knows where they’re hiding and gives clues to help you find them. Watch out for the assassin!",
		setup: "Set up the game",
		setupText: [
			"Join Red or Blue. You’ll need 4–8 players, with at least two on each team. Volunteer if you’d like to be spymaster. Each team’s spymaster is chosen at random from its volunteers, or from the whole team if no one volunteers. Everyone else plays as an operative.",
			"You’ll see 25 word cards in a 5 × 5 grid. The room’s first-turn setting decides which team starts. The starting team has 9 agents to find and the other team has 8. The remaining cards hide 7 bystanders and 1 assassin.",
			"If you’re a spymaster, you can see who’s behind every word. If you’re an operative or spectator, you’ll learn a card’s identity when it’s revealed.",
		],
		clues: "Give a clue",
		clueText: "If you’re the spymaster, start your team’s turn with a one-word clue and a number. The number tells your operatives how many of your agents the clue points to.",
		example: "If WHALE and SHIP are both blue agents, the Blue spymaster could give “Ocean 2.”",
		spymasterView: "The spymaster’s view",
		words: [
			"WHALE", "SHIP", "WOOD", "STONE", "STORM",
			"BRIDGE", "APPLE", "MOON", "PIANO", "CROWN",
			"TOWER", "ROSE", "CLOUD", "PILOT", "GLASS",
			"MAP", "EAGLE", "SNOW", "ROBOT", "TRAIN",
			"RING", "FOREST", "NURSE", "LEMON", "CLOCK",
		],
		voting: "Vote and guess",
		voteSteps: [
			"When your spymaster gives a clue, vote for one unrevealed word. You can change your choice until you confirm it or time runs out.",
			"Once all your operatives confirm, one of the words you voted for is revealed.",
			"If you find one of your agents and have guesses left, vote again using the same clue. You can also vote for End Turn. If that option is picked, the other team goes next. You can make up to one more guess than the clue number.",
		],
		chillNote: "Chill mode has no time limit.",
		voteNote: "The more votes a word gets, the more likely it is to be picked.",
		reveals: "Reveal a card",
		outcomes: [
			"If you’re Blue, you’ve found one of your agents. Keep guessing if you have guesses left. If you’re Red, Blue is one agent closer to winning and your turn ends.",
			"If you’re Red, you’ve found one of your agents. Keep guessing if you have guesses left. If you’re Blue, Red is one agent closer to winning and your turn ends.",
			"You’ve found a bystander. Your turn ends.",
			"If you reveal the assassin, your team loses immediately.",
		],
		winning: "Win the game",
		winText: "You win as soon as all your agents are revealed, even if the other team reveals your last agent. You also win if the other team reveals the assassin.",
		tabletopRules: "Official tabletop rules",
	},
	ko: {
		intro: "상대 팀보다 먼저 우리 팀 요원을 모두 찾으세요. 요원들의 정체를 아는 팀장이 힌트를 줍니다. 암살자를 조심하세요!",
		setup: "팀 구성과 준비",
		setupText: [
			"4~8명이 빨간 팀과 파란 팀으로 나뉩니다. 각 팀에는 최소 2명이 필요합니다. 팀장을 맡고 싶다면 지원하세요. 각 팀의 팀장은 지원자 중 무작위로 정해지며, 지원자가 없으면 팀 전체에서 한 명을 뽑습니다. 나머지는 팀원으로 플레이합니다.",
			"보드에는 단어 카드 25장이 5 × 5로 놓여 있습니다. 방 설정에 따라 선공 팀이 정해집니다. 선공 팀은 요원 9명, 상대 팀은 요원 8명을 찾아야 합니다. 나머지 카드에는 행인 7명과 암살자 1명이 숨어 있습니다.",
			"팀장은 모든 단어 카드의 정체를 볼 수 있습니다. 팀원과 관전자는 카드가 공개될 때 정체를 알 수 있습니다.",
		],
		clues: "힌트 주기",
		clueText: "우리 팀 차례가 되면 팀장은 아군 요원을 떠올릴 수 있는 단어 하나와 그 단어가 가리키는 요원 수를 말합니다.",
		example: "고래와 배가 모두 파란 팀 요원이라면 파란 팀장은 ‘바다 2’라는 힌트를 줄 수 있습니다.",
		spymasterView: "팀장에게 보이는 카드",
		words: [
			"고래", "배", "나무", "돌", "폭풍",
			"다리", "사과", "달", "피아노", "왕관",
			"탑", "장미", "구름", "조종사", "유리",
			"지도", "독수리", "눈", "로봇", "기차",
			"반지", "숲", "간호사", "레몬", "시계",
		],
		voting: "투표하고 추측하기",
		voteSteps: [
			"우리 팀장이 힌트를 주면 아직 공개되지 않은 단어 하나에 투표하세요. 선택을 확정하거나 제한 시간이 끝나기 전까지는 선택을 바꿀 수 있습니다.",
			"우리 팀원 모두가 선택을 확정하면 표를 받은 단어 중 하나가 공개됩니다.",
			"아군 요원을 찾고 추측 기회가 남았다면 같은 힌트로 다시 투표하세요. 턴 종료에도 투표할 수 있습니다. 턴 종료가 선택되면 상대 팀 차례가 됩니다. 한 차례에 힌트 숫자보다 한 번 더 추측할 수 있습니다.",
		],
		chillNote: "여유 모드에는 시간 제한이 없습니다.",
		voteNote: "표를 많이 받은 단어일수록 선택될 확률이 높습니다.",
		reveals: "카드 공개하기",
		outcomes: [
			"파란 팀이라면 아군 요원 한 명을 찾았습니다. 추측 기회가 남았다면 계속할 수 있습니다. 빨간 팀이라면 상대 팀이 승리에 한 걸음 가까워지고 우리 차례는 끝납니다.",
			"빨간 팀이라면 아군 요원 한 명을 찾았습니다. 추측 기회가 남았다면 계속할 수 있습니다. 파란 팀이라면 상대 팀이 승리에 한 걸음 가까워지고 우리 차례는 끝납니다.",
			"행인을 공개하면 우리 차례가 끝납니다.",
			"암살자를 공개하면 우리 팀이 즉시 패배합니다.",
		],
		winning: "승리 조건",
		winText: "우리 팀 요원이 모두 공개되면 승리합니다. 상대 팀이 우리 팀의 마지막 요원을 공개해도 마찬가지입니다. 상대 팀이 암살자를 공개해도 승리합니다.",
		tabletopRules: "보드게임 공식 규칙",
	},
};
