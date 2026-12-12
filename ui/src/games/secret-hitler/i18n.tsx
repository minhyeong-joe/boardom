import type { Language } from "../../i18n/translations";
import { SECRET_HITLER_FIRST_PRESIDENT_MODES } from "../../../../shared/secret-hitler-room.mjs";

export const secretHitlerTitle = { en: "Secret Hitler", ko: "시크릿 히틀러" };

export const secretHitlerRoomText = {
	en: {
		waitingRoom: "Waiting room",
		gameplayPending: "Game play is coming soon.",
		startReady: "The host is seated and all players are ready.",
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
				description: "A random seated player opens each match.",
			},
			rotating: {
				label: "Rotating",
				description: "The host opens the first match. The opening seat then moves clockwise between matches.",
			},
		},
		errors: {
			WRONG_PASSWORD: "Incorrect room password.",
			ROOM_FULL: "There are no player seats available.",
			ROOM_NOT_FOUND: "This room has closed.",
			MAX_PLAYERS_TOO_LOW:
				"The player limit cannot be lower than the number of seated players.",
			NOT_HOST: "Only the host can change room settings.",
			default: "Could not complete the room request. Please try again.",
		},
	},
	ko: {
		waitingRoom: "대기실",
		gameplayPending: "게임 플레이는 추후 추가됩니다.",
		startReady: "방장이 참가했고 모든 플레이어가 준비되었습니다.",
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
				description: "첫 게임은 방장이 대통령으로 시작합니다. 이후 게임에서는 시계 방향으로 첫 대통령이 바뀝니다.",
			},
		},
		errors: {
			WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
			ROOM_FULL: "참가할 수 있는 자리가 없습니다.",
			ROOM_NOT_FOUND: "이 방은 닫혔습니다.",
			MAX_PLAYERS_TOO_LOW: "최대 인원은 현재 참가 인원보다 적을 수 없습니다.",
			NOT_HOST: "방장만 방 설정을 변경할 수 있습니다.",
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

export const secretHitlerText = {
	en: {
		membership: "Party Membership",
		hidden: "Face down",
		role: { liberal: "Liberal", fascist: "Fascist", hitler: "Hitler" },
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
