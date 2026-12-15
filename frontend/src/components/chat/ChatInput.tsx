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
        className="flex items-center gap-2 border-t border-border pt-3">
            <input type="text" value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ecrire un message..." maxLength={500}
            className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-3
            text-sm text-fg outline-none placeholder:text-muted focus:border-primary" />

            <button type="submit" disabled={!message.trim()}
            className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition
            hover:bg-primaary-hover disabled:cursor-not-allowed disabled:opacity-40">
                Envoyer
            </button>
        </form>
    );
}

export default ChatInput;