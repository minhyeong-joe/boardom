import { RoomSettingsDialog, type RoomSettings, type RoomSettingsDialogProps } from "../../../components/RoomSettingsDialog";
import { roomSeatText } from "../../../i18n/roomLobbyText";
import { DEFAULT_ROOM_PACE, type RoomPace, type RoomPaceOptions } from "../../../i18n/roomPaceText";
import { useI18n } from "../i18n";
import type { FirstPlayerMode } from "../sockets/contract";

export type RoomSettingsFormData = Omit<RoomSettings, "firstPlayerMode"> & {
	firstPlayerMode: FirstPlayerMode;
	pace: Exclude<RoomPace, "timed">;
};

type RoomSettingsModalProps = Omit<RoomSettingsDialogProps, "t" | "firstPlayerOptions" | "minimumPlayersLabel" | "seatOrderText" | "paceSettings" | "currentSettings" | "onSave"> & {
	currentSettings?: RoomSettingsFormData;
	paceOptions?: RoomPaceOptions;
	onSave: (data: RoomSettingsFormData, confirmRemoveSpectators?: boolean) => void;
};

export function RoomSettingsModal({ currentSettings, paceOptions, onSave, ...props }: RoomSettingsModalProps) {
	const { lang, t } = useI18n();
	return (
		<RoomSettingsDialog
			{...props}
			currentSettings={currentSettings}
			t={t}
			seatOrderText={roomSeatText[lang]}
			paceSettings={paceOptions && {
				language: lang,
				options: paceOptions,
				help: {
					label: t("paceHelp"),
					descriptions: { chill: t("chillDesc"), slow: t("slowDesc"), fast: t("fastDesc") },
				},
			}}
			minimumPlayersLabel={(count) => t("minimumRoomPlayers", { count })}
			firstPlayerOptions={[
				{ value: "rotating", label: t("rotating"), description: t("rotatingOrderHelp") },
				{ value: "randomized", label: t("randomized"), description: t("randomizedOrderHelp") },
			]}
			onSave={(data, confirmRemoveSpectators) => {
				const { firstPlayerMode } = data;
				if (firstPlayerMode !== "loser-first") {
					const pace = data.pace === "timed" ? undefined : data.pace;
					onSave({ ...data, firstPlayerMode, pace: pace ?? currentSettings?.pace ?? DEFAULT_ROOM_PACE }, confirmRemoveSpectators);
				}
			}}
		/>
	);
}
