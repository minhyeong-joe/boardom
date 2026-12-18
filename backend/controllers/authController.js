import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { achievementAvatar, achievementAvatarIds } from "../../shared/avatars.mjs";
import { outsideRoomFilter } from "../realtime/room-membership.js";
import AuthSession from "../models/AuthSession.js";
import { removeMatchAccount } from "../matches/persistence.js";
import { removeFriendships } from "../auth/friends.js";
import { awardFriendAvatar, awardMatchAvatars, canSelectAvatar } from "../auth/avatar-unlocks.js";
import { designatedAvatarIds, isAvatarVisibleTo, isDesignatedAvatarOwner } from "../auth/special-avatars.js";
import { publishAvatarSeen, publishAvatarUnlocks } from "../auth/avatar-unlock-events.js";
import User, {
	claimDisplayName,
	DisplayNameTakenError,
	usernameCollation,
} from "../models/User.js";
import { hashPassword, verifyPassword } from "../auth/passwords.js";
import { logAuthEvent, sendAuthError } from "../auth/logging.js";
import { findActiveSession, requestSessionId, tokenHash } from "../auth/sessions.js";
import {
	findOrCreateGoogleAccount,
	googleClientId,
	migrateLegacyGoogleAccount,
	verifyGoogleIdentity,
} from "../auth/google.js";
import {
	isValidDisplayName,
	isValidEmail,
	isValidPassword,
	isValidUsername,
} from "../auth/validation.js";

const cookieName = "boardom_session";
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
const availableAvatars = User.schema.path("avatarId").enumValues;

function cookieOptions(req) {
	return {
		httpOnly: true,
		secure: req.secure || process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/api/auth",
	};
}

function userResponse({
	id,
	username,
	displayName,
	avatarId,
	avatarUnlocks = [],
	seenAvatars = [],
	email,
	provider,
}) {
	const designated = designatedAvatarIds(id);
	return {
		id,
		username: username,
		displayName: displayName ?? null,
		avatarId,
		avatarUnlocks: [...new Set([...avatarUnlocks, ...designated])].filter((avatarId) => isAvatarVisibleTo(avatarId, id)),
		seenAvatars: [...new Set([...seenAvatars, ...designated])].filter((avatarId) => isAvatarVisibleTo(avatarId, id)),
		email,
		provider,
	};
}

function readCredentials(body) {
	const username = typeof body?.username === "string" ? body.username : "";
	const password = typeof body?.password === "string" ? body.password : "";
	return { username, password };
}

export async function signUp(req, res) {
	const { username, password } = readCredentials(req.body);
	const email =
		typeof req.body?.email === "string" ? req.body.email.trim() : "";

	if (!isValidUsername(username))
		return sendAuthError(res, 400, "invalidUsername");
	if (!isValidEmail(email)) return sendAuthError(res, 400, "invalidEmail");
	if (!isValidPassword(password))
		return sendAuthError(res, 400, "invalidPassword");

	try {
		const user = await User.create({
			username: username,
			email,
			passwordHash: await hashPassword(password),
		});
		logAuthEvent(res, "info", "auth.user.created", {
			userId: user.id,
			provider: user.provider,
		});
		return res.status(201).json({ user: userResponse(user) });
	} catch (error) {
		if (error.code === 11000) return sendAuthError(res, 409, "accountExists");
		if (error instanceof mongoose.Error.ValidationError) {
			return sendAuthError(res, 400, "invalidRegistration");
		}
		throw error;
	}
}

export async function signIn(req, res) {
	const credentials = readCredentials(req.body);
	const { password } = credentials;
	const username = credentials.username.trim();
	if (!username || username.length > 64 || !password || password.length > 128) {
		return sendAuthError(res, 401, "invalidCredentials");
	}

	const account = await User.findOne({ username, provider: "Boardom" })
		.collation(usernameCollation)
		.select("+passwordHash");
	if (!(await verifyPassword(password, account?.passwordHash))) {
		return sendAuthError(res, 401, "invalidCredentials");
	}
	return establishSession(
		req,
		res,
		{
			_id: account.id,
			provider: "Boardom",
			passwordHash: account.passwordHash,
		},
		account.username,
	);
}

export function getGoogleConfig(_req, res) {
	return res.json({ clientId: googleClientId() });
}

export async function signInWithGoogle(req, res) {
	const audience = googleClientId();
	if (!audience) return sendAuthError(res, 503, "googleUnavailable");
	if (!req.get("origin")) return sendAuthError(res, 403, "forbiddenOrigin");

	const { credential } = req.body ?? {};
	if (typeof credential !== "string" || !credential)
		return sendAuthError(res, 400, "googleSignInFailed");
	let identity;
	try {
		identity = await verifyGoogleIdentity(credential, audience);
	} catch {
		return sendAuthError(res, 401, "googleSignInFailed");
	}
	if (!identity) return sendAuthError(res, 401, "googleSignInFailed");

	const { account, created } = await findOrCreateGoogleAccount(identity);
	if (!account) return sendAuthError(res, 409, "googleAccountConflict");
	if (created)
		logAuthEvent(res, "info", "auth.user.created", {
			userId: account.id,
			provider: "Google",
		});
	return establishSession(req, res, {
		_id: account.id,
		provider: "Google",
		googleSubject: identity.subject,
	});
}

async function establishSession(req, res, accountFilter, canonicalUsername) {
	const token = randomBytes(32).toString("base64url");
	const previousSessionId = requestSessionId(req);
	const now = new Date();
	const accountUpdate = { $max: { lastSignIn: now } };
	if (canonicalUsername !== undefined)
		accountUpdate.$set = { username: canonicalUsername };
	const user = await mongoose.connection.transaction(async (session) => {
		const updatedUser = await User.findOneAndUpdate(
			accountFilter,
			accountUpdate,
			{ session, returnDocument: "after" },
		);
		if (!updatedUser) return null;

		await AuthSession.create(
			[
				{
					_id: tokenHash(token),
					userId: updatedUser.id,
					expiresAt: new Date(now.getTime() + sessionLifetime),
				},
			],
			{ session },
		);
		if (previousSessionId)
			await AuthSession.deleteOne({ _id: previousSessionId }, { session });
		return updatedUser;
	});

	if (!user) return sendAuthError(res, 401, "invalidCredentials");
	if (previousSessionId) req.app.locals.socketAccess.revokeSession(previousSessionId);
	res.cookie(cookieName, token, {
		...cookieOptions(req),
		maxAge: sessionLifetime,
	});
	logAuthEvent(res, "info", "auth.user.signed_in", {
		userId: user.id,
		provider: user.provider,
	});
	return res.json({ user: userResponse(user) });
}

async function findSessionUser(req) {
	const session = await findActiveSession(req);
	const user = session
		? await User.findById(session.userId).select("+googleSubject")
		: null;
	if (user?.provider === "Google" && user.$isDefault("displayName")) {
		const migrated = await migrateLegacyGoogleAccount(user, user.googleSubject);
		return migrated ?? (await User.findById(user.id));
	}
	return user;
}

export async function getSession(req, res) {
	let user = await findSessionUser(req);
	if (user && req.query.refreshAvatars === "1") {
		const attempts = await Promise.allSettled([
			awardMatchAvatars(user._id, { unlocks: user.avatarUnlocks ?? [] }),
			user.avatarUnlocks?.includes(achievementAvatar.have10Friends) ? [] : awardFriendAvatar(user._id),
		]);
		publishAvatarUnlocks(user._id, attempts.flatMap((result) => result.status === "fulfilled" ? result.value : []));
		const failure = attempts.find((result) => result.status === "rejected");
		if (failure) throw failure.reason;
		user = await User.findById(user._id);
	}
	res.locals.authOutcome = user ? "authenticated" : "anonymous";
	return res.json({ user: user ? userResponse(user) : null });
}

export async function createSocketTicket(req, res) {
	const ticket = await req.app.locals.socketAccess.issue(requestSessionId(req));
	if (!ticket) return sendAuthError(res, 401, "sessionUnavailable");
	res.locals.authOutcome = "socketTicketIssued";
	return res.json({ ticket });
}

export async function markAvatarSeen(req, res) {
	const session = await findActiveSession(req);
	if (!session) return sendAuthError(res, 401, "sessionUnavailable");
	const { avatarId } = req.body ?? {};
	if (!achievementAvatarIds.includes(avatarId) || !isAvatarVisibleTo(avatarId, session.userId))
		return sendAuthError(res, 400, "invalidAvatar");
	if (isDesignatedAvatarOwner(avatarId, session.userId)) return res.status(204).end();
	const { matchedCount } = await User.updateOne(
		{ _id: session.userId, avatarUnlocks: avatarId },
		{ $addToSet: { seenAvatars: avatarId } },
		{ timestamps: false },
	);
	if (!matchedCount) return sendAuthError(res, 400, "invalidAvatar");
	publishAvatarSeen(session.userId, avatarId);
	return res.status(204).end();
}

export async function setUpDisplayName(req, res) {
	const user = await findSessionUser(req);
	if (!user) return sendAuthError(res, 401, "sessionUnavailable");
	const displayName =
		typeof req.body?.displayName === "string" ? req.body.displayName : "";
	if (!isValidDisplayName(displayName))
		return sendAuthError(res, 400, "invalidDisplayName");
	const avatarId = req.body?.avatarId;
	if (avatarId !== undefined && !canSelectAvatar(avatarId, user.avatarUnlocks, user.id))
		return sendAuthError(res, 400, "invalidAvatar");

	if (user.displayName === displayName) return res.json({ user: userResponse(user) });
	if (user.displayName) return sendAuthError(res, 409, "displayNameAlreadySet");

	let updated;
	try {
		const changes = avatarId === undefined ? { displayName } : { displayName, avatarId };
		updated = await claimDisplayName({ _id: user.id, displayName: null }, changes);
	} catch (error) {
		if (error instanceof DisplayNameTakenError) return sendAuthError(res, 409, "displayNameTaken");
		throw error;
	}
	if (updated) {
		logAuthEvent(res, "info", "auth.user.display_name_set", {
			userId: updated.id,
			provider: updated.provider,
		});
		return res.json({ user: userResponse(updated) });
	}
	const current = await User.findById(user.id);
	if (current?.displayName === displayName)
		return res.json({ user: userResponse(current) });
	return sendAuthError(res, 409, "displayNameAlreadySet");
}

export async function updateProfile(req, res) {
	const session = await findActiveSession(req);
	if (!session) return sendAuthError(res, 401, "sessionUnavailable");

	const { displayName, avatarId } = req.body ?? {};
	const changes = {};
	if (displayName !== undefined) {
		if (typeof displayName !== "string" || !isValidDisplayName(displayName)) {
			return sendAuthError(res, 400, "invalidDisplayName");
		}
		changes.displayName = displayName;
	}
	if (avatarId !== undefined) {
		if (!availableAvatars.includes(avatarId))
			return sendAuthError(res, 400, "invalidAvatar");
		if (!canSelectAvatar(avatarId, undefined, session.userId)) {
			const owner = await User.findById(session.userId).select("avatarUnlocks");
			if (!owner) return sendAuthError(res, 401, "sessionUnavailable");
			if (!canSelectAvatar(avatarId, owner.avatarUnlocks, session.userId))
				return sendAuthError(res, 400, "invalidAvatar");
		}
		changes.avatarId = avatarId;
	}
	if (Object.keys(changes).length === 0)
		return sendAuthError(res, 400, "invalidProfile");

	let user;
	try {
		if (changes.displayName !== undefined) {
			user = await claimDisplayName({ _id: session.userId, ...outsideRoomFilter }, changes);
			if (!user && await User.exists({ _id: session.userId })) {
				return sendAuthError(res, 409, "displayNameChangeUnavailable");
			}
		} else {
			user = await User.findByIdAndUpdate(session.userId, { $set: changes }, {
				returnDocument: "after", runValidators: true,
			});
		}
	} catch (error) {
		if (error instanceof DisplayNameTakenError) return sendAuthError(res, 409, "displayNameTaken");
		throw error;
	}
	if (!user) return sendAuthError(res, 401, "sessionUnavailable");
	if (changes.avatarId !== undefined) req.app.locals.updateGameAvatar?.(user.id, user.avatarId);
	return res.json({ user: userResponse(user) });
}

export async function changePassword(req, res) {
	const activeSession = await findActiveSession(req);
	const user =
		activeSession &&
		(await User.findById(activeSession.userId).select("+passwordHash"));
	if (!user) return sendAuthError(res, 401, "sessionUnavailable");
	if (user.provider !== "Boardom")
		return sendAuthError(res, 403, "passwordManagedByGoogle");

	const { currentPassword, newPassword } = req.body ?? {};
	if (typeof newPassword !== "string" || !isValidPassword(newPassword)) {
		return sendAuthError(res, 400, "invalidPassword");
	}
	if (
		typeof currentPassword !== "string" ||
		!currentPassword ||
		currentPassword.length > 128 ||
		!(await verifyPassword(currentPassword, user.passwordHash))
	) {
		return sendAuthError(res, 403, "incorrectCurrentPassword");
	}

	const passwordHash = await hashPassword(newPassword);
	const changed = await mongoose.connection.transaction(async (transaction) => {
		const session = await findActiveSession(req, transaction);
		if (!session) return false;
		const result = await User.updateOne(
			{
				_id: session.userId,
				provider: "Boardom",
				passwordHash: user.passwordHash,
			},
			{ $set: { passwordHash } },
			{ session: transaction },
		);
		if (!result.matchedCount) return false;
		await AuthSession.deleteMany(
			{ userId: session.userId, _id: { $ne: session.id } },
			{ session: transaction },
		);
		return true;
	});

	if (!changed) return sendAuthError(res, 409, "passwordChangeConflict");
	req.app.locals.socketAccess.revokeUser(user.id, activeSession.id);
	return res.status(204).end();
}

export async function deleteAccount(req, res) {
	if (req.body?.confirmed !== true)
		return sendAuthError(res, 400, "accountDeletionConfirmationRequired");

	const deleted = await mongoose.connection.transaction(async (transaction) => {
		const session = await findActiveSession(req, transaction);
		if (!session) return false;
		await User.deleteOne({ _id: session.userId }, { session: transaction });
		const peers = await removeFriendships(session.userId, transaction, !!req.app.locals.friendsRealtime);
		await removeMatchAccount(session.userId, transaction);
		await AuthSession.deleteMany(
			{ userId: session.userId },
			{ session: transaction },
		);
		return { userId: session.userId.toString(), peers };
	});

	if (!deleted) return sendAuthError(res, 401, "sessionUnavailable");
	req.app.locals.socketAccess.revokeUser(deleted.userId);
	req.app.locals.removeGameAccount(deleted.userId);
	req.app.locals.friendsRealtime?.notify(deleted.peers);
	return res.clearCookie(cookieName, cookieOptions(req)).status(204).end();
}

export async function logout(req, res) {
	const id = requestSessionId(req);
	const session = id && (await AuthSession.findOneAndDelete({ _id: id }));
	if (id) req.app.locals.socketAccess.revokeSession(id);
	if (session)
		logAuthEvent(res, "info", "auth.user.signed_out", {
			userId: session.userId.toString(),
		});
	res.locals.authOutcome = session ? "sessionRevoked" : "noSession";
	return res.clearCookie(cookieName, cookieOptions(req)).status(204).end();
}
