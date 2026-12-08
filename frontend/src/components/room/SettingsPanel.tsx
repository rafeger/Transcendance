import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../lib/api";
import { Select } from "../ui";
import type { CategoryAvailability } from "../../types/categories";
import {
    DIFFICULTIES,
    QUESTION_COUNTS,
    QUESTION_DURATIONS_SEC,
    type Difficulty,
    type QuestionCount,
    type QuestionDurationSec,
    type RoomSettings,
} from "../../types/game";

type SettingsPanelProps = {
    settings: RoomSettings;
    isHost: boolean;
    disabled?: boolean;
    onChange: (settings: RoomSettings) => void;
};

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
};

/** Nombre de questions qui correspondent aux réglages (null = Mix). */
function countAvailable(
    categories: CategoryAvailability[],
    category: number | null,
    difficulty: Difficulty | null,
): number {
    return categories
        .filter((c) => category === null || c.opentdbId === category)
        .flatMap((c) => c.difficulties)
        .filter((d) => difficulty === null || d.difficulty === difficulty)
        .reduce((total, d) => total + d.questionCount, 0);
}

// Réglages de la partie dans la salle d'attente. L'hôte les modifie (chaque
// changement est envoyé au serveur avec room:settings) ; les autres les voient.
function SettingsPanel({ settings, isHost, disabled = false, onChange }: SettingsPanelProps) {
    // useQuery : charge la liste une fois et la garde en cache
    const { data: categories = [], isError } = useQuery({
        queryKey: ["categories"],
        queryFn: () => apiFetch<CategoryAvailability[]>("/categories"),
        staleTime: Infinity,
    });

    const sorted = [...categories].sort((a, b) => a.categoryName.localeCompare(b.categoryName));
    const categoryName =
        settings.category === null
            ? "Mix (all categories)"
            : (categories.find((c) => c.opentdbId === settings.category)?.categoryName ?? "…");
    const available = countAvailable(categories, settings.category, settings.difficulty);

    if (!isHost) {
        return (
            <dl className="grid grid-cols-1 gap-2 rounded-xl bg-indigo-950 p-4 text-sm sm:grid-cols-2">
                <div><dt className="text-slate-400">Category</dt><dd className="font-semibold">{categoryName}</dd></div>
                <div><dt className="text-slate-400">Difficulty</dt>
                    <dd className="font-semibold">{settings.difficulty ? DIFFICULTY_LABELS[settings.difficulty] : "Mix"}</dd></div>
                <div><dt className="text-slate-400">Questions</dt><dd className="font-semibold">{settings.questionCount}</dd></div>
                <div><dt className="text-slate-400">Time per question</dt>
                    <dd className="font-semibold">{settings.secondsPerQuestion} s</dd></div>
            </dl>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-4 rounded-xl bg-indigo-950 p-4 sm:grid-cols-2">
            <Select label="Category" value={settings.category ?? ""} disabled={disabled}
            onChange={(e) => onChange({ ...settings, category: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">Mix (all categories)</option>
                {sorted.map((c) => (
                    <option key={c.opentdbId} value={c.opentdbId}>{c.categoryName}</option>
                ))}
            </Select>

            <Select label="Difficulty" value={settings.difficulty ?? ""} disabled={disabled}
            onChange={(e) => onChange({ ...settings, difficulty: e.target.value === "" ? null : (e.target.value as Difficulty) })}>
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

export default SettingsPanel;
