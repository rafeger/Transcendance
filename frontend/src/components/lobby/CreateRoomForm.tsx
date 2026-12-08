import { useState, type SubmitEvent } from "react";
import { Button, Input, Select } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";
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
    const [error, setError] = useState("");

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const roomName = name.trim();

        if (!roomName) {
            setError("Please enter a room name!");
            return;
        }
        setError("");
        onCreate({ name: roomName, maxPlayers, isPublic });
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
                    <Select label={t('create_room.label_max_players')}
                    value={maxPlayers}
                    onChange={(event) => setMaxPlayers(Number(event.target.value))}>
                        {[2, 3, 4, 5, 6].map((count) => (
                            <option key={count} value={count}>
                                {t('create_room.players', { count })}
                            </option>
                        ))}
                    </Select>
                    
                </div>

                <div className="justify-end">
                </div>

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
