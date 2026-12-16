import type { Language } from "../../i18n/translations";
import type { ReactNode } from "react";
import type {
	SecretHitlerGameView,
	SecretHitlerHistoryEntry,
} from "../../../../shared/secret-hitler-game.mjs";
import { SECRET_HITLER_FIRST_PRESIDENT_MODES, SECRET_HITLER_TIME_SECONDS } from "../../../../shared/secret-hitler-room.mjs";

export const secretHitlerTitle = { en: "Secret Hitler", ko: "시크릿 히틀러" };

export const secretHitlerMatchText = {
	en: {
		winsAsLiberal: "Wins as Liberal", winsAsFascist: "Wins as Fascist", win: "Victory", loss: "Defeat",
		parties: { liberal: "Liberal Party", fascist: "Fascist Party" },
	},
	ko: {
		winsAsLiberal: "자유주의자로 승리", winsAsFascist: "파시스트로 승리", win: "승리", loss: "패배",
		parties: { liberal: "자유주의당", fascist: "파시스트당" },
	},
};

export const secretHitlerPaceHelp = {
	en: {
		label: "Time limits by pace",
		descriptions: {
			chill: "No time limit",
			timed: `${SECRET_HITLER_TIME_SECONDS.nomination}s to discuss and nominate, ${SECRET_HITLER_TIME_SECONDS.election}s to vote, ${SECRET_HITLER_TIME_SECONDS['president-discard']}s per policy choice or veto response, and ${SECRET_HITLER_TIME_SECONDS['executive-action']}s for a presidential power.`,
		},
	},
	ko: {
		label: "진행 속도별 시간 제한",
		descriptions: {
			chill: "시간 제한 없음",
			timed: `토론 및 총리 지명 ${SECRET_HITLER_TIME_SECONDS.nomination}초, 투표 ${SECRET_HITLER_TIME_SECONDS.election}초, 정책 선택 또는 거부권 응답마다 ${SECRET_HITLER_TIME_SECONDS['president-discard']}초, 대통령 권한 행사 ${SECRET_HITLER_TIME_SECONDS['executive-action']}초입니다.`,
		},
	},
};

export const secretHitlerHistoryText = {
	en: {
		enacted: "Enacted",
		chaos: "Chaos",
		nomination: (player: ReactNode, special: boolean) => (
			<>
				{player} is the{" "}
				<strong>
					{special ? "Special Election Candidate" : "Presidential Candidate"}
				</strong>
				.
			</>
		),
		candidate: (player: ReactNode) => (
			<>
				{player} is the <strong>Chancellor Candidate</strong>.
			</>
		),
		powerEarned: (player: ReactNode, power: string) => (
			<>
				{player} earned <strong>{power}</strong>.
			</>
		),
		powerUsed: {
			"policy-peek": (player: ReactNode) => (
				<>
					{player} used <strong>Policy Peek</strong>.
				</>
			),
			"investigate-loyalty": (player: ReactNode, target: ReactNode) => (
				<>
					{player} <strong>investigated</strong> {target}.
				</>
			),
			"special-election": (player: ReactNode, target: ReactNode) => (
				<>
					{player} <strong>appointed</strong> {target} for a{" "}
					<strong>Special Election</strong>.
				</>
			),
			execution: (player: ReactNode, target: ReactNode) => (
				<>
					{player} <strong>executed</strong> {target}.
				</>
			),
		},
		hitlerElected: (player: ReactNode) => (
			<>
				{player} was <strong>Hitler</strong> and was elected{" "}
				<strong>Chancellor</strong>.
			</>
		),
		hitlerExecuted: (player: ReactNode) => (
			<>
				{player} was <strong>Hitler</strong> and was executed.
			</>
		),
	},
	ko: {
		enacted: "통과",
		chaos: "혼란",
		nomination: (player: ReactNode, special: boolean) => (
			<>
				{player}님이{" "}
				<strong>{special ? "특별 선거 대통령 후보" : "대통령 후보"}</strong>가
				되었습니다.
			</>
		),
		candidate: (player: ReactNode) => (
			<>
				{player}님이 <strong>총리 후보</strong>로 지명되었습니다.
			</>
		),
		powerEarned: (player: ReactNode, power: string) => (
			<>
				{player}님이 <strong>{power}</strong> 권한을 얻었습니다.
			</>
		),
		powerUsed: {
			"policy-peek": (player: ReactNode) => (
				<>
					{player}님이 <strong>정책 엿보기</strong> 권한을 사용했습니다.
				</>
			),
			"investigate-loyalty": (player: ReactNode, target: ReactNode) => (
				<>
					{player}님이 {target}님의 <strong>당적을 조사했습니다</strong>.
				</>
			),
			"special-election": (player: ReactNode, target: ReactNode) => (
				<>
					{player}님이 {target}님을 <strong>특별 선거 대통령 후보</strong>로
					지명했습니다.
				</>
			),
			execution: (player: ReactNode, target: ReactNode) => (
				<>
					{player}님이 {target}님을 <strong>처형했습니다</strong>.
				</>
			),
		},
		hitlerElected: (player: ReactNode) => (
			<>
				<strong>히틀러</strong>인 {player}님이 <strong>총리</strong>로
				선출되었습니다.
			</>
		),
		hitlerExecuted: (player: ReactNode) => (
			<>
				<strong>히틀러</strong>인 {player}님이 처형되었습니다.
			</>
		),
	},
};

export function resultText(
	result: NonNullable<SecretHitlerGameView["result"]>,
	language: Language,
	name: (id: string) => string,
) {
	const text = secretHitlerPlayText[language];
	switch (result.reason) {
		case "hitler-elected":
			return text.hitlerElected(name(result.targetUserId));
		case "hitler-executed":
			return text.hitlerExecuted(name(result.targetUserId));
		case "policy-track":
			return text.policyWin;
		case "forfeit":
			return text.forfeit;
		case "aborted":
			return text.aborted;
	}
}

export function eventText(
	entry: SecretHitlerHistoryEntry,
	language: Language,
	name: (id: string) => string,
) {
	const text = secretHitlerPlayText[language];
	const pieces = secretHitlerText[language];
	switch (entry.type) {
		case "nomination":
			return (entry.special ? text.specialPresident : text.newPresident)(
				name(entry.presidentId),
			);
		case "candidate":
			return text.candidate(name(entry.chancellorId));
		case "election": {
			const yes = entry.ballots.filter(({ vote }) => vote === "ja").length;
			return `${entry.elected ? text.elected : text.rejected} · ${text.tally(yes, entry.ballots.length - yes)}`;
		}
		case "tracker":
			return text.tracker(entry.value);
		case "policy-deal":
			return text.policyDealt(name(entry.presidentId));
		case "policy-handoff":
			return text.policyHandoff(name(entry.chancellorId));
		case "policy":
			return (entry.source === "chaos" ? text.chaos : text.policyEnacted)(
				pieces.role[entry.party],
			);
		case "deck-replenished":
			return text.replenish;
		case "power-earned":
			return text.powerEarned(text.power[entry.power]);
		case "power-used":
			return entry.targetUserId
				? text.powerUsed(text.power[entry.power], name(entry.targetUserId))
				: text.power[entry.power];
		case "veto-request":
			return text.vetoRequested;
		case "veto-response":
			return entry.accepted ? text.vetoAccepted : text.vetoRefused;
		case "end":
			return resultText(entry, language, name);
		case "ballot-cast":
			return null;
	}
}

export function tableFeedbackText(
	entry: SecretHitlerHistoryEntry,
	language: Language,
	name: (id: string) => string,
) {
	const text = secretHitlerPlayText[language];
	switch (entry.type) {
		case "ballot-cast":
		case "tracker":
		case "deck-replenished":
		case "power-earned":
			return null;
		case "nomination":
			return entry.round === 1 ? eventText(entry, language, name) : null;
		case "election":
			return entry.elected ? text.elected : text.rejected;
		case "policy":
			return text.policyEnacted(secretHitlerText[language].role[entry.party]);
		case "power-used": {
			const president = name(entry.presidentId);
			if (entry.power === "policy-peek")
				return text.powerFeedback[entry.power](president);
			return entry.targetUserId
				? text.powerFeedback[entry.power](president, name(entry.targetUserId))
				: null;
		}
		default:
			return eventText(entry, language, name);
	}
}

export const secretHitlerRoomText = {
	en: {
		startWithBots: "Start with bots",
		spectatorRoles: "Allow spectators to see all player roles",
		botSeats: (count: number) =>
			`${count} empty ${count === 1 ? "seat" : "seats"} will be filled by bots.`,
		botNeedsEmptySeat: "Leave at least one seat open to start with bots.",
		activeChatReadOnly:
			"Only players still alive can send messages during the match.",
		startIssues: {
			ROOM_UNAVAILABLE: "The room is unavailable.",
			HOST_NOT_SEATED: "The host needs to take a seat.",
			INVALID_PLAYER_COUNT: "At least five seated players are needed.",
			PLAYERS_DISCONNECTED: "Waiting for a seated player to reconnect.",
			PLAYERS_NOT_READY: "Waiting for seated players to ready up.",
		},
		firstPlayerMode: "First President",
		firstPlayerModeHelp: "How the first President is chosen",
		firstPresident: {
			randomized: {
				label: "Random",
				description: "A random seated player becomes the first President.",
			},
			rotating: {
				label: "Rotating",
				description:
					"Seat one starts as President in the first match. The starting seat advances clockwise each match.",
			},
		},
		errors: {
			WRONG_PASSWORD: "Incorrect room password.",
			ROOM_FULL: "There are no player seats available.",
			ROOM_NOT_FOUND: "This room has closed.",
			MAX_PLAYERS_TOO_LOW:
				"The player limit cannot be lower than the number of seated players.",
			NOT_HOST: "Only the host can change room settings.",
			TEST_BOTS_DISABLED: "Test bots are disabled on this server.",
			default: "Could not complete the room request. Please try again.",
		},
	},
	ko: {
		startWithBots: "봇과 함께 시작",
		spectatorRoles: "관전자가 모든 플레이어의 역할을 볼 수 있도록 허용",
		botSeats: (count: number) => `빈자리 ${count}개를 봇으로 채웁니다.`,
		botNeedsEmptySeat: "봇과 함께 시작하려면 빈자리가 최소 1개 필요합니다.",
		activeChatReadOnly:
			"게임 중에는 살아 있는 플레이어만 메시지를 보낼 수 있습니다.",
		startIssues: {
			ROOM_UNAVAILABLE: "현재 이 방을 이용할 수 없습니다.",
			HOST_NOT_SEATED: "방장이 플레이어로 참가해야 합니다.",
			INVALID_PLAYER_COUNT: "플레이어가 최소 5명 필요합니다.",
			PLAYERS_DISCONNECTED: "플레이어가 다시 연결되기를 기다리는 중입니다.",
			PLAYERS_NOT_READY: "플레이어가 준비를 마치기를 기다리는 중입니다.",
		},
		firstPlayerMode: "첫 대통령",
		firstPlayerModeHelp: "첫 대통령 선택 방식",
		firstPresident: {
			randomized: {
				label: "무작위",
				description: "매 게임에서 첫 대통령을 무작위로 선택합니다.",
			},
			rotating: {
				label: "순서대로",
				description:
					"첫 게임은 첫 번째 자리에 앉은 플레이어가 대통령으로 시작합니다. 이후 게임마다 시작 자리가 시계 방향으로 한 칸씩 이동합니다.",
			},
		},
		errors: {
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			ROOM_FULL: "참가할 수 있는 자리가 없습니다.",
			ROOM_NOT_FOUND: "이 방은 닫혔습니다.",
			MAX_PLAYERS_TOO_LOW: "최대 인원은 현재 참가 인원보다 적을 수 없습니다.",
			NOT_HOST: "방장만 방 설정을 변경할 수 있습니다.",
			TEST_BOTS_DISABLED: "이 서버에서는 테스트용 봇을 사용할 수 없습니다.",
			default: "방 요청을 완료할 수 없습니다. 다시 시도해 주세요.",
		},
	},
};

export function secretHitlerFirstPresidentOptions(language: Language) {
	return SECRET_HITLER_FIRST_PRESIDENT_MODES.map((value) => ({
		value,
		...secretHitlerRoomText[language].firstPresident[value],
	}));
}

export function secretHitlerRoomError(language: Language, code: string) {
	const errors: Record<string, string> = secretHitlerRoomText[language].errors;
	return errors[code] ?? errors.default;
}

export const secretHitlerPlayText = {
	en: {
		phase: {
			nomination: "Nomination",
			election: "Election",
			"president-discard": "Legislative session",
			"chancellor-discard": "Legislative session",
			"veto-response": "Veto decision",
			"executive-action": "Executive action",
			"executive-feedback": "Executive action",
			"round-feedback": "Table feedback",
			"game-over": "Result",
		},
		power: {
			"policy-peek": "Policy Peek",
			"investigate-loyalty": "Investigate Loyalty",
			"special-election": "Call Special Election",
			execution: "Execution",
		},
		round: (round: number) => `Round ${round}`,
		specialRound: "Special election",
		presidentCandidate: "Pres. candidate",
		chancellorCandidate: "Chanc. candidate",
		you: "You",
		eliminated: "Executed",
		termLimited: "Term-limited",
		showIdentity: "Show roles",
		hideIdentity: "Hide roles",
		spectatorRolesDisabled: "Host has disabled spectators from seeing roles",
		lastGovernment: (president: string, chancellor: string) =>
			`Last elected · ${president} and ${chancellor}`,
		nominate: "Nominate Chancellor",
		nominateHint: "Choose an eligible seat.",
		vote: "Vote on this government",
		voteHint: "Your ballot stays sealed until everyone has voted.",
		ballots: (count: number, total: number) =>
			`${count} of ${total} ballots cast`,
		sealed: "Your ballot is sealed.",
		tally: (yes: number, no: number) => `${yes} Ja! · ${no} Nein`,
		elected: "Government elected",
		rejected: "Government rejected",
		discard: "Discard policy",
		discardHint: "The other two go to the Chancellor together.",
		enact: "Enact policy",
		enactHint: "The other policy goes face down into the discard pile.",
		requestVeto: "Request veto",
		vetoQuestion: "Discard both policies?",
		vetoHint: "An accepted veto advances the Election Tracker.",
		acceptVeto: "Agree to veto",
		refuseVeto: "Refuse veto",
		vetoAccepted: "Veto accepted",
		vetoRefused: "Veto refused",
		peekHint: "Read the top three policies from left to right.",
		confirmPeek: "Return policies to deck",
		investigate: "Investigate",
		appoint: "Appoint",
		execute: "Execute",
		targetHint: "Choose a player at the table.",
		waitingFor: (name: string) => `Waiting for ${name}`,
		waitingBallots: "Waiting for the remaining ballots",
		executiveFeedback: "Resolving the President’s action…",
		roundFeedback: "Resolving the last action…",
		waitingReturns: "Waiting for players to return from the results.",
		viewingResults: "Viewing results",
		endEarlyQuestion: "End the match early? Every living player must agree.",
		endEarlyWaiting: "Waiting for the end-early vote.",
		bot: "Bot",
		botEndEarlyQuestion:
			"End the test match early? Every living human player must agree.",
		leaveLosesMatch:
			"Leave the room? The match will end because your seat is still in play.",
		sound: "Game sounds",
		timeExpired: "Time is up.",
		voteTimeoutHint: "Uncast ballots count as Yes when time runs out.",
		history: "Game History",
		returnToRoom: "Back to waiting",
		closedMatch: "Match ended",
		forfeit: "A living player left the match.",
		aborted: "The players agreed to end the match early.",
		policyWin: "The winning policy track is complete.",
		hitlerElected: (name: string) =>
			`${name} was Hitler and was elected Chancellor.`,
		hitlerExecuted: (name: string) => `${name} was Hitler and was executed.`,
		candidate: (name: string) => `${name} is the Chancellor candidate.`,
		newPresident: (name: string) => `${name} is the Presidential Candidate.`,
		specialPresident: (name: string) =>
			`${name} is the Special Election candidate.`,
		policyDealt: (name: string) => `Three policies dealt to ${name}`,
		policyHandoff: (name: string) => `Two policies passed to ${name}`,
		policyEnacted: (party: string) => `${party} policy enacted`,
		chaos: (party: string) => `Chaos · ${party} policy enacted`,
		tracker: (value: number) => `Election Tracker ${value}/3`,
		replenish: "Policy deck replenished",
		powerEarned: (power: string) => `${power} granted`,
		powerUsed: (power: string, name: string) => `${power} · ${name}`,
		powerFeedback: {
			"policy-peek": (player: string) => `${player} used Policy Peek`,
			"investigate-loyalty": (player: string, target: string) =>
				`${player} investigated ${target}`,
			"special-election": (player: string, target: string) =>
				`${player} appointed ${target} for a Special Election`,
			execution: (player: string, target: string) =>
				`${player} executed ${target}`,
		},
		vetoRequested: "Veto requested",
		frozen: "Reconnecting to the match…",
		rejectedAction:
			"That action is no longer available. The table has been refreshed.",
		invalidChoice: "That choice is unavailable. Select another option.",
	},
	ko: {
		phase: {
			nomination: "후보 지명",
			election: "선거",
			"president-discard": "입법 단계",
			"chancellor-discard": "입법 단계",
			"veto-response": "거부권 결정",
			"executive-action": "대통령 권한",
			"executive-feedback": "대통령 권한",
			"round-feedback": "진행 결과",
			"game-over": "결과",
		},
		power: {
			"policy-peek": "정책 엿보기",
			"investigate-loyalty": "당적 조사",
			"special-election": "특별 선거 소집",
			execution: "처형",
		},
		round: (round: number) => `${round}라운드`,
		specialRound: "특별 선거",
		presidentCandidate: "대통령 후보",
		chancellorCandidate: "총리 후보",
		you: "나",
		eliminated: "처형",
		termLimited: "연임 제한",
		showIdentity: "역할 보기",
		hideIdentity: "역할 숨기기",
		spectatorRolesDisabled: "방장이 관전자의 역할 보기를 비활성화했습니다",
		lastGovernment: (president: string, chancellor: string) =>
			`직전 선출 정부 · ${president}, ${chancellor}`,
		nominate: "총리 지명",
		nominateHint: "지명할 수 있는 자리를 선택하세요.",
		vote: "정부 구성 투표",
		voteHint: "모두 투표할 때까지 투표 내용은 공개되지 않습니다.",
		ballots: (count: number, total: number) => `${total}명 중 ${count}명 투표`,
		sealed: "비공개로 투표했습니다.",
		tally: (yes: number, no: number) => `찬성 ${yes}표 · 반대 ${no}표`,
		elected: "정부 선출",
		rejected: "정부 구성 부결",
		discard: "정책 버리기",
		discardHint: "나머지 두 정책은 총리에게 함께 전달됩니다.",
		enact: "정책 통과",
		enactHint: "나머지 정책 한 장은 뒷면이 보이게 버립니다.",
		requestVeto: "거부권 요청",
		vetoQuestion: "정책 두 장을 모두 버릴까요?",
		vetoHint: "동의하면 선거 실패 표시가 한 칸 전진합니다.",
		acceptVeto: "거부권 동의",
		refuseVeto: "거부권 거절",
		vetoAccepted: "거부권 동의",
		vetoRefused: "거부권 거절",
		peekHint: "왼쪽부터 정책 더미 위의 세 장을 확인하세요.",
		confirmPeek: "정책 더미에 돌려놓기",
		investigate: "조사하기",
		appoint: "지명하기",
		execute: "처형하기",
		targetHint: "테이블에서 플레이어를 선택하세요.",
		waitingFor: (name: string) => `${name}님의 결정을 기다리는 중`,
		waitingBallots: "남은 투표를 기다리는 중",
		executiveFeedback: "대통령 권한을 처리하는 중…",
		roundFeedback: "직전 행동을 처리하는 중…",
		waitingReturns: "플레이어가 결과 확인을 마치기를 기다리는 중입니다.",
		viewingResults: "결과 확인 중",
		endEarlyQuestion:
			"게임을 조기 종료할까요? 생존 플레이어 모두가 동의해야 합니다.",
		endEarlyWaiting: "조기 종료 투표 결과를 기다리는 중입니다.",
		bot: "봇",
		botEndEarlyQuestion:
			"테스트 게임을 조기 종료할까요? 생존한 실제 플레이어 모두가 동의해야 합니다.",
		leaveLosesMatch:
			"방을 나갈까요? 아직 생존 중이므로 방을 나가면 게임이 종료됩니다.",
		sound: "게임 효과음",
		timeExpired: "시간이 초과되었습니다.",
		voteTimeoutHint: "시간이 지나면 미투표는 찬성으로 처리됩니다.",
		history: "게임 기록",
		returnToRoom: "대기실로 돌아가기",
		closedMatch: "게임 종료",
		forfeit: "생존 플레이어가 게임을 떠났습니다.",
		aborted: "플레이어들이 게임 조기 종료에 동의했습니다.",
		policyWin: "승리에 필요한 정책이 모두 통과되었습니다.",
		hitlerElected: (name: string) =>
			`히틀러인 ${name}님이 총리로 선출되었습니다.`,
		hitlerExecuted: (name: string) => `히틀러인 ${name}님이 처형되었습니다.`,
		candidate: (name: string) => `${name}님이 총리 후보로 지명되었습니다.`,
		newPresident: (name: string) => `${name}님이 대통령 후보가 되었습니다.`,
		specialPresident: (name: string) =>
			`${name}님이 특별 선거의 대통령 후보가 되었습니다.`,
		policyDealt: (name: string) => `${name}님에게 정책 세 장 배부`,
		policyHandoff: (name: string) => `${name}님에게 정책 두 장 전달`,
		policyEnacted: (party: string) => `${party} 정책 통과`,
		chaos: (party: string) => `혼란 · ${party} 정책 통과`,
		tracker: (value: number) => `선거 실패 표시 ${value}/3`,
		replenish: "정책 더미를 다시 섞었습니다",
		powerEarned: (power: string) => `${power} 권한 부여`,
		powerUsed: (power: string, name: string) => `${power} · ${name}`,
		powerFeedback: {
			"policy-peek": (player: string) => `${player} 님이 정책을 엿봤습니다`,
			"investigate-loyalty": (player: string, target: string) =>
				`${player} 님이 ${target} 님의 당적을 조사했습니다`,
			"special-election": (player: string, target: string) =>
				`${player} 님이 특별 선거에 ${target} 님을 지명했습니다`,
			execution: (player: string, target: string) =>
				`${player} 님이 ${target} 님을 처형했습니다`,
		},
		vetoRequested: "거부권 요청",
		frozen: "게임에 다시 연결하는 중…",
		rejectedAction: "이 행동은 이제 할 수 없습니다. 테이블을 새로 고쳤습니다.",
		invalidChoice: "선택할 수 없습니다. 다른 항목을 선택하세요.",
	},
};

export const secretHitlerText = {
	en: {
		membership: "Party Membership",
		hidden: "Face down",
		role: { liberal: "Liberal", fascist: "Fascist", hitler: "Hitler" },
		roleSetup: (
			players: number,
			{
				liberal,
				fascist,
				hitler,
			}: { liberal: number; fascist: number; hitler: number },
		) =>
			`${players}-player setup · ${liberal} Liberals · ${fascist} ${fascist === 1 ? "Fascist" : "Fascists"} · ${hitler} Hitler`,
		policy: { liberal: "Liberal policy", fascist: "Fascist policy" },
		office: { president: "President", chancellor: "Chancellor" },
		vote: { yes: "Ja!", no: "Nein" },
		draw: "Draw pile",
		discard: "Discard pile",
		tracker: "Election Tracker",
		folder: "Policy folder",
		playerCount: (count: string) => `${count} players`,
		enacted: (current: number, total: number) =>
			`${current} of ${total} policies enacted`,
		fascistSlot: (number: number) => `Fascist policy ${number}`,
		enactedSlot: "Enacted",
		fascistEffects: {
			none: [
				"No executive action",
				"Enacting this policy grants the President no power.",
			],
			"policy-peek": [
				"Policy Peek",
				"The President privately looks at the top three policies and returns them to the deck in the same order.",
			],
			"investigate-loyalty": [
				"Investigate Loyalty",
				"The President privately checks another player’s Party Membership. Each player can be investigated only once.",
			],
			"special-election": [
				"Call Special Election",
				"The President chooses another player as the next Presidential Candidate. After the special election round, regular rotation resumes clockwise from the President who called it.",
			],
			execution: [
				"Execution",
				"The President removes one player from the game. If that player is Hitler, the Liberals win immediately.",
			],
			"execution-and-veto": [
				"Execution and veto unlock",
				"The President must execute one player. From the next Legislative Session onward, the Chancellor can request a veto and the President must agree for it to take effect.",
			],
			victory: [
				"Fascists win",
				"Enacting the sixth Fascist policy ends the game immediately in a Fascist victory.",
			],
		},
		cards: (count: number) => `${count} ${count === 1 ? "card" : "cards"}`,
		victory: { liberal: "Liberals win", fascist: "Fascists win" },
	},
	ko: {
		membership: "당원증",
		hidden: "뒷면",
		role: { liberal: "자유주의자", fascist: "파시스트", hitler: "히틀러" },
		roleSetup: (
			players: number,
			{
				liberal,
				fascist,
				hitler,
			}: { liberal: number; fascist: number; hitler: number },
		) =>
			`${players}인 구성 · 자유주의자 ${liberal}명 · 파시스트 ${fascist}명 · 히틀러 ${hitler}명`,
		policy: { liberal: "자유주의 정책", fascist: "파시스트 정책" },
		office: { president: "대통령", chancellor: "총리" },
		vote: { yes: "찬성 (Ja!)", no: "반대 (Nein)" },
		draw: "정책 더미",
		discard: "버린 정책 더미",
		tracker: "선거 실패 표시",
		folder: "정책 서류철",
		playerCount: (count: string) => `${count}인`,
		enacted: (current: number, total: number) =>
			`정책 ${total}개 중 ${current}개 통과`,
		fascistSlot: (number: number) => `파시스트 정책 ${number}번째 칸`,
		enactedSlot: "통과됨",
		fascistEffects: {
			none: [
				"대통령 권한 없음",
				"이 정책이 통과되어도 대통령에게 별도의 권한이 주어지지 않습니다.",
			],
			"policy-peek": [
				"정책 엿보기",
				"대통령은 정책 더미 맨 위의 타일 3장을 몰래 확인한 뒤 같은 순서로 돌려놓습니다.",
			],
			"investigate-loyalty": [
				"당적 조사",
				"대통령은 다른 플레이어 한 명의 당원증을 몰래 확인합니다. 각 플레이어는 한 번만 조사할 수 있습니다.",
			],
			"special-election": [
				"특별 선거 소집",
				"대통령은 다른 플레이어 한 명을 다음 대통령 후보로 지명합니다. 특별 선거 라운드가 끝나면 특별 선거를 소집한 대통령의 다음 자리부터 시계 방향으로 순서를 이어갑니다.",
			],
			execution: [
				"처형",
				"대통령은 플레이어 한 명을 게임에서 제외합니다. 그 플레이어가 히틀러라면 자유주의자가 즉시 승리합니다.",
			],
			"execution-and-veto": [
				"처형 및 거부권 해제",
				"대통령은 플레이어 한 명을 처형합니다. 다음 입법 단계부터 총리는 거부권을 요청할 수 있으며 대통령이 동의해야 거부권이 발동합니다.",
			],
			victory: [
				"파시스트 승리",
				"여섯 번째 파시스트 정책이 통과되면 게임이 즉시 끝나고 파시스트가 승리합니다.",
			],
		},
		cards: (count: number) => `카드 ${count}장`,
		victory: { liberal: "자유주의자 승리", fascist: "파시스트 승리" },
	},
};

export const secretHitlerRules = {
	en: {
		intro:
			"Elect governments, pass policies, and work out who is on your side.",
		topics: {
			winning: "Winning",
			setup: "Your role",
			election: "Election",
			legislation: "Legislative Session",
			powers: "Presidential powers",
			chaos: "Election Tracker and chaos",
			veto: "Veto",
		},
		win: {
			liberal: ["Pass 5 Liberal policies.", "Execute Hitler."],
			fascist: [
				"Pass 6 Fascist policies.",
				"Elect Hitler Chancellor with 3 or more Fascist policies already on the board.",
			],
		},
		winEither: "A team wins immediately when either of its conditions is met.",
		roleCounts: "Secret roles by starting player count",
		players: "Players",
		ordinaryFascists: "Ordinary Fascists",
		setup:
			"When the table opens, check your private role and any revealed teammates.",
		hitlerMembership: "Hitler’s Party Membership is Fascist.",
		knowledge: [
			"Liberals see only their own cards.",
			"Ordinary Fascists see their teammates and Hitler.",
		],
		hitlerVisibility: "Hitler sees the other Fascist only in 5–6 player games.",
		nomination:
			"If you’re the Presidential Candidate, choose an eligible Chancellor. Candidacy normally rotates clockwise.",
		termLimits:
			"The last elected President and Chancellor can’t be nominated for Chancellor. With 5 or fewer players left, only the last elected Chancellor is barred.",
		ballots:
			"Everyone still in votes Ja! or Nein. All votes are revealed together. A Ja! majority elects both candidates. A tie or a Nein majority fails.",
		legislativeSteps: [
			{
				title: "President · 3 options",
				detail: "Choose one policy to discard privately.",
			},
			{
				title: "Chancellor · 2 options",
				detail: "Choose one of the two remaining policies to enact.",
			},
			{
				title: "Public result · 1 policy",
				detail: "The enacted policy appears on its track.",
			},
		],
		legislativePrivacy:
			"During legislation, don’t discuss or signal your choices. Afterward, players may bluff about what they saw.",
		executive:
			"If the government passes a Fascist policy with a power, the President uses it before the next election. Hover or tap a slot for details.",
		tracker:
			"A failed election or accepted veto advances the tracker. Any enacted policy resets it.",
		chaos:
			"At 3, the top policy passes automatically and term limits reset. Presidential powers are skipped.",
		veto: "Once 5 Fascist policies have passed, the Chancellor can request a veto. If the President agrees, both policies are discarded. If the President refuses, the Chancellor chooses one to enact.",
		source: "Official tabletop rulebook (PDF)",
	},
	ko: {
		intro: "정부를 선출하고 정책을 통과시키며 누가 같은 편인지 알아내세요.",
		topics: {
			winning: "승리 조건",
			setup: "내 역할",
			election: "선거",
			legislation: "입법 단계",
			powers: "대통령 권한",
			chaos: "선거 실패 표시와 혼란",
			veto: "거부권",
		},
		win: {
			liberal: ["자유주의 정책 5개를 통과시킵니다.", "히틀러를 처형합니다."],
			fascist: [
				"파시스트 정책 6개를 통과시킵니다.",
				"파시스트 정책이 이미 3개 이상 통과된 상태에서 히틀러를 총리로 선출합니다.",
			],
		},
		winEither: "각 팀은 두 조건 중 하나만 충족해도 즉시 승리합니다.",
		roleCounts: "시작 인원별 비밀 역할",
		players: "인원",
		ordinaryFascists: "일반 파시스트",
		setup: "게임이 시작되면 내 비밀 역할과 보이는 팀원을 확인하세요.",
		hitlerMembership: "히틀러의 당적은 파시스트입니다.",
		knowledge: [
			"자유주의자는 자신의 카드만 볼 수 있습니다.",
			"일반 파시스트는 다른 파시스트와 히틀러를 볼 수 있습니다.",
		],
		hitlerVisibility:
			"히틀러는 5~6인 게임에서만 다른 파시스트를 볼 수 있습니다.",
		nomination:
			"대통령 후보라면 자격이 있는 총리 후보를 지명하세요. 대통령 후보는 보통 시계 방향으로 돌아갑니다.",
		termLimits:
			"직전에 선출된 대통령과 총리는 다음 총리 후보가 될 수 없습니다. 남은 플레이어가 5명 이하라면 직전에 선출된 총리만 제한됩니다.",
		ballots:
			"남은 플레이어 모두가 찬성(Ja!) 또는 반대(Nein)에 투표합니다. 모든 표는 동시에 공개됩니다. 찬성이 과반이면 두 후보가 선출되며, 동수이거나 반대가 과반이면 부결됩니다.",
		legislativeSteps: [
			{
				title: "대통령 · 정책 3장",
				detail: "버릴 정책 1장을 비공개로 고르세요.",
			},
			{
				title: "총리 · 정책 2장",
				detail: "남은 정책 중 통과시킬 1장을 고르세요.",
			},
			{
				title: "공개 결과 · 정책 1장",
				detail: "통과된 정책이 해당 보드에 표시됩니다.",
			},
		],
		legislativePrivacy:
			"입법 중에는 정책에 대해 정보를 주고받지 마세요. 입법이 끝나면 본 내용에 대해 거짓말을 할 수 있습니다.",
		executive:
			"정부가 권한이 있는 파시스트 정책을 통과시키면 대통령이 다음 선거 전에 그 권한을 사용합니다. 칸에 마우스를 올리거나 눌러 자세히 보세요.",
		tracker:
			"선거가 부결되거나 거부권이 승인되면 표시가 한 칸 전진합니다. 정책이 통과되면 0으로 돌아갑니다.",
		chaos:
			"표시가 3에 도달하면 맨 위의 정책이 자동으로 통과되고 지명 제한이 해제됩니다. 대통령 권한은 발동하지 않습니다.",
		veto: "파시스트 정책 5개가 통과되면 총리는 거부권을 요청할 수 있습니다. 대통령이 동의하면 두 정책이 모두 폐기됩니다. 대통령이 거부하면 총리는 한 장을 골라 통과시킵니다.",
		source: "공식 보드게임 규칙서 (영문 PDF)",
	},
};
