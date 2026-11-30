import { useState, type SubmitEvent } from "react";
import { Button, Input } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";

const PLAYER_COUNTS = [2, 3, 4, 5, 6, 7, 8];
const NAME_MAX_LENGTH = 30;

type CreateRoomProps = {
    onCreate: (input: CreateRoomInput) => void;
    submitting?: boolean;
};

function CreateRoomForm({ onCreate, submitting = false }: CreateRoomProps) {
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
        <section className="">
            <h2 className="text-2xl font-bold">Create a Room</h2>
            <p className="mt-2 text-sm text-muted">
                Create a room and invite your friends to play
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div>
                    <label htmlFor="roomName" className="mb-2 block text-sm font-medium">
                        Room name
                    </label>

                    <Input label="" id="roomName" type="text" value={name}
                    placeholder="Enter a room name" maxLength={NAME_MAX_LENGTH}
                    onChange={(e) => setName(e.target.value)} />

                    {error && (
                        <p className="mt-2 text-sm text-error">{error}</p>
                    )}
                </div>

                <div>
                    <label htmlFor="maxPlayers" className="mb-2 block text-sm font-medium">
                        Maximum players
                    </label>

                    <select id="maxPlayers" value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full rounded-lg border border-border bg-surface
                    px-3 py-2 text-fg">{PLAYER_COUNTS.map((number) => (
                        <option key={number} value={number}>
                            {number} players
                        </option>
                    ))}
                    </select>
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
