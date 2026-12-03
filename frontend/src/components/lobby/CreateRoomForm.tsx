import { useState, type SubmitEvent } from "react";
import { Button, Input, Select } from "../ui";
import type { CreateRoomInput } from "../../contexts/RoomContext";
import type { Category } from "../../data/questions";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../lib/api";
import { categorySchema } from "../../schemas/category";
import type { Difficulty } from "../../types/category";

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
    const [category, setCategory] = useState("");
    const [difficulty, setDifficulty] = useState<Difficulty>("EASY");
    const [nbQuestions, setNbQuestions] = useState(5);

    const {
        data: categories,
        isPending,
        isError,
    } = useQuery({
        queryKey: ["categories"],
        queryFn: async () => {
            const data = await apiFetch<unknown>("/categories");
            return categorySchema.parse(data);
        },
    });

    const selectedCategory = categories?.find(
        (item) => item.categoryName === category
    ) ?? categories?.[0];
    const availableDifficulties = selectedCategory?.difficulties?? [];

    const selectedDifficulty = availableDifficulties.find(
        (item) => item.difficulty === difficulty
    );
    const availableQuestions = selectedDifficulty?.questionCount ?? 0;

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

                <div>
                    {isPending ? (
                        <p>Loading categories...</p>
                    ) : isError ? (
                        <p className="text-error">Unable to load categories</p>
                    ) : (
                    <Select label='Category' value={selectedCategory?.categoryName ?? ""}
                    className="pb-4"
                    onChange={(event) => {
                        const nextCategory = categories?.find(
                            (item) => item.categoryName === event.target.value
                        );
                        setCategory(event.target.value);
                        setDifficulty(nextCategory?.difficulties[0]?.difficulty ?? "EASY");
                    }}>
                        {categories.map((item) => (
                            <option key={item.categoryName} value={item.categoryName}>
                                {item.categoryName}
                            </option>
                        ))}
                    </Select>
                    )}
                </div>

                    <Select label='Difficulty' value={difficulty} className='pb-4'
                    onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                        {availableDifficulties.map((item) => (
                            <option key={item.difficulty} value={item.difficulty}>
                                {item.difficulty}
                            </option>
                        ))}
                    </Select>

                    <Select label='Number of questions' value={nbQuestions}
                    onChange={(event) => setNbQuestions(Number(event.target.value))}>
                        {[5, 10, 15].filter((count) => count <= availableQuestions)
                        .map((count) => (
                            <option key={count} value={count}>
                                {count} questions
                            </option>
                        ))}
                    </Select>
                </div>

                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)} />
                    Public room (listed in the lobby). Otherwise, only people
                    with the code can join.
                </label>

                <Button type="submit" loading={submitting}>Create room</Button>

                <p className="text-sm text-slate-500">
                        {availableQuestions} questions available
                </p>
            </form>
        </section>
    );
}

export default CreateRoomForm;
