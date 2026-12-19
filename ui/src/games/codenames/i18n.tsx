import type { ReactNode } from "react";
import type { Language } from "../../i18n/translations";
import type { CodenamesEndReason } from "../../../../shared/codenames-game.mjs";
import type { MatchOutcome } from "../../../../shared/match-history";
import { formatMatchOutcome } from "../../i18n/formatMatchOutcome";
import {
	CODENAMES_WORD_LANGUAGES,
	CODENAMES_TIME_SECONDS,
	type CodenamesFirstTurn,
} from "../../../../shared/codenames-room.mjs";
import type { CardIdentity } from "./components/WordCard";

export const codenamesWordLanguageNames = { en: "English", ko: "한국어" };
export const codenamesWordListOptions = CODENAMES_WORD_LANGUAGES.map(
	(value) => ({ value, label: codenamesWordLanguageNames[value] }),
);

export const codenamesPaceHelp = {
	en: {
		label: "Time limits by pace",
		descriptions: {
			chill: "No time limit",
			timed: `${CODENAMES_TIME_SECONDS.preparation} seconds to prepare, ${CODENAMES_TIME_SECONDS['clue-giving']} seconds to give a clue, and ${CODENAMES_TIME_SECONDS.voting} seconds for each guess.`,
		},
	},
	ko: {
		label: "진행 속도별 시간 제한",
		descriptions: {
			chill: "시간 제한 없음",
			timed: `준비 ${CODENAMES_TIME_SECONDS.preparation}초, 힌트 ${CODENAMES_TIME_SECONDS['clue-giving']}초, 추측마다 ${CODENAMES_TIME_SECONDS.voting}초입니다.`,
		},
	},
};

export const codenamesMatchText = {
	en: {
		winsAsSpymaster: "Wins as spymaster",
		winsAsOperative: "Wins as operative",
		win: "Victory",
		loss: "Defeat",
		endedEarly: "Ended early",
		scoreUnavailable: "Remaining agents unavailable",
		endEarlyQuestion:
			"End the game early? If every player agrees, the match ends without a winner.",
		endEarlyPassed: "The vote passed. The match ended early.",
	},
	ko: {
		winsAsSpymaster: "팀장으로 승리",
		winsAsOperative: "팀원으로 승리",
		win: "승리",
		loss: "패배",
		endedEarly: "조기 종료",
		scoreUnavailable: "남은 요원 수를 확인할 수 없습니다",
		endEarlyQuestion:
			"게임을 조기 종료할까요? 모든 플레이어가 동의하면 승자 없이 게임이 끝납니다.",
		endEarlyPassed: "투표가 가결되어 게임이 조기 종료되었습니다.",
	},
};

export function codenamesMatchOutcome(
	outcome: MatchOutcome,
	language: Language,
	reason?: CodenamesEndReason,
) {
	const labels = codenamesMatchText[language];
	if (reason === "aborted") return labels.endedEarly;
	if (outcome.rank === 1) return labels.win;
	if (outcome.rank === 2) return labels.loss;
	return formatMatchOutcome(outcome, language);
}

export const codenamesLobbyText = {
	en: {
		firstPlayerMode: "First turn",
		wordList: "Word list",
		spectatorRoles: "Allow spectators to see hidden agents",
		firstPlayerModeHelp: "How the starting team is chosen",
		firstTurns: {
			"red-first": {
				label: "Red first",
				description: "Red takes the first turn.",
			},
			"blue-first": {
				label: "Blue first",
				description: "Blue takes the first turn.",
			},
			randomized: {
				label: "Randomized",
				description: "Either team can take the first turn.",
			},
		},
		leaveQuestion: "Leave this room?",
		errors: {
			TEAM_FULL: "That team is full.",
			NOT_HOST: "Only the host can do that.",
			NOT_A_PLAYER: "Take a seat to join a team.",
			SPECTATING_DISABLED: "Spectating is turned off.",
			TEAMS_UNASSIGNED: "Everyone needs to join a team.",
			TEAMS_INVALID: "Each team needs at least two players.",
			PLAYERS_NOT_READY:
				"Everyone must be connected, and guests must mark themselves ready.",
			WAITING_FOR_RETURNS:
				"Wait for the remaining players to return from the results screen.",
			WRONG_PASSWORD: "Incorrect room password.",
			ROOM_NOT_FOUND: "This room is no longer available.",
			ROOM_FULL: "This room is full.",
			NOT_IN_ROOM: "Your place in this room is no longer available.",
			ROOM_MEMBERSHIP_UNAVAILABLE:
				"If you’re in another room, leave it before joining this one.",
			INVALID_PAYLOAD: "Check the room settings and try again.",
			INVALID_CLUE: "Check the clue word and number and try again.",
			STALE_ROUND: "That voting round has ended.",
			TIME_EXPIRED: "Time is up.",
			VOTE_LOCKED: "Your choice is already confirmed.",
			default: "The room request could not be completed.",
		},
	},
	ko: {
		firstPlayerMode: "선공 팀",
		wordList: "단어 목록",
		spectatorRoles: "관전자가 숨겨진 요원의 정체를 볼 수 있도록 허용",
		firstPlayerModeHelp: "선공 팀을 정하는 방법",
		firstTurns: {
			"red-first": {
				label: "빨간 팀 선공",
				description: "빨간 팀이 먼저 시작합니다.",
			},
			"blue-first": {
				label: "파란 팀 선공",
				description: "파란 팀이 먼저 시작합니다.",
			},
			randomized: {
				label: "무작위",
				description: "선공 팀을 무작위로 정합니다.",
			},
		},
		leaveQuestion: "이 방에서 나가시겠어요?",
		errors: {
			TEAM_FULL: "이 팀은 인원이 가득 찼습니다.",
			NOT_HOST: "방장만 할 수 있습니다.",
			NOT_A_PLAYER: "팀에 참가하려면 먼저 플레이어로 참가하세요.",
			SPECTATING_DISABLED: "관전이 꺼져 있습니다.",
			TEAMS_UNASSIGNED: "모든 플레이어가 팀에 참가해야 합니다.",
			TEAMS_INVALID: "각 팀에 최소 2명이 필요합니다.",
			PLAYERS_NOT_READY:
				"모든 플레이어가 접속하고, 방장을 제외한 플레이어는 준비를 마쳐야 합니다.",
			WAITING_FOR_RETURNS:
				"나머지 플레이어가 결과 화면에서 돌아오기를 기다려 주세요.",
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			ROOM_NOT_FOUND: "더 이상 이용할 수 없는 방입니다.",
			ROOM_FULL: "이 방은 인원이 가득 찼습니다.",
			NOT_IN_ROOM: "더 이상 이 방에 참가하고 있지 않습니다.",
			ROOM_MEMBERSHIP_UNAVAILABLE: "다른 방에 참가 중이라면 먼저 나가 주세요.",
			INVALID_PAYLOAD: "방 설정을 확인하고 다시 시도해 주세요.",
			INVALID_CLUE: "힌트 단어와 숫자를 확인하고 다시 시도해 주세요.",
			STALE_ROUND: "해당 투표가 이미 끝났습니다.",
			TIME_EXPIRED: "시간이 초과되었습니다.",
			VOTE_LOCKED: "이미 선택을 확정했습니다.",
			default: "방 요청을 완료하지 못했습니다.",
		},
	},
} satisfies Record<
	Language,
	{
		firstPlayerMode: string;
		wordList: string;
		spectatorRoles: string;
		firstPlayerModeHelp: string;
		firstTurns: Record<
			CodenamesFirstTurn,
			{ label: string; description: string }
		>;
		leaveQuestion: string;
		errors: Record<string, string> & { default: string };
	}
>;

export function codenamesRoomError(language: Language, code: string) {
	const errors: Record<string, string> = codenamesLobbyText[language].errors;
	return errors[code] ?? errors.default;
}

export const codenamesWaitingText = {
	en: {
		waitingArea: "Waiting area",
		teams: { red: "Red Team", blue: "Blue Team" },
		firstTurnBadge: "First turn",
		joinTeam: { red: "Join Red Team", blue: "Join Blue Team" },
		joinRandomTeam: "Join Random Team",
		openSlot: "Open slot",
		waitingCount: (count: number) =>
			`${count} ${count === 1 ? "player" : "players"} in the waiting area`,
		allReady: "Both teams are ready",
		duetTest:
			"Two-player test mode is available. Join the same team to play against an automated team.",
		duetReady: "Ready for the two-player test",
		matchInProgress: "Match in progress",
		matchFinished: "Match finished",
		returnToWaitingRoom: "Return to waiting room",
		returnToWaiting: "Return to waiting",
		volunteer: "Volunteer for spymaster",
		volunteered: "Spymaster volunteer",
		reviewingMatch: "Reviewing the last match",
		volunteerHint: (icon: ReactNode) => (
			<>Join a team, then click {icon} next to your name.</>
		),
		spymasterSelection:
			"At the start of the match, each team’s spymaster is picked at random from its volunteers. If nobody volunteers, the game picks someone from the whole team.",
		gameStarted: "Game started",
		gameHistory: "Game History",
		spymasterChat: "Spymaster chat",
		spymasterChatVisibility: "Visible to spymasters only",
		spectatorChatReadOnly: "Spectators can read chat during the match and send messages once it ends.",
		spymasterRoomChatReadOnly:
			"Room chat is read-only for spymasters during the game.",
		noHistory: "No game history yet.",
	},
	ko: {
		waitingArea: "대기 중인 플레이어",
		teams: { red: "빨간 팀", blue: "파란 팀" },
		firstTurnBadge: "선공",
		joinTeam: { red: "빨간 팀 참가", blue: "파란 팀 참가" },
		joinRandomTeam: "무작위 팀 참가",
		openSlot: "빈 자리",
		waitingCount: (count: number) => `대기 중인 플레이어 ${count}명`,
		allReady: "양 팀이 준비되었습니다",
		duetTest:
			"2인 테스트를 할 수 있습니다. 같은 팀에 참가하면 자동으로 플레이하는 상대 팀과 겨룹니다.",
		duetReady: "2인 테스트를 시작할 수 있습니다",
		matchInProgress: "게임 진행 중",
		matchFinished: "게임 종료",
		returnToWaitingRoom: "대기실로 돌아가기",
		returnToWaiting: "대기 상태로 돌아가기",
		volunteer: "팀장 지원",
		volunteered: "팀장 지원 중",
		reviewingMatch: "지난 경기 결과를 보는 중",
		volunteerHint: (icon: ReactNode) => (
			<>팀에 참가한 뒤 내 이름 옆의 {icon} 버튼을 눌러 주세요.</>
		),
		spymasterSelection:
			"게임을 시작하면 팀마다 지원자 중 한 명을 무작위로 팀장으로 뽑습니다. 지원자가 없으면 팀원 전체에서 한 명을 뽑습니다.",
		gameStarted: "게임이 시작되었습니다",
		gameHistory: "게임 기록",
		spymasterChat: "팀장 채팅",
		spymasterChatVisibility: "팀장만 볼 수 있습니다",
		spectatorChatReadOnly: "관전자는 게임 중 채팅을 읽을 수 있으며, 게임이 끝나면 메시지를 보낼 수 있습니다.",
		spymasterRoomChatReadOnly:
			"게임 중 팀장은 방 채팅을 읽기만 할 수 있습니다.",
		noHistory: "아직 게임 기록이 없습니다.",
	},
};

export const codenamesPlayText = {
	en: {
		board: "Word board",
		showWords: "Show words",
		spymaster: "Spymaster",
		operative: "Operative",
		turn: (team: string) => `${team}’s turn`,
		preparation: "Preparation",
		prepareClues: "Use this time to prepare your clues.",
		goesFirst: (team: string) => `${team} goes first.`,
		noClue: "Empty clue word",
		noVotes: "No votes cast",
		remaining: (count: number) => `${count} agents left`,
		teamColor: { red: "Red", blue: "Blue" },
		guesses: (count: number) =>
			`${count} ${count === 1 ? "guess" : "guesses"} left`,
		clueWord: "Clue word",
		clueNumber: "Clue number",
		clueHint: "Use up to 20 English letters or 8 Korean letters.",
		giveClue: "Give Clue",
		waitClue: "Waiting for the spymaster’s clue.",
		selectWord: "Choose a word and confirm your vote.",
		selectedWord: (word: string) => `Selected: ${word}`,
		unrevealed: "Identity unrevealed",
		cardVotes: "Players who chose this word",
		waitVotes: "Waiting for the operatives to confirm.",
		"end-turn": "End Turn",
		confirm: "Confirm Choice",
		confirmed: "Confirmed",
		unconfirmed: "Not confirmed",
		automated: "The automated team is taking its turn.",
		automatedTeam: "Automated team",
		gameSound: "Game sounds",
		aboutToReveal: (word: string) => `Revealing ${word}…`,
		revealOutcome: (word: string, identity: string, correct: boolean) =>
			`${word} is ${identity}${correct ? "!" : "..."}`,
		winner: (team: string) => `${team} wins!`,
		allAgents: "All of the winning team’s agents were found.",
		assassin: (team: string) => `${team} revealed the assassin.`,
		forfeit: "A player left the match.",
		aborted: "The match ended early.",
		voteResult: (choice: string) => `Vote result · ${choice}`,
	},
	ko: {
		board: "단어 보드",
		showWords: "단어 보기",
		spymaster: "팀장",
		operative: "팀원",
		turn: (team: string) => `${team} 차례`,
		preparation: "준비단계",
		prepareClues: "이 시간 동안 힌트를 준비하세요.",
		goesFirst: (team: string) => `${team}이 먼저 시작합니다.`,
		noClue: "힌트 단어 없음",
		noVotes: "투표 없음",
		remaining: (count: number) => `남은 요원 ${count}명`,
		teamColor: { red: "빨강", blue: "파랑" },
		guesses: (count: number) => `남은 추측 ${count}회`,
		clueWord: "힌트 단어",
		clueNumber: "힌트 숫자",
		clueHint: "영문은 20자, 한글은 8자까지 입력할 수 있습니다.",
		giveClue: "힌트 주기",
		waitClue: "팀장의 힌트를 기다리는 중입니다.",
		selectWord: "단어를 고르고 투표를 확정하세요.",
		selectedWord: (word: string) => `선택한 단어: ${word}`,
		unrevealed: "정체 미공개",
		cardVotes: "이 단어를 고른 플레이어",
		waitVotes: "팀원들의 투표 확정을 기다리는 중입니다.",
		"end-turn": "턴 종료",
		confirm: "선택 확정",
		confirmed: "확정",
		unconfirmed: "미확정",
		automated: "자동 플레이 팀이 추측하는 중입니다.",
		automatedTeam: "자동 플레이 팀",
		gameSound: "게임 효과음",
		aboutToReveal: (word: string) => `‘${word}’ 카드 공개 중…`,
		revealOutcome: (word: string, identity: string, correct: boolean) =>
			`‘${word}’ 카드의 정체는 ${identity}${correct ? "!" : "..."}`,
		winner: (team: string) => `${team} 승리!`,
		allAgents: "승리한 팀의 요원이 모두 공개되었습니다.",
		assassin: (team: string) => `${team}이 암살자를 공개했습니다.`,
		forfeit: "플레이어가 게임을 떠났습니다.",
		aborted: "게임이 조기 종료되었습니다.",
		voteResult: (choice: string) => `투표 결과 · ${choice}`,
	},
};

export const codenamesText = {
	en: {
		identities: {
			red: "Red Agent",
			blue: "Blue Agent",
			bystander: "Bystander",
			assassin: "Assassin",
		},
	},
	ko: {
		identities: {
			red: "빨간 팀 요원",
			blue: "파란 팀 요원",
			bystander: "행인",
			assassin: "암살자",
		},
	},
} satisfies Record<Language, { identities: Record<CardIdentity, string> }>;

export const codenamesRules = {
	en: {
		intro:
			"Find all your team’s agents before the other team finds theirs. Your spymaster knows where they’re hiding and gives clues to help you find them. Watch out for the assassin!",
		setup: "Set up the game",
		setupText: [
			"Join Red or Blue. You’ll need 4–8 players, with at least two on each team. Volunteer if you’d like to be spymaster. Each team’s spymaster is chosen at random from its volunteers, or from the whole team if no one volunteers. Everyone else plays as an operative.",
			"You’ll see 25 word cards in a 5 × 5 grid. The room’s first-turn setting decides which team starts. The starting team has 9 agents to find and the other team has 8. The remaining cards hide 7 bystanders and 1 assassin.",
			"Spymasters can see who’s behind every word. Operatives learn each card’s identity when it’s revealed. The host can allow spectators to see all identities during the match.",
		],
		clues: "Give a clue",
		clueText:
			"If you’re the spymaster, start your team’s turn with a one-word clue and a number. The number tells your operatives how many of your agents the clue points to.",
		example:
			"If WHALE and SHIP are both blue agents, the Blue spymaster could give “Ocean 2.”",
		spymasterView: "The spymaster’s view",
		operativeView: "The operative’s view",
		words: [
			"WHALE",
			"SHIP",
			"WOOD",
			"STONE",
			"STORM",
			"BRIDGE",
			"APPLE",
			"MOON",
			"PIANO",
			"CROWN",
			"TOWER",
			"ROSE",
			"CLOUD",
			"PILOT",
			"GLASS",
			"MAP",
			"EAGLE",
			"SNOW",
			"ROBOT",
			"TRAIN",
			"RING",
			"FOREST",
			"NURSE",
			"LEMON",
			"CLOCK",
		],
		voting: "Vote and guess",
		voteSteps: [
			"When your spymaster gives a clue, vote for one unrevealed word. You can change your choice until you confirm it or time runs out.",
			"Once all your operatives confirm, the choice with the most votes wins.",
			"If you find one of your agents and have guesses left, vote for another word using the same clue, or choose End Turn in that vote. You can make up to one more guess than the clue number.",
		],
		chillNote: "Chill mode has no time limit.",
		voteNote:
			"If options tie for the most votes, one of those options is chosen at random.",
		reveals: "Reveal a card",
		outcomes: [
			"If you’re Blue, you’ve found one of your agents. Keep guessing if you have guesses left. If you’re Red, Blue is one agent closer to winning and your turn ends.",
			"If you’re Red, you’ve found one of your agents. Keep guessing if you have guesses left. If you’re Blue, Red is one agent closer to winning and your turn ends.",
			"You’ve found a bystander. Your turn ends.",
			"If you reveal the assassin, your team loses immediately.",
		],
		winning: "Win the game",
		winText:
			"You win as soon as all your agents are revealed, even if the other team reveals your last agent. You also win if the other team reveals the assassin.",
		tabletopRules: "Official tabletop rules",
	},
	ko: {
		intro:
			"상대 팀보다 먼저 우리 팀 요원을 모두 찾으세요. 요원들의 정체를 아는 팀장이 힌트를 줍니다. 암살자를 조심하세요!",
		setup: "팀 구성과 준비",
		setupText: [
			"4~8명이 빨간 팀과 파란 팀으로 나뉩니다. 각 팀에는 최소 2명이 필요합니다. 팀장을 맡고 싶다면 지원하세요. 각 팀의 팀장은 지원자 중 무작위로 정해지며, 지원자가 없으면 팀 전체에서 한 명을 뽑습니다. 나머지는 팀원으로 플레이합니다.",
			"보드에는 단어 카드 25장이 5 × 5로 놓여 있습니다. 방 설정에 따라 선공 팀이 정해집니다. 선공 팀은 요원 9명, 상대 팀은 요원 8명을 찾아야 합니다. 나머지 카드에는 행인 7명과 암살자 1명이 숨어 있습니다.",
			"팀장은 모든 단어 카드의 정체를 볼 수 있습니다. 팀원은 카드가 공개될 때 정체를 알 수 있습니다. 방장은 관전자가 게임 중 모든 카드의 정체를 볼 수 있도록 허용할 수 있습니다.",
		],
		clues: "힌트 주기",
		clueText:
			"우리 팀 차례가 되면 팀장은 아군 요원을 떠올릴 수 있는 단어 하나와 그 단어가 가리키는 요원 수를 말합니다.",
		example:
			"고래와 배가 모두 파란 팀 요원이라면 파란 팀장은 ‘바다 2’라는 힌트를 줄 수 있습니다.",
		spymasterView: "팀장에게 보이는 카드",
		operativeView: "팀원에게 보이는 카드",
		words: [
			"고래",
			"배",
			"나무",
			"돌",
			"폭풍",
			"다리",
			"사과",
			"달",
			"피아노",
			"왕관",
			"탑",
			"장미",
			"구름",
			"조종사",
			"유리",
			"지도",
			"독수리",
			"눈",
			"로봇",
			"기차",
			"반지",
			"숲",
			"간호사",
			"레몬",
			"시계",
		],
		voting: "투표하고 추측하기",
		voteSteps: [
			"우리 팀장이 힌트를 주면 아직 공개되지 않은 단어 하나에 투표하세요. 선택을 확정하거나 제한 시간이 끝나기 전까지는 선택을 바꿀 수 있습니다.",
			"팀원 모두가 선택을 확정하면 가장 많은 표를 받은 선택이 적용됩니다.",
			"아군 요원을 찾고 추측 기회가 남았다면 같은 힌트로 다른 단어에 투표하거나, 같은 투표에서 턴 종료를 선택하세요. 한 차례에 힌트 숫자보다 한 번 더 추측할 수 있습니다.",
		],
		chillNote: "여유 모드에는 시간 제한이 없습니다.",
		voteNote:
			"가장 많은 표를 받은 선택이 여러 개라면 그중 하나를 무작위로 정합니다.",
		reveals: "카드 공개하기",
		outcomes: [
			"파란 팀이라면 아군 요원 한 명을 찾았습니다. 추측 기회가 남았다면 계속할 수 있습니다. 빨간 팀이라면 상대 팀이 승리에 한 걸음 가까워지고 우리 차례는 끝납니다.",
			"빨간 팀이라면 아군 요원 한 명을 찾았습니다. 추측 기회가 남았다면 계속할 수 있습니다. 파란 팀이라면 상대 팀이 승리에 한 걸음 가까워지고 우리 차례는 끝납니다.",
			"행인을 공개하면 우리 차례가 끝납니다.",
			"암살자를 공개하면 우리 팀이 즉시 패배합니다.",
		],
		winning: "승리 조건",
		winText:
			"우리 팀 요원이 모두 공개되면 승리합니다. 상대 팀이 우리 팀의 마지막 요원을 공개해도 마찬가지입니다. 상대 팀이 암살자를 공개해도 승리합니다.",
		tabletopRules: "보드게임 공식 규칙",
	},
};
