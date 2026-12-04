type JokerProps = {
    onFiftyFifty: () => void;
    usedJokers: string[];
};

function Joker({ onFiftyFifty, usedJokers }: JokerProps) {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4
        ">
            <button type="button" disabled={usedJokers.includes("fifty")}
            onClick={onFiftyFifty}
            className="rounded-xl border p-3 disabled:opacity-40 flex flex-col
            bg-linear-to-r from-blue-600 via-green-500 to-red-600">
                <span className="bold text-xl">50/50</span>
                <span className="text-sm">Remove 2 answers</span>
            </button>
        </div>
    );
}

export default Joker;