import { Select } from "../ui";
import { countAvailable, DIFFICULTY_LABELS, useCategories } from "../../lib/categories";
import {
    DIFFICULTIES,
    QUESTION_COUNTS,
    QUESTION_DURATIONS_SEC,
    type Difficulty,
    type QuestionCount,
    type QuestionDurationSec,
    type RoomSettings,
} from "../../types/game";

type SettingsFieldsProps = {
    settings: RoomSettings;
    disabled?: boolean;
    onChange: (settings: RoomSettings) => void;
};

// Les 4 réglages d'une partie : catégorie, difficulté, nombre de questions,
// temps par question. Utilisé à la création du salon (CreateRoomForm) et par
// l'hôte dans la salle d'attente (SettingsPanel).
function SettingsFields({ settings, disabled = false, onChange }: SettingsFieldsProps) {
    const { data: categories = [], isError } = useCategories();
    const sorted = [...categories].sort((a, b) => a.categoryName.localeCompare(b.categoryName));
    const available = countAvailable(categories, settings.category, settings.difficulty);

    // nouvelle catégorie ou difficulté : si le nombre de questions choisi
    // dépasse ce qui existe, on prend le plus grand qui passe (sinon le
    // serveur refuserait avec QUESTIONS_UNAVAILABLE)
    function changeFilter(next: RoomSettings) {
        const max = countAvailable(categories, next.category, next.difficulty);
        const fitting = [...QUESTION_COUNTS].reverse().find((n) => n <= max);
        if (categories.length > 0 && next.questionCount > max && fitting) {
            onChange({ ...next, questionCount: fitting });
        } else {
            onChange(next);
        }
    }

    return (
        <div className="grid grid-cols-1 gap-4 rounded-xl bg-indigo-950 p-4 sm:grid-cols-2">
            <Select label="Category" value={settings.category ?? ""} disabled={disabled}
            onChange={(e) => changeFilter({ ...settings, category: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">Mix (all categories)</option>
                {sorted.map((c) => (
                    <option key={c.opentdbId} value={c.opentdbId}>{c.categoryName}</option>
                ))}
            </Select>

            <Select label="Difficulty" value={settings.difficulty ?? ""} disabled={disabled}
            onChange={(e) => changeFilter({ ...settings, difficulty: e.target.value === "" ? null : (e.target.value as Difficulty) })}>
                <option value="">Mix</option>
                {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>
                ))}
            </Select>

            <Select label="Questions" value={settings.questionCount} disabled={disabled}
            onChange={(e) => onChange({ ...settings, questionCount: Number(e.target.value) as QuestionCount })}>
                {QUESTION_COUNTS.map((n) => (
                    <option key={n} value={n} disabled={categories.length > 0 && n > available}>
                        {n} questions
                    </option>
                ))}
            </Select>

            <Select label="Time per question" value={settings.secondsPerQuestion} disabled={disabled}
            onChange={(e) => onChange({ ...settings, secondsPerQuestion: Number(e.target.value) as QuestionDurationSec })}>
                {QUESTION_DURATIONS_SEC.map((seconds) => (
                    <option key={seconds} value={seconds}>{seconds} seconds</option>
                ))}
            </Select>

            <p className="text-sm text-slate-400 sm:col-span-2" aria-live="polite">
                {isError
                    ? "Could not load the categories."
                    : categories.length > 0 && `${available} questions available with these settings.`}
            </p>
        </div>
    );
}

export default SettingsFields;
