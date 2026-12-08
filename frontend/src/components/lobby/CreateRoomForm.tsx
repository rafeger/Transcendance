import { useState, type SubmitEvent } from "react";
import { Button, Input, Select } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";
import { TOURNAMENT_MIN_PLAYERS, type RoomMode } from "../../types/game";

// const PLAYER_COUNTS = [2, 3, 4, 5, 6, 7, 8];
// const NAME_MAX_LENGTH = 30;

type CreateRoomProps = {
    onCreate: (input: CreateRoomInput) => void;
    submitting?: boolean;
};

function CreateRoomForm({ onCreate, submitting = false }: CreateRoomProps) {
    const [name, setName] = useState("");
    const [maxPlayers, setMaxPlayers] = useState(4);
    const [isPublic, setIsPublic] = useState(true);
    const [mode, setMode] = useState<RoomMode>("CASUAL");
    const minSeats = mode === "TOURNAMENT" ? TOURNAMENT_MIN_PLAYERS : 2;
    const [error, setError] = useState("");

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const roomName = name.trim();

        if (!roomName) {
            setError("Please enter a room name!");
            return;
        }
        setError("");
        onCreate({ name: roomName, maxPlayers: Math.max(maxPlayers, minSeats), isPublic, mode });
    }

    return (
        <section>
            <h2 className="text-2xl font-bold">Create a Room</h2>
            <p className="mt-2 text-sm">
                Create a room and invite your friends to play
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div>
                    <Input label="Room name" id="roomName" type="text" value={name}
                    placeholder="Enter a room name"
                    onChange={(e) => setName(e.target.value)} />

                    {error && (
                        <p className="mt-2 text-sm text-error">{error}</p>
                    )}
                </div>

                <div>
                    <Select label='Mode'
                    value={mode}
                    onChange={(event) => setMode(event.target.value as RoomMode)}>
                        <option value="CASUAL">CLASSIC GAME </option>
                        <option value="TOURNAMENT">TOURNAMENT (1v1)</option>
                    </Select>
                </div>

                <div>
                    <Select label='Maximum players'
                    value={Math.max(maxPlayers, minSeats)}
                    onChange={(event) => setMaxPlayers(Number(event.target.value))}>
                        {[2, 3, 4, 5, 6].filter((n) => n >= minSeats).map((n) => (
                            <option key={n} value={n}>{n} players</option>
                        ))}
                    </Select>
                    
                </div>

                <div className="justify-end">
                </div>

                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)} />
                    Public room (listed in the lobby). Otherwise, only people
                    with the code can join.
                </label>

                <Button type="submit" loading={submitting}>Create room</Button>
            </form>
        </section>
    );
}

export default CreateRoomForm;
