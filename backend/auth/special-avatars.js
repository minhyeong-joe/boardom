import { achievementAvatar as avatar } from "../../shared/avatars.mjs";

const designatedAccounts = new Map([
	[avatar.miduck, "6b1a3e9f2dda6112d569d514"],
	[avatar.sleeplendor, "6b1b69359a1a78f059c69f31"],
	[avatar.lux, "6b18ec566f186b46db4fc7d8"],
	[avatar.ttubi, "6b24d0281c4bcccd26232e89"],
	[avatar.chikorita, "6b1a6f8d84f75b880ca4f1ea"],
]);

export function isDesignatedAvatarOwner(avatarId, userId) {
	return designatedAccounts.get(avatarId) === String(userId);
}

export function designatedAvatarIds(userId) {
	return [...designatedAccounts.keys()].filter((id) =>
		isDesignatedAvatarOwner(id, userId),
	);
}

export function isAvatarVisibleTo(avatarId, userId) {
	if (avatarId === avatar.chikorita)
		return isDesignatedAvatarOwner(avatar.chikorita, userId);
	if (avatarId === avatar.defeatedChikorita)
		return !isDesignatedAvatarOwner(avatar.chikorita, userId);
	return true;
}
