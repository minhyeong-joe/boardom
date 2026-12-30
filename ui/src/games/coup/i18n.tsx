import { COUP_FIRST_PLAYER_MODES } from "../../../../shared/coup-room.mjs";
import type { ReactNode } from "react";
import type { CoupHistoryEvent } from "../../../../shared/coup-game.mjs";
import type { Language } from "../../i18n/translations";
import { coupTurnActions, type CoupRole, type CoupTurnAction } from "./pieces";

type CoupText = {
	roles: Record<CoupRole, string>;
	abilities: Record<CoupRole, string>;
	actions: Record<CoupTurnAction, string>;
	generalActionHelp: Record<"income" | "foreign-aid" | "coup", string>;
	actionPanel: string;
	table: string;
	playerSeats: string;
	faceDown: string;
	revealed: string;
	shownProof: string;
	revealedRole: (role: string) => string;
	coins: (count: number) => string;
	court: string;
	courtCards: (count: number) => string;
	treasury: string;
	you: string;
	turn: string;
	target: string;
	responding: string;
	eliminated: string;
	challenge: string;
	block: string;
	blockAs: (role: string) => string;
	pass: string;
	waiting: string;
	stealAmount: string;
};

export const coupText = {
	en: {
		roles: {
			duke: "Duke",
			assassin: "Assassin",
			captain: "Captain",
			ambassador: "Ambassador",
			contessa: "Contessa",
		},
		abilities: {
			duke: "Take 3 coins as Tax. Can block Foreign Aid.",
			assassin:
				"Pay 3 coins to attempt to make another player lose 1 influence.",
			captain:
				"Steal up to 2 coins from another player. Can block Steal against you.",
			ambassador:
				"Draw 2 Court cards and return 2 after choosing what to keep. Can block Steal against you.",
			contessa: "Can block Assassinate against you.",
		},
		actions: {
			income: "Income",
			"foreign-aid": "Foreign Aid",
			coup: "Coup",
			tax: "Tax",
			assassinate: "Assassinate",
			steal: "Steal",
			exchange: "Exchange",
		},
		generalActionHelp: {
			income: "Take 1 coin from the Treasury.",
			"foreign-aid": "Take 2 coins from the Treasury. A Duke can block it.",
			coup: "Pay 7 coins to make another player lose 1 influence.",
		},
		actionPanel: "Actions",
		table: "Coup table",
		playerSeats: "Player seats",
		faceDown: "Face-down influence",
		revealed: "Revealed",
		shownProof: "Proved",
		revealedRole: (role) => `${role}, revealed influence`,
		coins: (count) => `${count} ${count === 1 ? "coin" : "coins"}`,
		court: "Court deck",
		courtCards: (count) => `${count} ${count === 1 ? "card" : "cards"}`,
		treasury: "Treasury",
		you: "You",
		turn: "Current turn",
		target: "Target",
		responding: "Responding",
		eliminated: "Eliminated",
		challenge: "Challenge",
		block: "Block",
		blockAs: (role) => `Block as ${role}`,
		pass: "Pass",
		waiting: "Waiting for other players",
		stealAmount: "Up to +2",
	},
	ko: {
		roles: {
			duke: "공작",
			assassin: "암살자",
			captain: "사령관",
			ambassador: "대사",
			contessa: "백작부인",
		},
		abilities: {
			duke: "세금 징수로 동전 3개를 받습니다. 해외 원조를 방해할 수 있습니다.",
			assassin:
				"동전 3개를 내고 다른 플레이어의 영향력 1개를 제거하려고 시도합니다.",
			captain:
				"다른 플레이어의 동전을 최대 2개 가져옵니다. 자신을 대상으로 한 강탈을 방해할 수 있습니다.",
			ambassador:
				"궁정 덱에서 카드 2장을 뽑고, 보유할 카드를 정한 뒤 2장을 돌려줍니다. 자신을 대상으로 한 강탈을 방해할 수 있습니다.",
			contessa: "자신을 대상으로 한 암살을 방어할 수 있습니다.",
		},
		actions: {
			income: "수입",
			"foreign-aid": "해외 원조",
			coup: "쿠데타",
			tax: "세금 징수",
			assassinate: "암살",
			steal: "강탈",
			exchange: "교환",
		},
		generalActionHelp: {
			income: "국고에서 동전 1개를 받습니다.",
			"foreign-aid": "국고에서 동전 2개를 받습니다. 공작이 방해할 수 있습니다.",
			coup: "동전 7개를 내고 다른 플레이어의 영향력 1개를 제거합니다.",
		},
		actionPanel: "행동",
		table: "쿠 게임판",
		playerSeats: "플레이어 좌석",
		faceDown: "뒤집힌 영향력 카드",
		revealed: "공개",
		shownProof: "증명",
		revealedRole: (role) => `${role}, 공개된 영향력 카드`,
		coins: (count) => `동전 ${count}개`,
		court: "궁정 덱",
		courtCards: (count) => `카드 ${count}장`,
		treasury: "국고",
		you: "나",
		turn: "현재 차례",
		target: "대상",
		responding: "응답 중",
		eliminated: "탈락",
		challenge: "도전",
		block: "방해",
		blockAs: (role) => `방해 · ${role}`,
		pass: "넘기기",
		waiting: "다른 플레이어를 기다리는 중",
		stealAmount: "최대 +2",
	},
} satisfies Record<Language, CoupText>;

export const coupRoomText = {
	en: {
		firstPlayerMode: "First player",
		firstPlayerModeHelp: "How the first player is chosen",
		spectatorChatReadOnly:
			"Spectators can read chat during the match and send messages once it ends.",
		firstPlayer: {
			rotating: {
				label: "Rotating",
				description: "The starting seat advances by one each game.",
			},
			randomized: {
				label: "Random",
				description: "A player is picked at random to go first each game.",
			},
		},
		paceHelp: {
			label: "Time limits by pace",
			descriptions: {
				slow: "45 seconds to choose an action, 12 to respond, and 20 to make a private choice.",
				fast: "25 seconds to choose an action, 7 to respond, and 10 to make a private choice.",
			},
		},
		errors: {
			INVALID_PAYLOAD: "Check the room settings and try again.",
			WRONG_PASSWORD: "The room password is incorrect.",
			ROOM_NOT_FOUND: "This room is no longer available.",
			ROOM_FULL: "The room is full.",
			SPECTATING_DISABLED: "This room does not allow spectators.",
			default: "Could not complete the room request. Please try again.",
		},
	},
	ko: {
		firstPlayerMode: "선 플레이어",
		firstPlayerModeHelp: "선 플레이어를 정하는 방식",
		spectatorChatReadOnly:
			"관전자는 게임 중 채팅을 읽을 수 있으며, 게임이 끝나면 메시지를 보낼 수 있습니다.",
		firstPlayer: {
			rotating: {
				label: "순서대로",
				description: "새 게임마다 시작 자리가 한 칸씩 이동합니다.",
			},
			randomized: {
				label: "무작위",
				description: "새 게임마다 시작할 플레이어를 무작위로 정합니다.",
			},
		},
		paceHelp: {
			label: "진행 속도별 제한 시간",
			descriptions: {
				slow: "행동 선택 45초, 응답 12초, 비공개 선택 20초입니다.",
				fast: "행동 선택 25초, 응답 7초, 비공개 선택 10초입니다.",
			},
		},
		errors: {
			INVALID_PAYLOAD: "방 설정을 확인하고 다시 시도해 주세요.",
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			ROOM_NOT_FOUND: "더 이상 이용할 수 없는 방입니다.",
			ROOM_FULL: "방이 가득 찼습니다.",
			SPECTATING_DISABLED: "이 방에서는 관전할 수 없습니다.",
			default: "방 요청을 완료할 수 없습니다. 다시 시도해 주세요.",
		},
	},
};

export function coupFirstPlayerOptions(language: Language) {
	return COUP_FIRST_PLAYER_MODES.map((value) => ({
		value,
		...coupRoomText[language].firstPlayer[value],
	}));
}

export function coupRoomError(language: Language, code: string) {
	const errors: Record<string, string> = coupRoomText[language].errors;
	return (
		(Object.hasOwn(errors, code) ? errors[code] : undefined) ?? errors.default
	);
}

export const coupMatchText = {
	en: {
		yourTurn: "Your turn",
		showInfluence: "Show hidden influence",
		hideInfluence: "Hide hidden influence",
		playerTurn: (name: string) => `${name}’s turn`,
		turnNumber: (turn: number) => `Turn ${turn}`,
		declare: "Choose an action.",
		chooseTarget: "Choose a target",
		confirmAction: "Confirm action",
		insufficientCoins: "You need more coins.",
		mandatoryCoup: "You must Coup at 10 or more coins.",
		noTarget: "There are no eligible targets.",
		claim: (
			actor: string,
			action: ReactNode,
			target?: string,
			role?: ReactNode,
		) => (
			<>
				{actor} declared {action}
				{target && (
					<>
						{" "}
						against <strong>{target}</strong>
					</>
				)}
				{role && <> using {role}</>}.
			</>
		),
		actionChallenge: "Challenge the action claim",
		blockChallenge: "Challenge the block",
		blockWindow: "Block the action",
		blockClaim: (name: string, role: ReactNode) => (
			<>
				{name} blocks as {role}.
			</>
		),
		proof: "Answer the challenge",
		proofFor: (name: string, role: ReactNode) => (
			<>
				{name} must answer a challenge to their {role} claim.
			</>
		),
		bluff: "Bluff",
		truthful: "In hand",
		feedback: "Resolving the action",
		challengeSucceeded: "Challenge succeeded",
		challengeFailed: "Challenge failed",
		challengedStat: "Times challenged",
		bluffsStat: "Bluffs successful / total",
		challengesStat: "Challenges won / made",
		proveHelp:
			"Choose a matching card to prove your claim, or concede and lose one influence.",
		cannotProve: "You have no matching influence to prove this claim.",
		prove: "Prove claim",
		concede: "Concede",
		loss: "Lose influence",
		lossFor: (name: string) => `${name} must reveal one influence.`,
		revealHelp: "Choose the influence you want to reveal.",
		reveal: "Reveal card",
		exchange: "Exchange influence",
		exchangeFor: (name: string) =>
			`${name} is exchanging influence with the Court.`,
		exchangeHelp: (count: number) =>
			`Choose ${count} ${count === 1 ? "card" : "cards"} to keep.`,
		keep: "Keep selected cards",
		handCard: "In your hand",
		courtCard: "From the Court",
		cardChoice: (role: string, index: number) => `${role}, card ${index}`,
		passed: "You passed. Waiting for other responses.",
		expired: "Time is up. Resolving the decision…",
		rejected: "That choice is no longer available.",
		history: "Game history",
		emptyHistory: "Actions will appear here as the match progresses.",
		result: "Match result",
		won: (name: string) => `${name} wins`,
		aborted: "The match ended early.",
		placement: (rank: number) => `Place ${rank}`,
		departed: "Left the match",
		reviewing: "Reviewing results",
		returnToRoom: "Return to room",
		leaveMatch:
			"Leave the match? Your remaining influence will be revealed and you will be eliminated.",
		endQuestion: "Ask the remaining players to end this match early?",
		botEndQuestion:
			"End this practice match early? Only seated human players vote.",
		playWithBots: "Play with Bots",
		fillBotSeats: (count: number) =>
			`Fill ${count} open ${count === 1 ? "seat" : "seats"} with bots.`,
		sound: "Game sound",
		startIssues: {
			HOST_NOT_SEATED: "Take a seat to start the match.",
			INVALID_PLAYER_COUNT: "At least two players must be seated.",
			PLAYERS_DISCONNECTED: "Wait for all seated players to reconnect.",
			PLAYERS_NOT_READY: "Wait for all seated players to be ready.",
			TEST_BOTS_DISABLED: "Bots are available only in local test mode.",
		},
		events: {
			challenged: (name: string, claimant: string, role: ReactNode) => (
				<>
					{name} challenged {claimant}’s {role} claim.
				</>
			),
			proved: (name: string, role: ReactNode, challenger: string) => (
				<>
					{name} proved {role}. {challenger} loses an influence.
				</>
			),
			conceded: (name: string, role: ReactNode) => (
				<>
					{name} conceded the {role} claim and loses an influence.
				</>
			),
			exchangeDrawn: (name: string) =>
				`${name} draws two cards from the Court.`,
			proofReplaced: (name: string) =>
				`${name} shuffles the proved card into the Court and draws a replacement.`,
			exchangeReturned: (name: string) =>
				`${name} returns two cards to the Court.`,
			withdrawn: (name: string) => `${name}’s block was withdrawn.`,
			stole: (name: string, amount: ReactNode, target: string) => (
				<>
					{name} took {amount} from <strong>{target}</strong>.
				</>
			),
			revealed: (name: string, role: ReactNode) => (
				<>
					{name} revealed {role}.
				</>
			),
			eliminated: (name: string, rank: number) =>
				`${name} was eliminated in place ${rank}.`,
			departed: (name: string, rank: number) =>
				`${name} left the match in place ${rank}.`,
			outcome: {
				resolved: "resolved",
				challenged: "failed after a challenge",
				blocked: "was blocked",
				"no-target": "ended because the target was eliminated",
				cancelled: "was cancelled",
			},
			ended: (action: ReactNode, outcome: string) => (
				<>
					{action} {outcome}.
				</>
			),
		},
	},
	ko: {
		yourTurn: "내 차례",
		showInfluence: "숨겨진 영향력 카드 보기",
		hideInfluence: "숨겨진 영향력 카드 가리기",
		playerTurn: (name: string) => `${name}님의 차례`,
		turnNumber: (turn: number) => `${turn}번째 차례`,
		declare: "행동을 선택하세요.",
		chooseTarget: "대상 선택",
		confirmAction: "행동 확정",
		insufficientCoins: "동전이 부족합니다.",
		mandatoryCoup: "동전이 10개 이상이면 반드시 쿠데타를 해야 합니다.",
		noTarget: "선택할 수 있는 대상이 없습니다.",
		claim: (
			actor: string,
			action: ReactNode,
			target?: string,
			role?: ReactNode,
		) => (
			<>
				{actor}님이{" "}
				{target && (
					<>
						<strong>{target}</strong>님을 대상으로{" "}
					</>
				)}
				{role && <>{role} 역할로 </>}
				{action} 행동을 선언했습니다.
			</>
		),
		actionChallenge: "행동 주장에 도전",
		blockChallenge: "방해 주장에 도전",
		blockWindow: "행동 방해",
		blockClaim: (name: string, role: ReactNode) => (
			<>
				{name}님이 {role} 역할로 방해했습니다.
			</>
		),
		proof: "도전에 응답",
		proofFor: (name: string, role: ReactNode) => (
			<>
				{name}님이 {role} 역할 주장에 대한 도전에 응답합니다.
			</>
		),
		bluff: "블러핑",
		truthful: "보유 중",
		feedback: "행동 처리 중",
		challengeSucceeded: "도전 성공",
		challengeFailed: "도전 실패",
		challengedStat: "도전받은 횟수",
		bluffsStat: "성공한 블러핑 / 전체",
		challengesStat: "성공한 도전 / 전체",
		proveHelp:
			"주장한 역할의 카드를 골라 증명하거나, 포기하고 영향력 1개를 잃으세요.",
		cannotProve: "주장한 역할을 증명할 카드가 없습니다.",
		prove: "주장 증명",
		concede: "주장 포기",
		loss: "영향력 상실",
		lossFor: (name: string) => `${name}님이 영향력 카드 한 장을 공개합니다.`,
		revealHelp: "공개할 영향력 카드를 선택하세요.",
		reveal: "카드 공개",
		exchange: "영향력 교환",
		exchangeFor: (name: string) =>
			`${name}님이 궁정 덱과 영향력 카드를 교환합니다.`,
		exchangeHelp: (count: number) => `보유할 카드 ${count}장을 선택하세요.`,
		keep: "선택한 카드 보유",
		handCard: "내 카드",
		courtCard: "궁정 덱에서 뽑은 카드",
		cardChoice: (role: string, index: number) => `${index}번 카드 · ${role}`,
		passed: "응답을 넘겼습니다. 다른 플레이어의 응답을 기다립니다.",
		expired: "시간이 끝났습니다. 선택을 처리하고 있습니다…",
		rejected: "현재 선택할 수 없는 행동입니다.",
		history: "게임 기록",
		emptyHistory: "게임이 진행되면 여기에 행동이 표시됩니다.",
		result: "게임 결과",
		won: (name: string) => `${name}님 승리`,
		aborted: "게임이 조기 종료되었습니다.",
		placement: (rank: number) => `${rank}위`,
		departed: "게임에서 나감",
		reviewing: "결과 확인 중",
		returnToRoom: "방으로 돌아가기",
		leaveMatch:
			"게임에서 나가시겠습니까? 남은 영향력이 모두 공개되며 탈락합니다.",
		endQuestion: "남은 플레이어에게 게임 조기 종료를 요청하시겠습니까?",
		botEndQuestion:
			"연습 게임을 조기 종료하시겠습니까? 자리에 앉은 사람만 투표합니다.",
		playWithBots: "봇과 플레이",
		fillBotSeats: (count: number) => `빈자리 ${count}개를 봇으로 채웁니다.`,
		sound: "게임 소리",
		startIssues: {
			HOST_NOT_SEATED: "게임을 시작하려면 자리에 앉으세요.",
			INVALID_PLAYER_COUNT: "플레이어가 최소 2명 필요합니다.",
			PLAYERS_DISCONNECTED: "모든 플레이어가 다시 연결될 때까지 기다리세요.",
			PLAYERS_NOT_READY: "모든 플레이어가 준비될 때까지 기다리세요.",
			TEST_BOTS_DISABLED: "봇은 로컬 테스트 모드에서만 사용할 수 있습니다.",
		},
		events: {
			challenged: (name: string, claimant: string, role: ReactNode) => (
				<>
					{name}님이 {claimant}님의 {role} 주장에 도전했습니다.
				</>
			),
			proved: (name: string, role: ReactNode, challenger: string) => (
				<>
					{name}님이 {role} 역할을 증명했습니다. {challenger}님이 영향력을
					잃습니다.
				</>
			),
			conceded: (name: string, role: ReactNode) => (
				<>
					{name}님이 {role} 주장을 포기하고 영향력을 잃습니다.
				</>
			),
			exchangeDrawn: (name: string) =>
				`${name}님이 궁정 덱에서 카드 두 장을 뽑습니다.`,
			proofReplaced: (name: string) =>
				`${name}님이 증명한 카드를 궁정 덱에 섞고 새 카드를 뽑습니다.`,
			exchangeReturned: (name: string) =>
				`${name}님이 궁정 덱에 카드 두 장을 돌려놓습니다.`,
			withdrawn: (name: string) => `${name}님의 방해가 철회되었습니다.`,
			stole: (name: string, amount: ReactNode, target: string) => (
				<>
					{name}님이 <strong>{target}</strong>님에게서 {amount}을 가져갔습니다.
				</>
			),
			revealed: (name: string, role: ReactNode) => (
				<>
					{name}님이 {role} 카드를 공개했습니다.
				</>
			),
			eliminated: (name: string, rank: number) =>
				`${name}님이 ${rank}위로 탈락했습니다.`,
			departed: (name: string, rank: number) =>
				`${name}님이 게임에서 나가 ${rank}위가 되었습니다.`,
			outcome: {
				resolved: "완료",
				challenged: "도전으로 실패",
				blocked: "방해됨",
				"no-target": "대상이 탈락해 종료",
				cancelled: "취소됨",
			},
			ended: (action: ReactNode, outcome: string) => (
				<>
					{action} · {outcome}
				</>
			),
		},
	},
};

export function coupRoleTerm(language: Language, role: CoupRole) {
	return (
		<strong className="coup-term" data-role={role}>
			{coupText[language].roles[role]}
		</strong>
	);
}

function coupActionTerm(language: Language, action: CoupTurnAction) {
	const { coins, role }: { coins?: number; role?: CoupRole } =
		coupTurnActions[action];
	const amount =
		action === "steal"
			? coupText[language].stealAmount
			: coins === undefined
				? null
				: `${coins > 0 ? "+" : "−"}${coupText[language].coins(Math.abs(coins))}`;
	return (
		<strong className="coup-term" data-role={role}>
			{coupText[language].actions[action]}
			{amount && <> ({amount})</>}
		</strong>
	);
}

export function coupDeclaration(
	language: Language,
	claim: {
		action: CoupTurnAction;
		actorId: string;
		targetId?: string;
		role?: CoupRole;
	},
	player: (userId: string) => string,
) {
	return coupMatchText[language].claim(
		player(claim.actorId),
		coupActionTerm(language, claim.action),
		claim.targetId ? player(claim.targetId) : undefined,
		claim.role ? coupRoleTerm(language, claim.role) : undefined,
	);
}

export function coupHistoryLabel(
	language: Language,
	event: CoupHistoryEvent,
	player: (userId: string) => string,
): ReactNode {
	const text = coupMatchText[language];
	const { coins } = coupText[language];
	const role = (value: CoupRole) => coupRoleTerm(language, value);
	const labels = text.events;
	switch (event.type) {
		case "declared":
			return coupDeclaration(language, event, player);
		case "challenged":
			return labels.challenged(
				player(event.challengerId),
				player(event.claimantId),
				role(event.role),
			);
		case "blocked":
			return text.blockClaim(player(event.userId), role(event.role));
		case "proved":
			return (
				<>
					<strong className="coup-term coup-challenge-failed">
						{text.challengeFailed}
					</strong>{" "}
					{labels.proved(
						player(event.userId),
						role(event.role),
						player(event.challengerId),
					)}
				</>
			);
		case "conceded":
			return (
				<>
					<strong className="coup-term coup-challenge-succeeded">
						{text.challengeSucceeded}
					</strong>{" "}
					{labels.conceded(player(event.userId), role(event.role))}
				</>
			);
		case "exchange-drawn":
			return labels.exchangeDrawn(player(event.userId));
		case "proof-replaced":
			return labels.proofReplaced(player(event.userId));
		case "exchange-returned":
			return labels.exchangeReturned(player(event.userId));
		case "block-withdrawn":
			return labels.withdrawn(player(event.userId));
		case "coins": {
			const amount = (
				<strong className="coup-term">{`${event.amount > 0 ? "+" : "−"}${coins(Math.abs(event.amount))}`}</strong>
			);
			return event.fromUserId ? (
				labels.stole(player(event.userId), amount, player(event.fromUserId))
			) : (
				<>
					{player(event.userId)} {amount}
				</>
			);
		}
		case "revealed":
			return labels.revealed(player(event.userId), role(event.role));
		case "eliminated":
			return event.reason === "departure"
				? labels.departed(player(event.userId), event.placement)
				: labels.eliminated(player(event.userId), event.placement);
		case "action-ended":
			return labels.ended(
				coupActionTerm(language, event.action),
				labels.outcome[event.outcome],
			);
		case "finished":
			return event.winnerId ? text.won(player(event.winnerId)) : text.aborted;
	}
}

export const coupRulesText = {
	en: {
		reference: "Reference Card",
		intro:
			"Bluff, challenge, and block your way to becoming the last player with influence.",
		topics: {
			setup: "Setup",
			turn: "Taking a turn",
			challenge: "Challenges",
			block: "Blocks",
			winning: "Winning",
		},
		setup: [
			"Shuffle the 15 character cards and deal 2 face down to each of 2–6 players. The remaining cards form the Court deck. Look at your own cards and keep them private.",
			"Everyone starts with 2 public coins. In a two-player game, the first player starts with 1. Room settings determine turn order.",
		],
		turn: [
			"Choose one action. When you choose Coup, Assassinate, or Steal, say who you’re targeting. If you start the turn with 10 or more coins, you must Coup.",
			"You can take Income, Foreign Aid, or Coup without claiming a character. For a character action, you can bluff even if you don’t have that card. Income and Coup happen right away. Other players can block Foreign Aid.",
		],
		challenge: [
			"Any other player still in the game can challenge a character claim. If someone challenges an action, settle the challenge before anyone can block. You can challenge a block too.",
			"To prove a claim, reveal a matching face-down card. Shuffle it back into the Court and privately draw a replacement. The challenger loses one influence. If you cannot or choose not to prove the claim, you lose one influence and the claim fails.",
		],
		block: [
			"Any opponent may claim Duke to block Foreign Aid. Only the target can claim Contessa to block Assassinate, or Captain or Ambassador to block Steal.",
			"A successful block stops the action. If a Contessa blocks your assassination, you still spend 3 coins. If someone challenges your Assassin claim and wins, you get those coins back.",
			"In Boardom, look for Challenge or Block in your action panel when you can respond. Choose Pass to skip that response.",
		],
		doubleLoss: {
			title: "Example of losing two influence cards",
			detail:
				"You challenge an Assassin claim and the attacker proves it. You lose one influence. If the assassination then succeeds, you lose another. The same can happen if someone successfully challenges your Contessa block.",
		},
		winning: [
			"When you lose influence, choose one of your face-down cards and leave it revealed in front of you. If you lose your last card, return your remaining coins to the Treasury and sit out the rest of the match.",
			"The last player with at least one face-down card wins.",
		],
		chooseOne: "Choose one action. At 10 or more coins, you must Coup.",
		columns: ["Character", "Action", "Effect", "Counteraction"],
		none: "None",
		effects: {
			income: "Gain 1 coin.",
			"foreign-aid": "Gain 2 coins.",
			coup: "Pay 7 coins. Your target loses one influence.",
			tax: "Gain 3 coins.",
			assassinate:
				"Pay 3 coins. If it succeeds, your target loses one influence.",
			exchange:
				"Draw 2 Court cards. Keep as many as you started with and return 2.",
			steal: "Take up to 2 coins from another player who has coins.",
		},
		blocksAction: (action: string) => `Blocks ${action}`,
		example: {
			title: "Try a response",
			opponent: "Mint",
			yourself: "Your hand",
			claim:
				"Mint claims Captain and tries to steal from you. Challenge the claim, or choose Pass to see your block options.",
			proved:
				"Mint proves Captain and draws a replacement. In this example you reveal Contessa. You can still block Steal.",
			block:
				"Choose a role to block Steal, or pass. In this example Mint challenges either block.",
			ambassador:
				"You prove Ambassador and draw a replacement. Mint loses an influence and the block stops Steal.",
			captain:
				"You cannot prove Captain. You lose an influence and the block fails. Mint takes 2 coins.",
			passed: "Mint takes 2 of your coins.",
			reset: "Try again",
		},
	},
	ko: {
		reference: "요약 카드",
		intro: "블러핑과 도전, 방해를 활용해 마지막까지 영향력을 지키세요.",
		topics: {
			setup: "준비",
			turn: "차례 진행",
			challenge: "도전",
			block: "방해",
			winning: "승리",
		},
		setup: [
			"캐릭터 카드 15장을 섞고 2~6명의 플레이어에게 2장씩 뒷면으로 나눠 줍니다. 남은 카드는 궁정 덱이 됩니다. 내 카드만 확인하고 다른 플레이어에게는 숨깁니다.",
			"각자 동전 2개로 시작하며 동전 수는 공개합니다. 2인 게임에서 먼저 시작하는 플레이어는 동전 1개로 시작합니다. 차례 순서는 방 설정에 따라 정해집니다.",
		],
		turn: [
			"행동을 하나 선택합니다. 쿠데타, 암살, 강탈을 선택할 때는 대상을 함께 지정합니다. 내 차례를 시작할 때 동전이 10개 이상이면 반드시 쿠데타를 해야 합니다.",
			"수입, 해외 원조, 쿠데타는 캐릭터를 주장하지 않고 할 수 있습니다. 캐릭터 행동은 해당 카드가 없어도 블러핑할 수 있습니다. 수입과 쿠데타는 즉시 효과가 적용되고, 다른 플레이어는 해외 원조를 방해할 수 있습니다.",
		],
		challenge: [
			"탈락하지 않은 다른 플레이어라면 누구나 캐릭터 주장에 도전할 수 있습니다. 행동에 대한 도전이 있으면 그 결과를 확인한 뒤 방해할 수 있습니다. 방해 주장에도 도전할 수 있습니다.",
			"주장을 증명하려면 해당 뒷면 카드를 공개합니다. 그 카드를 궁정 덱에 섞어 넣고 새 카드 1장을 비공개로 뽑습니다. 도전자는 영향력 1개를 잃습니다. 증명할 수 없거나 증명하지 않으면 주장한 사람이 영향력을 잃고 그 주장은 실패합니다.",
		],
		block: [
			"누구나 공작을 주장해 상대의 해외 원조를 방해할 수 있습니다. 암살 대상만 백작부인으로 방해할 수 있고, 강탈 대상만 사령관이나 대사로 방해할 수 있습니다.",
			"방해가 성공하면 원래 행동이 취소됩니다. 백작부인이 암살을 막아도 동전 3개는 돌려받지 못합니다. 처음 암살자 주장에 대한 도전이 성공하면 암살은 실패하고 비용을 돌려받습니다.",
			"Boardom에서 도전하거나 방해할 수 있을 때는 내 행동 패널에 해당 버튼이 표시됩니다. 응답하지 않으려면 넘기기를 선택하세요.",
		],
		doubleLoss: {
			title: "영향력 카드 2장을 잃는 예시",
			detail:
				"내가 암살자 주장에 도전했는데 상대가 암살자를 증명하면 영향력 1개를 잃습니다. 이어서 암살이 성공하면 영향력 1개를 더 잃습니다. 내 백작부인 방해에 대한 도전이 성공해도 같은 일이 일어날 수 있습니다.",
		},
		winning: [
			"영향력을 잃으면 내 뒷면 카드 중 1장을 골라 앞면으로 공개한 채 둡니다. 마지막 카드를 잃으면 남은 동전을 국고에 반납하고 탈락합니다.",
			"뒷면 카드를 가진 마지막 플레이어가 승리합니다.",
		],
		chooseOne:
			"행동을 하나 선택하세요. 동전이 10개 이상이면 쿠데타를 해야 합니다.",
		columns: ["캐릭터", "행동", "효과", "방해 효과"],
		none: "없음",
		effects: {
			income: "동전 1개를 받습니다.",
			"foreign-aid": "동전 2개를 받습니다.",
			coup: "동전 7개를 내고 대상의 영향력 1개를 제거합니다.",
			tax: "동전 3개를 받습니다.",
			assassinate: "동전 3개를 내고, 성공하면 대상의 영향력 1개를 제거합니다.",
			exchange:
				"궁정 덱에서 2장을 뽑고 기존과 같은 수만큼 가진 뒤 2장을 돌려줍니다.",
			steal: "동전을 가진 상대에게서 최대 2개를 가져옵니다.",
		},
		blocksAction: (action: string) => `${action} 방해`,
		example: {
			title: "응답 연습",
			opponent: "민트",
			yourself: "내 카드",
			claim:
				"민트가 사령관을 주장하며 강탈하려고 합니다. 도전하거나, 방해할 수 있는 캐릭터를 보려면 넘기기를 선택하세요.",
			proved:
				"민트가 사령관을 증명하고 새 카드를 뽑았습니다. 이 예시에서는 백작부인을 공개합니다. 여전히 강탈을 방해할 수 있습니다.",
			block:
				"캐릭터를 선택해 강탈을 방해하거나 넘기세요. 이 예시에서는 민트가 모든 방해 주장에 도전합니다.",
			ambassador:
				"대사를 증명하고 새 카드를 뽑았습니다. 민트가 영향력 1개를 잃고 강탈은 무효 처리됩니다.",
			captain:
				"사령관을 증명하지 못했습니다. 영향력 1개를 잃고 방해는 실패합니다. 민트가 동전 2개를 가져갑니다.",
			passed: "강탈이 성공해 민트가 내 동전 2개를 가져갑니다.",
			reset: "다시 시도",
		},
	},
} satisfies Record<
	Language,
	{
		reference: string;
		intro: string;
		topics: Record<
			"setup" | "turn" | "challenge" | "block" | "winning",
			string
		>;
		setup: readonly string[];
		turn: readonly string[];
		challenge: readonly string[];
		block: readonly string[];
		doubleLoss: { title: string; detail: string };
		winning: readonly string[];
		chooseOne: string;
		columns: readonly [string, string, string, string];
		none: string;
		effects: Record<CoupTurnAction, string>;
		blocksAction: (action: string) => string;
		example: Record<
			| "title"
			| "opponent"
			| "yourself"
			| "claim"
			| "proved"
			| "block"
			| "ambassador"
			| "captain"
			| "passed"
			| "reset",
			string
		>;
	}
>;

export const coupPreviewText = {
	en: {
		title: "Component preview",
		scenario: "Scenario",
		scenarios: {
			turn: "Choose action",
			challenge: "Challenge window",
			block: "Block window",
			waiting: "Waiting",
		},
		claims: {
			turn: "Choose an action for your turn.",
			challenge: "Mint claims Captain and tries to steal from you.",
			block: "Mint’s Steal is ready to resolve. You may block it.",
			waiting: "Mint’s turn is in progress.",
		},
		influence: "Influence cards",
		coupCost: "Requires 7 coins",
		choice: (label: string) => `Selected: ${label}`,
		reset: "Reset choice",
		restartTimer: "Restart timer",
		names: ["Mint", "Sky", "Luna", "Robin", "Jay"],
	},
	ko: {
		title: "컴포넌트 미리보기",
		scenario: "상황",
		scenarios: {
			turn: "행동 선택",
			challenge: "도전 기회",
			block: "방해 기회",
			waiting: "대기 중",
		},
		claims: {
			turn: "내 차례에 할 행동을 선택하세요.",
			challenge: "민트가 사령관을 주장하며 내 동전을 강탈하려고 합니다.",
			block: "민트의 강탈을 방해할 수 있습니다.",
			waiting: "민트의 차례입니다.",
		},
		influence: "영향력 카드",
		coupCost: "동전 7개 필요",
		choice: (label: string) => `선택: ${label}`,
		reset: "선택 초기화",
		restartTimer: "타이머 다시 시작",
		names: ["민트", "하늘", "루나", "로빈", "제이"],
	},
} satisfies Record<
	Language,
	{
		title: string;
		scenario: string;
		scenarios: Record<"turn" | "challenge" | "block" | "waiting", string>;
		claims: Record<"turn" | "challenge" | "block" | "waiting", string>;
		influence: string;
		coupCost: string;
		choice: (label: string) => string;
		reset: string;
		restartTimer: string;
		names: readonly string[];
	}
>;
