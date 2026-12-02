import { useState, type SubmitEvent } from "react";
import { Button, Input, Select } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";
import type { Category } from "../../data/questions";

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
    const [error, setError] = useState("");
    const [category, setCategory] = useState<Category>("maths");
    const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("easy");
    const [nbQuestions, setNbQuestions] = useState(5);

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
                    <Select label='Maximum players' value={maxPlayers} className='pb-4'
                    onChange={(event) => setMaxPlayers(Number(event.target.value))}>
                        <option value={2}>2 players</option>
                        <option value={3}>3 players</option>
                        <option value={4}>4 players</option>
                        <option value={5}>5 players</option>
                        <option value={6}>6 players</option>
                    </Select>

                    <Select label='Category' value={category} className='pb-4'
                    onChange={(event) => setCategory(event.target.value as Category)}>
                        <option value="maths">Maths</option>
                        <option value="geography">Geography</option>
                    </Select>

                    <Select label='Difficulty' value={difficulty} className='pb-4'
                    onChange={(event) => setDifficulty(event.target.value as "easy" | "medium" | "hard")}>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                    </Select>

                    <Select label='Number of questions' value={nbQuestions}
                    onChange={(event) => setNbQuestions(Number(event.target.value))}>
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={15}>15</option>
                    </Select>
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
