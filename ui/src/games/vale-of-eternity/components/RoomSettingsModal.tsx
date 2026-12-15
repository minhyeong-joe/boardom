import { RoomSettingsDialog, type RoomSettings, type RoomSettingsDialogProps } from "../../../components/RoomSettingsDialog";
import { roomSeatText } from "../../../i18n/roomLobbyText";
import { DEFAULT_ROOM_PACE, type RoomPace } from "../../../i18n/roomPaceText";
import { useI18n } from "../i18n";
import type { FirstPlayerMode } from "../sockets/contract";

export type RoomSettingsFormData = Omit<RoomSettings, "firstPlayerMode"> & {
	firstPlayerMode: FirstPlayerMode;
	pace: RoomPace;
};

type RoomSettingsModalProps = Omit<RoomSettingsDialogProps, "t" | "firstPlayerOptions" | "minimumPlayersLabel" | "seatOrderText" | "currentSettings" | "onSave"> & {
	currentSettings?: RoomSettingsFormData;
	onSave: (data: RoomSettingsFormData, confirmRemoveSpectators?: boolean) => void;
};

export function RoomSettingsModal({ currentSettings, onSave, ...props }: RoomSettingsModalProps) {
	const { lang, t } = useI18n();
	return (
		<RoomSettingsDialog
			{...props}
			currentSettings={currentSettings}
			t={t}
			seatOrderText={roomSeatText[lang]}
			minimumPlayersLabel={(count) => t("minimumRoomPlayers", { count })}
			firstPlayerOptions={[
				{ value: "rotating", label: t("rotating"), description: t("rotatingOrderHelp") },
				{ value: "randomized", label: t("randomized"), description: t("randomizedOrderHelp") },
			]}
			onSave={(data, confirmRemoveSpectators) => {
				const { firstPlayerMode } = data;
				if (firstPlayerMode !== "loser-first") {
					onSave({ ...data, firstPlayerMode, pace: data.pace ?? currentSettings?.pace ?? DEFAULT_ROOM_PACE }, confirmRemoveSpectators);
				}
			}}
		/>
	);
}
