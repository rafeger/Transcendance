import type { RoomSettings } from "../../types/game";
import { DIFFICULTY_LABELS, useCategories } from "../../lib/categories";
import SettingsFields from "./SettingsFields";
import { useTranslation } from "react-i18next";

type SettingsPanelProps = {
    settings: RoomSettings;
    isHost: boolean;
    disabled?: boolean;
    onChange: (settings: RoomSettings) => void;
};

// Réglages de la partie dans la salle d'attente. L'hôte les modifie (chaque
// changement est envoyé au serveur avec room:settings) ; les autres les voient.
function SettingsPanel({ settings, isHost, disabled = false, onChange }: SettingsPanelProps) {
    const { t } = useTranslation();
    const { data: categories = [] } = useCategories();

    if (isHost) {
        return <SettingsFields settings={settings} disabled={disabled} onChange={onChange} />;
    }

    const categoryName =
        settings.category === null
            ? "Mix (all categories)"
            : (categories.find((c) => c.opentdbId === settings.category)?.categoryName ?? "…");

    return (
<<<<<<< HEAD
        <dl className="grid grid-cols-1 gap-2 rounded-xl bg-indigo-950 p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-400">{t('create_room.set_fields.category')}</dt><dd className="font-semibold">{categoryName}</dd></div>
            <div><dt className="text-slate-400">{t('create_room.set_fields.difficulty')}</dt>
                <dd className="font-semibold">{settings.difficulty ? DIFFICULTY_LABELS[settings.difficulty] : "Mix"}</dd></div>
            <div><dt className="text-slate-400">{t('create_room.set_fields.questions')}</dt><dd className="font-semibold">{settings.questionCount}</dd></div>
            <div><dt className="text-slate-400">{t('create_room.set_fields.time')}</dt>
=======
        <dl className="grid grid-cols-1 gap-2 rounded-xl bg-inset p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">Category</dt><dd className="font-semibold">{categoryName}</dd></div>
            <div><dt className="text-muted">Difficulty</dt>
                <dd className="font-semibold">{settings.difficulty ? DIFFICULTY_LABELS[settings.difficulty] : "Mix"}</dd></div>
            <div><dt className="text-muted">Questions</dt><dd className="font-semibold">{settings.questionCount}</dd></div>
            <div><dt className="text-muted">Time per question</dt>
>>>>>>> origin/main
                <dd className="font-semibold">{settings.secondsPerQuestion} s</dd></div>
        </dl>
    );
}

export default SettingsPanel;
