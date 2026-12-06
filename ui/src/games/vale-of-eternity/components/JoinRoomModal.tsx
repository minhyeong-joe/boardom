import { X, Lock } from "lucide-react";
import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useI18n } from "../i18n";

const joinRoomSchema = z.object({
    password: z.string().min(1, "Password is required"),
});

type JoinRoomFormData = z.infer<typeof joinRoomSchema>;

interface JoinRoomModalProps {
    roomName: string;
    onClose: () => void;
    onJoin: (password: string) => void;
}

export function JoinRoomModal({ roomName, onClose, onJoin }: JoinRoomModalProps) {
    const { t } = useI18n();
    const passwordId = useId();
    const {
        register,
        handleSubmit,
        formState: { errors },
        setFocus,
    } = useForm<JoinRoomFormData>({
        resolver: zodResolver(joinRoomSchema),
    });

    useEffect(() => {
        setFocus("password");
    }, [setFocus]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    return (
        <div
            className="vale-game-surface fixed inset-0 z-50 flex items-center justify-center p-4"
            aria-modal="true"
            role="dialog"
        >
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal Card */}
            <div className="relative max-h-full w-full max-w-sm overflow-y-auto bg-raised/90 backdrop-blur-sm rounded-lg shadow-2xl border border-line/50">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-line/50">
                    <div>
                        <h2 className="text-lg font-bold text-ink">{t("privateRoom")}</h2>
                        <p className="text-muted text-xs mt-0.5 truncate max-w-56">{roomName}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                        aria-label={t("close")}
                    >
                        <X size={14} aria-hidden="true" className="inline-block text-lg" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit(({ password }) => onJoin(password))} className="px-6 py-5 space-y-4">
                    <div>
                        <label htmlFor={passwordId} className="block text-sm font-medium text-muted mb-2">
                            {t("password")}
                        </label>
                        <div className="relative">
                            <Lock size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                            <input
                                id={passwordId}
                                {...register("password")}
                                type="password"
                                placeholder={t("enterRoomPassword")}
                                className="w-full pl-9 pr-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
                            />
                        </div>
                        {errors.password && (
                            <p className="text-danger-red text-xs mt-1">{errors.password.message}</p>
                        )}
                    </div>

                    <div className="flex gap-3 pt-1">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2 px-4 bg-surface hover:bg-raised border border-line text-muted font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
                        >
                            {t("cancel")}
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-2 px-4 bg-action-blue hover:bg-action-blue-hover text-white font-semibold rounded-lg transition-colors duration-150 cursor-pointer text-sm"
                        >
                            {t("joinRoom")}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
