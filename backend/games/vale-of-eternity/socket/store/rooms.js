import { createRoomStore } from "../../../../realtime/rooms/store.js";

export { roomMembers, toRoomMember as toValeMember } from "../../../../realtime/rooms/store.js";

export const valeRooms = createRoomStore({
	supportsSeatOrder: true,
	gameSettings({ pace }, room) {
		if (!room) return { pace: pace ?? "chill", lastRotatingStartIndex: -1 };
		return pace === undefined ? {} : { pace };
	},
	describeSettings: (room) => ({ pace: room.pace }),
	detailSettings: (room) => ({ password: room.password ?? "" }),
});

export const {
	createRoom, getRoom, getAllRooms, addSpectator, addPlayer, removePlayer,
	updateRoom, getRoomBySocketId, toRoomInfo, toRoomDetail, getRoomByUserId,
	updatePlayerSocketId, setPlayerConnected, togglePlayerReady,
} = valeRooms;
