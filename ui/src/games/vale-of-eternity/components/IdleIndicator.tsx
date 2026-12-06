import { useI18n } from "../i18n";

export function IdleIndicator() {
	const { t } = useI18n();
	return (
		<span className="vale-idle-indicator" title={t("memberIdle")}>
			<span className="sr-only">{t("memberIdle")}</span>
			<span aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
		</span>
	);
}
