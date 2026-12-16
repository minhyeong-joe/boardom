export const CODENAMES_GAME_ID = "codenames";
export const CODENAMES_PLAYER_COUNTS = [4, 5, 6, 7, 8];
export const CODENAMES_FIRST_TURNS = ["red-first", "blue-first", "randomized"];
export const CODENAMES_WORD_LANGUAGES = ["en", "ko"];
export const CODENAMES_TEAMS = ["red", "blue"];
export const CODENAMES_WAITING_EVENT = "codenames:waiting";
export const CODENAMES_STARTED_EVENT = "codenames:started";

export function codenamesTeamCapacity(maxPlayers) {
	return Math.ceil(maxPlayers / 2);
}

export function codenamesAutomatedTeam(players, duetTestEnabled) {
	if (
		duetTestEnabled &&
		players.length === 2 &&
		players[0].team &&
		players[0].team === players[1].team
	) {
		return players[0].team === "red" ? "blue" : "red";
	}
	return null;
}

export function codenamesStartIssue(
	players,
	maxPlayers,
	hostUserId,
	duetTestEnabled = false,
) {
	const counts = CODENAMES_TEAMS.map(
		(team) => players.filter((player) => player.team === team).length,
	);
	if (players.some((player) => !player.team)) return "TEAMS_UNASSIGNED";
	const automatedTeam = codenamesAutomatedTeam(players, duetTestEnabled);
	if (
		players.length > maxPlayers ||
		counts.some(
			(count, index) =>
				(count < 2 && CODENAMES_TEAMS[index] !== automatedTeam) ||
				count > codenamesTeamCapacity(maxPlayers),
		)
	) {
		return "TEAMS_INVALID";
	}
	if (
		players.some(
			(player) =>
				!player.isConnected ||
				(player.userId !== hostUserId && !player.isReady),
		)
	) {
		return "PLAYERS_NOT_READY";
	}
	return null;
}
export const CODENAMES_PACES = Object.freeze(["chill", "timed"]);
export const CODENAMES_TIME_SECONDS = Object.freeze({
	preparation: 60,
	"clue-giving": 120,
	voting: 45,
});
