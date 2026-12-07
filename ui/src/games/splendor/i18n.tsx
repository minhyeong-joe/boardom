import type { ReactNode } from "react";
import type { SplendorGem } from "../../../../shared/splendor-match";

export type GemName = SplendorGem | "gold";

export const splendorCatalogText = {
	title: { en: "Splendor", ko: "스플렌더" },
	description: {
		en: "Collect gems and buy development cards that make later purchases cheaper. Build a portfolio that earns prestige and attracts nobles.",
		ko: "보석을 모아 개발 카드를 사세요. 카드가 늘어날수록 구매 비용을 줄이고 귀족의 방문을 받아 명성 점수를 얻을 수 있습니다.",
	},
};

const en = {
	prestige: "Prestige",
	permanentBonus: "Permanent bonus",
	cost: "Cost",
	requirements: "Requirements",
	catherine: "Catherine de’ Medici",
	historyAveragePrestige: "Average prestige",
	historyPrestige: "prestige",
	purchasedDevelopments: "Purchased developments",
	historyTier: "Tier",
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
	permanentBonus: "영구 보너스",
	cost: "비용",
	requirements: "방문 조건",
	catherine: "카트린 드 메디시스",
	historyAveragePrestige: "평균 명성 점수",
	historyPrestige: "명성 점수",
	purchasedDevelopments: "구매한 개발 카드",
	historyTier: "단계",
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
export const splendorGems = Object.keys(en.gems) as GemName[];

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
	waitingForRooms: "The room list will refresh when connected.",
	gameConnecting: "Connecting to Splendor…",
	connectionUnavailable: "Could not connect to the Splendor server.",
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
	waitingForRooms: "연결되면 방 목록이 갱신됩니다.",
	gameConnecting: "스플렌더에 연결 중…",
	connectionUnavailable: "스플렌더 서버에 연결하지 못했습니다.",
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
	nobles: "Nobles",
	supply: "Gem supply",
	reserved: "Reserved cards",
	developments: "Development cards",
	ownedGems: "Your gems",
	prestige: "Prestige",
	hostBadge: "Host",
	emptyCards: "No development cards",
	emptyReservations: "No reserved cards",
	personalArea: (name: string) => `${name}’s area`,
	start: "Start game",
	firstTurn: (name: string) => `${name} goes first`,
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
	nobles: "귀족",
	supply: "보석 공급처",
	reserved: "예약한 카드",
	developments: "개발 카드",
	ownedGems: "보유한 보석",
	prestige: "명성 점수",
	hostBadge: "방장",
	emptyCards: "획득한 개발 카드가 없습니다.",
	emptyReservations: "예약한 카드가 없습니다.",
	personalArea: (name) => `${name}님의 영역`,
	start: "게임 시작",
	firstTurn: (name) => `${name}님이 먼저 시작합니다.`,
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
			This card discounts every future purchase by{" "}
			{bonus}.
		</>
	),
	cardCost: (cost: ReactNode) => (
		<>
			This card costs {cost}{" "}
			before discounts.
		</>
	),
	intro: "Collect gems to buy development cards. Your cards make future purchases cheaper and attract nobles. Earn the most prestige to win.",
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
			Buy a face-up card or a card you reserved. Apply your{" "}
			<strong>permanent bonuses</strong>, then pay the
			remaining cost. Spent tokens return to the supply. Each{" "}
			{gold} can stand in for any gem, even if
			you have that gem.
		</>
	),
	refill: "When someone buys or reserves a face-up card, the market refills from that tier if its deck has cards left.",
	tokenLimit: (gold: ReactNode) => (
		<>
			Your end-of-turn limit is <strong>10 tokens</strong>,
			including {gold}. If you exceed it, choose which
			tokens to return.
		</>
	),
	discountExample: (bonuses: ReactNode, cost: ReactNode) => (
		<>
			Bonuses of the same color <strong>add up</strong>. With{" "}
			{bonuses} in bonuses, this card
			costs{" "}
			{cost}. If
			bonuses cover the full cost, the card is free.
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
			이 카드는 이후 구매마다 {bonus}만큼 비용을
			줄여 줍니다.
		</>
	),
	cardCost: (cost: ReactNode) => (
		<>
			할인 전에는 {cost}의 비용이
			필요합니다.
		</>
	),
	intro: "보석을 모아 개발 카드를 구매하세요. 개발 카드를 모으면 다음 구매 비용이 줄고 귀족의 방문을 받을 수 있습니다. 명성 점수가 가장 높은 플레이어가 승리합니다.",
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
			공개 카드나 내가 예약한 카드 1장을 구매합니다. 보유한{" "}
			<strong>영구 보너스</strong>로 비용을 줄이고 남은 비용을
			지불합니다. 사용한 토큰은 공급처로 돌아갑니다.{" "}
			{gold} 토큰 1개는 해당 색 보석을 보유하고
			있어도 원하는 색의 보석 1개로 사용할 수 있습니다.
		</>
	),
	refill: "공개 카드를 구매하거나 예약하면 같은 레벨의 더미에서 카드가 보충됩니다. 더미가 비면 빈자리가 그대로 남습니다.",
	tokenLimit: (gold: ReactNode) => (
		<>
			차례가 끝날 때 {gold} 토큰을 포함해{" "}
			<strong>최대 10개</strong>까지 보유할 수 있습니다. 초과하면
			돌려줄 토큰을 고릅니다.
		</>
	),
	discountExample: (bonuses: ReactNode, cost: ReactNode) => (
		<>
			같은 색의 보너스는 <strong>합산</strong>합니다.{" "}
			{bonuses} 보너스가 있으면 비용은{" "}
			{cost}
			입니다. 비용을 모두 보너스로 충당하면 토큰 없이 구매할 수
			있습니다.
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
