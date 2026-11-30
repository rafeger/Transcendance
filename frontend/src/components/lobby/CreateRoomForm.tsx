import { useState, type SubmitEvent } from "react";
import { Input, Button, Select } from "../ui";
import type { Category } from "../../data/questions";

type CreateRoomProps = {
    onCreate: (
        name: string,
        maxPlayers: number,
        category: Category,
        difficulty: "easy" | "medium" | "hard",
        nbQuestions: number,
        timeLimit: number,
    ) => void;
};

function CreateRoomForm({ onCreate }: CreateRoomProps) {
    const [name, setName] = useState("");
    const [maxPlayers, setMaxPlayers] = useState(4);
    const [error, setError] = useState("");
    const [category, setCategory] = useState<Category>("maths");
    const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("easy");
    const [nbQuestions, setNbQuestions] = useState(5);
    const [timeLimit, setTimeLimit] = useState(10);

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const roomName = name.trim();

        if (!roomName) {
            setError("Please enter a room name!");
            return;
        }
        setError("");
        onCreate(roomName, maxPlayers, category, difficulty, nbQuestions, timeLimit);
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
                    onChange={(event) => setDifficulty(event.target.value as
                        "easy" | "medium" | "hard"
                    )}>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                    </Select>

                    <Select label='Number of questions' value={nbQuestions}
                    className='pb-4'
                    onChange={(event) => setNbQuestions(Number(event.target.value))}>
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                    </Select>

                    <Select label='Time limit' value={timeLimit} className='pb-2'
                    onChange={(event) => setTimeLimit(Number(event.target.value))}>
                        <option value={5}>5</option>
                        <option value={7}>7</option>
                        <option value={10}>10</option>
                    </Select>
                </div>

                <div className="justify-end">
                    <Button type="submit" variant="primary" size="md">
                        Create a room
                    </Button>
                </div>
            </form>
        </section>
    );
}

export default CreateRoomForm;