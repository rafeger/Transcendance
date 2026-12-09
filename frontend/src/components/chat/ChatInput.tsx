import { useState, type SubmitEvent } from "react";

type ChatInputProps = {
    onSend: (content: string) => void;
};

function ChatInput({ onSend }: ChatInputProps) {
    const [message, setMessage] = useState('');

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const cleanMessage = message.trim();
        if (!cleanMessage) return ;

        onSend(cleanMessage);
        setMessage('');
    }

    return (
        <form onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-700 pt-3">
            <input type="text" value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ecrire un message..." maxLength={500}
            className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3
            text-sm text-white outline-none placeholder:text-slate-400 focus:border-indigo-500" />

            <button type="submit" disabled={!message.trim()}
            className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition
            hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40">
                Envoyer
            </button>
        </form>
    );
}

export default ChatInput;