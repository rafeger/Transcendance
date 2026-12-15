import { useState, type SubmitEvent } from "react";
import { Button, Input, Select } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";
import {
    DEFAULT_SETTINGS,
    TOURNAMENT_MAX_PLAYERS,
    TOURNAMENT_MIN_PLAYERS,
    type RoomMode,
    type RoomSettings,
} from "../../types/game";
import SettingsFields from "../room/SettingsFields";
import { useTranslation } from "react-i18next";

// const PLAYER_COUNTS = [2, 3, 4, 5, 6, 7, 8];
// const NAME_MAX_LENGTH = 30;

type CreateRoomProps = {
    onCreate: (input: CreateRoomInput) => void;
    submitting?: boolean;
};

function CreateRoomForm({ onCreate, submitting = false }: CreateRoomProps) {
    const { t } = useTranslation();
    const [name, setName] = useState("");
    const [maxPlayers, setMaxPlayers] = useState(4);
    const [isPublic, setIsPublic] = useState(true);
    const [mode, setMode] = useState<RoomMode>("CASUAL");
    const seatOptions = mode === "TOURNAMENT"
        ? [TOURNAMENT_MIN_PLAYERS, TOURNAMENT_MAX_PLAYERS].filter((n, i, all) => all.indexOf(n) === i)
        : [2, 3, 4, 5, 6];
    const seats = seatOptions.includes(maxPlayers) ? maxPlayers : seatOptions[0];
    const [error, setError] = useState("");
    // réglages de la partie, choisis dès maintenant (idée de Thomas, #34) ;
    // l'hôte pourra encore les changer dans la salle d'attente
    const [settings, setSettings] = useState<RoomSettings>({ ...DEFAULT_SETTINGS });

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const roomName = name.trim();

        if (!roomName) {
            setError("Please enter a room name!");
            return;
        }
        setError("");
        onCreate({ name: roomName, maxPlayers: seats, isPublic, mode, settings });
    }

    return (
        <section>
            <h2 className="text-2xl font-bold">{t('create_room.title_create')}</h2>
            <p className="mt-2 text-sm">
                {t('create_room.text_create')}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div>
                    <Input label={t('create_room.label_name')} id="roomName" type="text" value={name}
                    placeholder={t('create_room.placeholder_name')}
                    onChange={(e) => setName(e.target.value)} />

                    {error && (
                        <p className="mt-2 text-sm text-error">{error}</p>
                    )}
                </div>

                <div>
                    <Select label={t('create_room.mode')}
                    value={mode}
                    onChange={(event) => setMode(event.target.value as RoomMode)}>
                        <option value="CASUAL">{t('create_room.classic_game')}</option>
                        <option value="TOURNAMENT">{t('create_room.tournament')}</option>
                    </Select>
                </div>

                <div>
                    <Select label={t('create_room.label_max_players')}
                    value={seats}
                    onChange={(event) => setMaxPlayers(Number(event.target.value))}>
                        {seatOptions.map((n) => (
                            <option key={n} value={n}>{n} {t('create_room.players')}</option>
                        ))}
                    </Select>
                    
                </div>

                <fieldset>
                    <legend className="mb-2 font-semibold">{t('create_room.game_settings')}</legend>
                    <SettingsFields settings={settings} disabled={submitting} onChange={setSettings} />
                    <p className="mt-2 text-xs text-muted">
                        {t('create_room.change')}
                    </p>
                </fieldset>

                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)} />
                    {t('create_room.checkbox')}
                </label>

                <Button type="submit" loading={submitting}>{t('create_room.title_create')}</Button>
            </form>
        </section>
    );
}

export default CreateRoomForm;
