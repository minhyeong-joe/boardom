import type { ReactNode } from "react";
import type { SplendorToken } from "../../../../shared/splendor-room.mjs";

export type GemName = SplendorToken;

export const splendorCatalogText = {
	title: { en: "Splendor", ko: "스플렌더" },
	description: {
		en: "Collect gems and buy development cards that give you permanent gems for future purchases. Earn prestige and attract nobles.",
		ko: "보석을 모아 개발 카드를 사세요. 개발 카드는 다음 구매에 쓸 수 있는 영구 보석을 제공하고 귀족의 방문과 명성 점수에도 도움이 됩니다.",
	},
};

const en = {
	prestige: "Prestige",
	permanentBonus: "Permanent gem",
	cost: "Cost",
	requirements: "Requirements",
	nobleNames: {
		catherine: "Catherine de’ Medici", elisabeth: "Elisabeth of Austria", isabella: "Isabella I of Castile",
		machiavelli: "Niccolò Machiavelli", suleiman: "Suleiman the Magnificent", anne: "Anne of Brittany",
		charles: "Charles V", francis: "Francis I of France", henry: "Henry VIII", mary: "Mary Stuart",
	},
	historyAveragePrestige: "Average prestige",
	claimedNobles: "Claimed nobles",
	yourTurn: "Your turn",
	developmentCards: "Development cards",
	nobles: "Nobles",
	winning: "Winning",
	important: "Important",
	reminder: "Reminder",
	level: (tier: number) => `Level ${tier}`,
	gems: {
		diamond: "Diamond",
		sapphire: "Sapphire",
		emerald: "Emerald",
		ruby: "Ruby",
		onyx: "Onyx",
		gold: "Gold",
	} satisfies Record<GemName, string>,
};

const ko: typeof en = {
	prestige: "명성 점수",
	permanentBonus: "영구 보석",
	cost: "비용",
	requirements: "방문 조건",
	nobleNames: {
		catherine: "카트린 드 메디시스", elisabeth: "오스트리아의 엘리자베트", isabella: "카스티야의 이사벨 1세",
		machiavelli: "니콜로 마키아벨리", suleiman: "쉴레이만 대제", anne: "브르타뉴의 안",
		charles: "카를 5세", francis: "프랑수아 1세", henry: "헨리 8세", mary: "메리 스튜어트",
	},
	historyAveragePrestige: "평균 명성 점수",
	claimedNobles: "방문한 귀족",
	yourTurn: "내 차례",
	developmentCards: "개발 카드",
	nobles: "귀족",
	winning: "승리 조건",
	important: "중요",
	reminder: "참고",
	level: (tier: number) => `${tier}레벨`,
	gems: {
		diamond: "다이아몬드",
		sapphire: "사파이어",
		emerald: "에메랄드",
		ruby: "루비",
		onyx: "오닉스",
		gold: "황금",
	} satisfies Record<GemName, string>,
};

export const splendorText = { en, ko };

const lobbyEn = {
	lobby: "Lobby",
	close: "Close",
	rooms: "Rooms",
	searchRooms: "Search rooms",
	createRoom: "Create room",
	create: "Create",
	roomSettings: "Room settings",
	roomInfo: "Room information",
	settings: "Settings",
	leave: "Leave",
	roomName: "Room name",
	roomNameRequired: "Enter a room name.",
	maxPlayers: "Maximum players",
	minimumRoomPlayers: (count: number) => `(at least ${count} players are already seated)`,
	host: "Host",
	players: "Players",
	firstPlayerMode: "First player",
	status: "Status",
	access: "Access",
	spectators: "Spectators",
	allowSpectators: "Allow spectators",
	waiting: "Waiting",
	private: "Private",
	public: "Public",
	noRooms: "No rooms found",
	roomConnecting: "Connecting to room…",
	roomsAvailable: (count: number) => `${count} room${count === 1 ? "" : "s"} available`,
	defaultRoomName: (name: string) => `${name}’s Room`,
	join: "Join",
	joinAsSpectator: "Spectate",
	joinRoom: "Join room",
	password: "Room password",
	changeRoomPassword: "Change room password",
	publicRoomHint: "(leave blank for a public room)",
	optionalPassword: "Optional password",
	firstPlayerModeHelp: "How the first player is chosen",
	hostMustPlay: "Take a seat before turning off spectating.",
	removeSpectatorsConfirm: "Remove all spectators from this room?",
	confirm: "Confirm",
	save: "Save",
	inProgress: "In progress",
	gameOver: "Finished",
	existingRoom: "You already have a room.",
	returnToRoom: "Return to room",
	backToLobby: "Back to lobby",
	leaveRoom: "Leave room",
	ready: "Ready",
	notReady: "Not ready",
	reconnecting: "Reconnecting…",
	returnToPlay: "Take a seat",
	roomRequestTimeout: "The room request timed out. Please try again.",
	firstPlayerModes: { rotating: "Rotating", randomized: "Randomized", "loser-first": "Loser first" },
	firstPlayerDescriptions: {
		rotating: "The starting seat advances by one each game.",
		randomized: "The first player is chosen randomly each game.",
		"loser-first": "The lowest-placed player from the previous game goes first.",
	},
	errors: {
		WRONG_PASSWORD: "Incorrect room password.",
		ALREADY_IN_ROOM: "You already have a room.",
		ROOM_MEMBERSHIP_UNAVAILABLE: "Could not reserve a seat. If you’re in another room, leave it first.",
		ROOM_NOT_FOUND: "This room is no longer available.",
		ROOM_FULL: "This room is full.",
		GAME_IN_PROGRESS: "The game has already started.",
		NOT_IN_ROOM: "Your place in this room is no longer available.",
		INVALID_PAYLOAD: "Check the room settings and try again.",
		REPLACED: "Your room was opened in another tab.",
		KICKED: "You were removed from the room.",
		SPECTATING_DISABLED: "The host turned off spectating.",
		default: "The room request could not be completed.",
	},
};

const lobbyKo: typeof lobbyEn = {
	lobby: "로비",
	close: "닫기",
	rooms: "방 목록",
	searchRooms: "방 검색",
	createRoom: "방 만들기",
	create: "만들기",
	roomSettings: "방 설정",
	roomInfo: "방 정보",
	settings: "설정",
	leave: "나가기",
	roomName: "방 이름",
	roomNameRequired: "방 이름을 입력하세요.",
	maxPlayers: "최대 인원",
	minimumRoomPlayers: (count) => `(이미 ${count}명이 참가 중입니다)`,
	host: "방장",
	players: "플레이어",
	firstPlayerMode: "선 플레이어",
	status: "상태",
	access: "공개 설정",
	spectators: "관전자",
	allowSpectators: "관전 허용",
	waiting: "대기 중",
	private: "비공개",
	public: "공개",
	noRooms: "검색 조건에 맞는 방이 없습니다.",
	roomConnecting: "방에 연결 중…",
	roomsAvailable: (count) => `이용 가능한 방 ${count}개`,
	defaultRoomName: (name) => `${name}의 방`,
	join: "참가",
	joinAsSpectator: "관전",
	joinRoom: "방 참가",
	password: "방 비밀번호",
	changeRoomPassword: "방 비밀번호 변경",
	publicRoomHint: "(공개 방은 비워 두세요)",
	optionalPassword: "비밀번호 (선택)",
	firstPlayerModeHelp: "선 플레이어 정하는 방법",
	hostMustPlay: "관전을 끄기 전에 플레이어로 참가하세요.",
	removeSpectatorsConfirm: "이 방의 관전자를 모두 내보내시겠습니까?",
	confirm: "확인",
	save: "저장",
	inProgress: "진행 중",
	gameOver: "종료",
	existingRoom: "이미 참가 중인 방이 있습니다.",
	returnToRoom: "방으로 돌아가기",
	backToLobby: "로비로 돌아가기",
	leaveRoom: "방 나가기",
	ready: "준비",
	notReady: "준비 안 됨",
	reconnecting: "다시 연결 중…",
	returnToPlay: "플레이어로 참가",
	roomRequestTimeout: "방 요청 시간이 초과됐습니다. 다시 시도해 주세요.",
	firstPlayerModes: { rotating: "순환", randomized: "무작위", "loser-first": "지난 게임 패자 우선" },
	firstPlayerDescriptions: {
		rotating: "게임마다 시작 자리가 한 칸씩 이동합니다.",
		randomized: "게임마다 선 플레이어를 무작위로 정합니다.",
		"loser-first": "지난 게임에서 순위가 가장 낮았던 플레이어가 먼저 시작합니다.",
	},
	errors: {
		WRONG_PASSWORD: "방 비밀번호가 올바르지 않습니다.",
		ALREADY_IN_ROOM: "이미 참가 중인 방이 있습니다.",
		ROOM_MEMBERSHIP_UNAVAILABLE: "자리를 예약할 수 없습니다. 다른 방에 참가 중이라면 먼저 나가 주세요.",
		ROOM_NOT_FOUND: "이 방은 더 이상 이용할 수 없습니다.",
		ROOM_FULL: "방이 가득 찼습니다.",
		GAME_IN_PROGRESS: "이미 게임이 시작되었습니다.",
		NOT_IN_ROOM: "이 방의 자리는 더 이상 이용할 수 없습니다.",
		INVALID_PAYLOAD: "방 설정을 확인하고 다시 시도해 주세요.",
		REPLACED: "다른 탭에서 방을 열었습니다.",
		KICKED: "방에서 퇴장되었습니다.",
		SPECTATING_DISABLED: "방장이 관전을 끄셨습니다.",
		default: "방 요청을 완료하지 못했습니다.",
	},
};

export const splendorLobbyText = { en: lobbyEn, ko: lobbyKo };

const roomEn = {
	board: "Game board",
	gameSound: "Game sound",
	nobles: "Nobles",
	supply: "Gem supply",
	reserved: "Reserved cards",
	developments: "Development cards",
	ownedGems: "Your gems",
	permanentGemCount: (count: number) => `plus ${count} permanent ${count === 1 ? "gem" : "gems"}`,
	tokenTotal: (count: number, limit: number) => `${count} tokens out of a ${limit}-token limit`,
	affordable: "Affordable",
	prestige: "Prestige",
	hostBadge: "Host",
	emptyCards: "No development cards",
	emptyReservations: "No reserved cards",
	visitedNobles: "Visited nobles",
	emptyVisitedNobles: "No noble visits yet",
	legacyArtwork: "This older match did not record the exact card.",
	developmentCollection: (name: string) => `${name}’s development cards`,
	openDevelopmentStack: (color: string, count: number) => `View developments. ${color} stack, ${count} cards.`,
	blindReservation: "Reserved from the deck",
	privateReservation: "Only you can see this card.",
	personalArea: (name: string) => `${name}’s area`,
	start: "Start game",
	turn: (name: string) => `${name}’s turn`,
	currentTurn: "Current turn",
	round: (number: number) => `Round ${number}`,
	finalRound: "Final round",
	deckCount: (tierLabel: string, count: number) => `${tierLabel} deck, ${count} remaining`,
	gameSyncing: "Syncing the game…",
	needPlayers: "At least two seated players are needed.",
	noSpectators: "No spectators",
	waitingForReady: "All seated players must be connected and ready.",
	chat: "Chat",
	chatMessage: "Message",
	send: "Send",
	history: "Game history",
	noHistory: "No game events yet.",
	failedMessage: "The message could not be sent.",
	chatActivity: {
		join: (name: string) => `${name} joined the room.`,
		leave: (name: string) => `${name} left the room.`,
		kicked: (name: string) => `${name} was removed from the room.`,
		role: (name: string) => `${name} changed roles.`,
		ready: (name: string) => `${name} changed readiness.`,
	},
	started: (name: string) => `Game started. ${name} goes first.`,
	leaveConfirm: "Leave this room?",
	leaveInProgress: "Leaving will end the current game. Are you sure you want to leave?",
};

const roomKo: typeof roomEn = {
	board: "게임 보드",
	gameSound: "게임 효과음",
	nobles: "귀족",
	supply: "보석 공급처",
	reserved: "예약한 카드",
	developments: "개발 카드",
	ownedGems: "보유한 보석",
	permanentGemCount: (count) => `영구 보석 ${count}개 추가`,
	tokenTotal: (count, limit) => `보유 토큰 ${count}개, 한도 ${limit}개`,
	affordable: "구매 가능",
	prestige: "명성 점수",
	hostBadge: "방장",
	emptyCards: "획득한 개발 카드가 없습니다.",
	emptyReservations: "예약한 카드가 없습니다.",
	visitedNobles: "방문한 귀족",
	emptyVisitedNobles: "아직 방문한 귀족이 없습니다.",
	legacyArtwork: "이전 경기 기록에는 정확한 카드 정보가 없습니다.",
	developmentCollection: (name) => `${name}님의 개발 카드`,
	openDevelopmentStack: (color, count) => `개발 카드 보기. ${color} 카드 ${count}장.`,
	blindReservation: "덱에서 예약한 카드",
	privateReservation: "이 카드의 앞면은 나만 볼 수 있습니다.",
	personalArea: (name) => `${name}님의 영역`,
	start: "게임 시작",
	turn: (name) => `${name}님의 차례`,
	currentTurn: "현재 차례",
	round: (number) => `${number}라운드`,
	finalRound: "마지막 라운드",
	deckCount: (tierLabel, count) => `${tierLabel} 덱, ${count}장 남음`,
	gameSyncing: "게임 정보를 불러오는 중…",
	needPlayers: "플레이어가 두 명 이상 필요합니다.",
	noSpectators: "관전자가 없습니다.",
	waitingForReady: "모든 플레이어가 연결 및 준비 상태여야 합니다.",
	chat: "채팅",
	chatMessage: "메시지",
	send: "보내기",
	history: "게임 기록",
	noHistory: "아직 게임 기록이 없습니다.",
	failedMessage: "메시지를 보내지 못했습니다.",
	chatActivity: {
		join: (name) => `${name}님이 입장했습니다.`,
		leave: (name) => `${name}님이 퇴장했습니다.`,
		kicked: (name) => `${name}님이 강제 퇴장했습니다.`,
		role: (name) => `${name}님이 역할을 변경했습니다.`,
		ready: (name) => `${name}님이 준비 상태를 변경했습니다.`,
	},
	started: (name) => `게임이 시작되었습니다. ${name}님이 먼저 시작합니다.`,
	leaveConfirm: "이 방에서 나가시겠습니까?",
	leaveInProgress: "방을 나가면 현재 게임이 종료됩니다. 정말 방을 나가시겠습니까?",
};

export const splendorRoomText = { en: roomEn, ko: roomKo };

const reviewEn = {
	unknownPlayer: "Player",
	taken: "Took gems",
	returned: "Returned gems",
	reservedMarket: (player: string) => `${player} reserved a market card`,
	reservedDeck: (player: string) => `${player} reserved from the deck`,
	boughtMarket: (player: string, paid: boolean) => `${player} bought a market card ${paid ? "with" : "without spending tokens"}`,
	boughtReserved: (player: string, paid: boolean) => `${player} bought a reserved card ${paid ? "with" : "without spending tokens"}`,
	nobleVisited: (player: string, noble: string) => `${noble} visited ${player}`,
	prestigeEarned: (points: number) => `+${points} prestige`,
	passed: "Passed",
	results: "Match results",
	viewResults: "View results",
	interrupted: "A player left before the match finished.",
	discarded: "The match ended early.",
	sessionExpired: "Your room session expired before the match finished.",
};

const reviewKo: typeof reviewEn = {
	unknownPlayer: "플레이어",
	taken: "보석 가져옴",
	returned: "보석 반납함",
	reservedMarket: (player) => `${player}님이 시장의 카드를 예약함`,
	reservedDeck: (player) => `${player}님이 덱에서 카드를 예약함`,
	boughtMarket: (player, paid) => `${player}님이 시장의 카드를 구매함 · ${paid ? "지불한 보석" : "토큰 사용 없음"}`,
	boughtReserved: (player, paid) => `${player}님이 예약한 카드를 구매함 · ${paid ? "지불한 보석" : "토큰 사용 없음"}`,
	nobleVisited: (player, noble) => `${noble}이(가) ${player}님을 방문함`,
	prestigeEarned: (points) => `명성 +${points}`,
	passed: "차례를 넘김",
	results: "경기 결과",
	viewResults: "결과 보기",
	interrupted: "경기가 끝나기 전에 플레이어가 나갔습니다.",
	discarded: "경기가 조기 종료되었습니다.",
	sessionExpired: "경기가 끝나기 전에 방 세션이 만료되었습니다.",
};

export const splendorReviewText = { en: reviewEn, ko: reviewKo };

const turnResolutionEn = {
	returnTitle: "Return excess gems",
	returnHint: (limit: number) => `Choose gems from your inventory to return to the supply. You can keep up to ${limit} tokens, including gold.`,
	viewMarket: "View market",
	resumeReturn: "Resume gem return",
	returnProgress: (selected: number, required: number) => `${selected} of ${required} gems selected to return`,
	remaining: (count: number) => `${count} left to select`,
	held: (count: number) => `${count} held`,
	returnOne: (gem: string) => `Return one ${gem}`,
	undoReturn: (gem: string) => `Keep one ${gem}`,
	confirmReturn: "Return gems",
	nobleTitle: "Choose a noble",
	nobleHint: "More than one noble can visit you. Choose one to receive their prestige.",
	confirmNoble: "Confirm noble",
	passTitle: "Pass your turn",
	passHint: "You have no legal moves this turn.",
	confirmPass: "Pass turn",
	actionFailed: "That choice could not be applied. Try again.",
	actionTimeout: "The server did not confirm your choice. Try again.",
};

const turnResolutionKo: typeof turnResolutionEn = {
	returnTitle: "초과 보석 반납",
	returnHint: (limit) => `보유한 보석 중 공급처에 반납할 보석을 선택하세요. 황금을 포함해 토큰을 최대 ${limit}개까지 보유할 수 있습니다.`,
	viewMarket: "시장 보기",
	resumeReturn: "보석 반납 계속하기",
	returnProgress: (selected, required) => `반납할 보석 ${required}개 중 ${selected}개 선택`,
	remaining: (count) => `${count}개 더 선택`,
	held: (count) => `${count}개 보유`,
	returnOne: (gem) => `${gem} 1개 반납 선택`,
	undoReturn: (gem) => `${gem} 1개 반납 선택 취소`,
	confirmReturn: "보석 반납",
	nobleTitle: "방문할 귀족 선택",
	nobleHint: "여러 귀족이 방문할 수 있습니다. 명성 점수를 받을 귀족 한 명을 선택하세요.",
	confirmNoble: "귀족 선택 확인",
	passTitle: "차례 넘기기",
	passHint: "이번 차례에는 할 수 있는 행동이 없습니다.",
	confirmPass: "차례 넘기기",
	actionFailed: "선택을 적용할 수 없습니다. 다시 시도하세요.",
	actionTimeout: "서버에서 선택을 확인하지 못했습니다. 다시 시도하세요.",
};

export const splendorTurnResolutionText = { en: turnResolutionEn, ko: turnResolutionKo };

const takeGemsEn = {
	title: "Take gems",
	goldHelp: "Gold. Take one when reserving a card, if available.",
	stack: (name: string, available: number, selected: number) =>
		`${name}. ${available} available. ${selected} selected.`,
	unselect: (name: string) => `Remove ${name} from selection`,
	quantity: "Quantity",
	gemCount: (count: number) => `${count} ${count === 1 ? "gem" : "gems"}`,
	pairUnavailable: "You need at least 4 gems in that stack to take two.",
	useDifferentColor: "Choose a different color, or remove the other selection to take a pair.",
	takeRejected: "That selection is no longer available.",
	takeTimeout: "Couldn’t confirm the selection. Try again.",
};

const takeGemsKo: typeof takeGemsEn = {
	title: "보석 가져오기",
	goldHelp: "황금. 카드를 예약할 때 공급처에 남아 있으면 1개를 받습니다.",
	stack: (name, available, selected) => `${name}. ${available}개 남음. ${selected}개 선택됨.`,
	unselect: (name) => `${name} 선택 취소`,
	quantity: "수량",
	gemCount: (count) => `${count}개`,
	pairUnavailable: "같은 색 보석 2개를 가져오려면 그 색이 4개 이상 남아 있어야 합니다.",
	useDifferentColor: "다른 색을 선택하거나, 같은 색 2개를 가져오려면 나머지 선택을 취소하세요.",
	takeRejected: "이 보석 조합은 더 이상 가져갈 수 없습니다.",
	takeTimeout: "보석 선택을 확인하지 못했습니다. 다시 시도하세요.",
};

export const splendorTakeGemsText = { en: takeGemsEn, ko: takeGemsKo };

const cardActionsEn = {
	buy: "Buy card",
	reserve: "Reserve card",
	reserveFromDeck: (level: string) => `Reserve from the ${level} deck`,
	blindCard: "You’ll see the card after it’s added to your reservations.",
	goldAvailable: "+1 Gold on reserve",
	noGold: "No Gold available on reserve",
	reservationLimit: "You already have 3 reserved cards.",
	bonus: "Bonus",
	choosePayment: "Choose payment",
	confirmPayment: "Confirm purchase",
	cannotAfford: "You don’t have enough gems to buy this card.",
	paymentHint: "Reduce a gem payment to spend gold in its place.",
	useMore: (gem: string) => `Spend one more ${gem}`,
	useLess: (gem: string) => `Use gold instead of one ${gem}`,
	cardUnavailable: "This card is no longer available.",
	paymentRejected: "That payment is no longer valid.",
	actionFailed: "That action is no longer available.",
	actionTimeout: "Couldn’t confirm the card action. Try again.",
};

const cardActionsKo: typeof cardActionsEn = {
	buy: "카드 구매",
	reserve: "카드 예약",
	reserveFromDeck: (level) => `${level} 덱에서 카드 예약`,
	blindCard: "예약한 카드 목록에 추가된 후 카드를 볼 수 있습니다.",
	goldAvailable: "예약 시 황금 +1",
	noGold: "예약 시 받을 황금 없음",
	reservationLimit: "이미 카드 3장을 예약했습니다.",
	bonus: "보너스",
	choosePayment: "지불할 토큰 선택",
	confirmPayment: "구매 확인",
	cannotAfford: "이 카드를 구매할 보석이 부족합니다.",
	paymentHint: "보석 사용량을 줄이면 그만큼 황금으로 지불합니다.",
	useMore: (gem) => `${gem} 1개 더 사용`,
	useLess: (gem) => `${gem} 1개 대신 황금 사용`,
	cardUnavailable: "이 카드는 더 이상 사용할 수 없습니다.",
	paymentRejected: "이 토큰 조합으로는 지불할 수 없습니다.",
	actionFailed: "이 행동은 더 이상 수행할 수 없습니다.",
	actionTimeout: "카드 행동을 확인할 수 없습니다. 다시 시도하세요.",
};

export const splendorCardActionsText = { en: cardActionsEn, ko: cardActionsKo };

export function splendorRoomError(language: keyof typeof splendorLobbyText, code: string) {
	const { errors } = splendorLobbyText[language];
	if (code === "NEED_PLAYERS") return splendorRoomText[language].needPlayers;
	if (code === "PLAYERS_NOT_READY") return splendorRoomText[language].waitingForReady;
	return Object.hasOwn(errors, code) ? errors[code as keyof typeof errors] : errors.default;
}

const enRules = {
	cardPrestige: (prestige: number) => (
		<>
			This card adds <strong>{prestige} prestige</strong> to your
			score.
		</>
	),
	cardBonus: (bonus: ReactNode) => (
		<>
			Boardom displays this bonus as {bonus} in your permanent gems.
		</>
	),
	bonusRuleNote: "In the official Splendor rules, each development bonus gives a discount of one gem of its color on future purchases. You spend the same tokens either way.",
	cardCost: (cost: ReactNode) => (
		<>
			This card costs {cost}.
		</>
	),
	intro: "Collect gems to buy development cards. Your cards provide permanent gems for future purchases and attract nobles. Earn the most prestige to win.",
	oneAction: (
		<>
			Choose <strong>exactly one action</strong> on your turn.
		</>
	),
	takeDifferentTitle: "Take gems of different colors",
	takeDifferent: (gold: ReactNode) => (
		<>
			Take one gem token from each of{" "}
			<strong>three different colors</strong>. If fewer colors
			are available, take one of each available color.{" "}
			{gold} is excluded.
		</>
	),
	takeSameTitle: "Take two gems of one color",
	takeSame: (gold: ReactNode) => (
		<>
			Choose a gem color with{" "}
			<strong>at least four tokens</strong> in the supply
			before you take two. {gold} is excluded.
		</>
	),
	reserve: (gold: ReactNode) => (
		<>
			Choose a <strong>face-up card</strong> or secretly draw
			the top card of any tier deck. Take{" "}
			{gold} if available. You can hold{" "}
			<strong>up to three reserved cards</strong>, and buying
			one is the only way to free a slot. Unbought
			reservations carry no penalty.
		</>
	),
	buy: (gold: ReactNode) => (
		<>
			Buy a face-up card or a card you reserved. Count your{" "}
			<strong>permanent gems</strong> toward its printed cost
			and cover the rest with tokens. You keep the permanent gems,
			and spent tokens return to the supply. Each{" "}
			{gold} can stand in for any gem, even if
			you have that gem.
		</>
	),
	refill: "When someone buys or reserves a face-up card, the market refills from that tier if its deck has cards left.",
	tokenLimit: (gold: ReactNode) => (
		<>
			Your end-of-turn limit is <strong>10 tokens</strong>,
			including {gold}. If you exceed it, choose which
			tokens to return. Permanent gems stay with your cards and do
			not count toward the limit.
		</>
	),
	paymentExample: (bonuses: ReactNode, remainder: ReactNode) => (
		<>
			Permanent gems of the same color <strong>add up</strong>. With{" "}
			{bonuses} in permanent gems, you supply{" "}
			{remainder} in tokens for this card. If your permanent gems cover
			the full cost, you can buy the card without spending tokens.
		</>
	),
	nobleVisit: (requirements: ReactNode) => (
		<>
			A noble visits at the end of your turn if your{" "}
			<strong>purchased cards</strong> meet its bonus
			requirements. This noble requires{" "}
			{requirements}{" "}
			in bonuses.
		</>
	),
	noblePrestige: (prestige: number) => (
		<>
			The visit adds{" "}
			<strong>{prestige} prestige</strong> and uses
			neither tokens nor your action.
		</>
	),
	nobleLimit: (
		<>
			You can gain <strong>one noble per turn</strong>. If
			several qualify, choose which one visits.
		</>
	),
	score: "Your score adds up the prestige on your purchased cards and nobles.",
	finalRound: (
		<>
			When someone ends their turn with{" "}
			<strong>15 or more prestige</strong>, finish the current
			round so everyone has taken the same number of turns.
		</>
	),
	winner: (
		<>
			The highest prestige wins. Among players tied on prestige,
			the one with the{" "}
			<strong>fewest purchased development cards</strong> wins. If
			they still tie, they share the win.
		</>
	),
	reserveTitle: "Reserve a card",
	buyTitle: "Buy a card",
};

const koRules: typeof enRules = {
	cardPrestige: (prestige: number) => (
		<>
			이 카드는 <strong>명성 {prestige}점</strong>을 줍니다.
		</>
	),
	cardBonus: (bonus: ReactNode) => (
		<>
			보드옴에서는 이 보너스를 영구 보석 {bonus}로 표시합니다.
		</>
	),
	bonusRuleNote: "스플렌더 공식 규칙에서는 개발 카드의 보너스 1개당 이후 구매 비용이 같은 색 보석 1개만큼 줄어듭니다. 보드옴의 표시 방식으로 계산해도 실제로 지불하는 토큰은 같습니다.",
	cardCost: (cost: ReactNode) => (
		<>
			이 카드의 비용은 {cost}입니다.
		</>
	),
	intro: "보석을 모아 개발 카드를 구매하세요. 개발 카드는 다음 구매에 쓸 영구 보석을 제공하고 귀족의 방문을 받을 수 있게 해 줍니다. 명성 점수가 가장 높은 플레이어가 승리합니다.",
	oneAction: (
		<>
			내 차례에는 다음 행동 중 <strong>하나만</strong> 선택합니다.
		</>
	),
	takeDifferentTitle: "서로 다른 색의 보석 가져오기",
	takeDifferent: (gold: ReactNode) => (
		<>
			<strong>서로 다른 색</strong>의 보석 토큰을 하나씩, 총
			3개 가져옵니다. 남은 색이 3가지보다 적으면 가져올 수
			있는 색마다 하나씩 가져옵니다. {gold}{" "}
			토큰은 제외합니다.
		</>
	),
	takeSameTitle: "같은 색의 보석 2개 가져오기",
	takeSame: (gold: ReactNode) => (
		<>
			공급처에 토큰이 <strong>4개 이상</strong> 남아 있는 보석
			색을 골라 2개 가져옵니다. {gold} 토큰은
			제외합니다.
		</>
	),
	reserve: (gold: ReactNode) => (
		<>
			<strong>공개 카드</strong> 1장을 고르거나 원하는 레벨의
			더미 맨 위 카드 1장을 비공개로 가져옵니다. 황금이 남아
			있으면 {gold} 토큰을 받습니다. 카드는{" "}
			<strong>최대 3장</strong>까지 예약할 수 있으며 구매해야
			자리가 비워집니다. 게임이 끝날 때 남은 예약 카드에
			불이익은 없습니다.
		</>
	),
	buy: (gold: ReactNode) => (
		<>
			공개 카드나 내가 예약한 카드 1장을 구매합니다. 카드에 표시된 비용에{" "}
			<strong>영구 보석</strong>을 먼저 적용하고 나머지는 토큰으로
			지불합니다. 영구 보석은 그대로 보유하고 사용한 토큰은 공급처로 돌아갑니다.{" "}
			{gold} 토큰 1개는 해당 색 보석을 보유하고
			있어도 원하는 색의 보석 1개로 사용할 수 있습니다.
		</>
	),
	refill: "공개 카드를 구매하거나 예약하면 같은 레벨의 더미에서 카드가 보충됩니다. 더미가 비면 빈자리가 그대로 남습니다.",
	tokenLimit: (gold: ReactNode) => (
		<>
			차례가 끝날 때 {gold} 토큰을 포함해{" "}
			<strong>최대 10개</strong>까지 보유할 수 있습니다. 초과하면
			돌려줄 토큰을 고릅니다. 개발 카드의 영구 보석은 이 한도에 포함되지 않습니다.
		</>
	),
	paymentExample: (bonuses: ReactNode, remainder: ReactNode) => (
		<>
			같은 색의 영구 보석은 <strong>합산</strong>합니다.{" "}
			{bonuses}의 영구 보석이 있으면 이 카드를 살 때 토큰은{" "}
			{remainder}를 지불합니다. 영구 보석으로 비용을 모두 충당하면 토큰 없이 구매할 수 있습니다.
		</>
	),
	nobleVisit: (requirements: ReactNode) => (
		<>
			내 차례가 끝날 때 <strong>구매한 카드</strong>의 보너스가
			조건을 충족하면 귀족이 방문합니다. 이 귀족에게는{" "}
			{requirements}{" "}
			보너스가 필요합니다.
		</>
	),
	noblePrestige: (prestige: number) => (
		<>
			귀족은 방문하면{" "}
			<strong>명성 {prestige}점</strong>을 주며
			토큰과 행동은 소모하지 않습니다.
		</>
	),
	nobleLimit: (
		<>
			한 차례에 귀족은 <strong>한 명만</strong> 방문합니다.
			조건을 충족한 귀족이 여러 명이면 한 명을 고릅니다.
		</>
	),
	score: "구매한 개발 카드와 방문한 귀족의 명성 점수를 합산합니다.",
	finalRound: (
		<>
			누군가 차례를 마칠 때 <strong>명성이 15점 이상</strong>이면
			모두 같은 횟수의 차례를 갖도록 현재 라운드를 마칩니다.
		</>
	),
	winner: (
		<>
			명성이 가장 높은 플레이어가 승리합니다. 동점이라면{" "}
			<strong>구매한 개발 카드가 가장 적은</strong> 플레이어가
			승리합니다. 그래도 동점이면 공동 승리합니다.
		</>
	),
	reserveTitle: "카드 예약하기",
	buyTitle: "카드 구매하기",
};

export const splendorRules = { en: enRules, ko: koRules };
