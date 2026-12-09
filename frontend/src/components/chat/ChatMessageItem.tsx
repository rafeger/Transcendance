import type { ChatMessage } from "../../types/chat";

type ChatMessageItemProps = {
    message: ChatMessage;
    isOwnMessage: boolean;
};

function ChatMessageItem({ message, isOwnMessage }: ChatMessageItemProps) {
    const time = new Date(message.at).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    });

    return (
        <div className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2
            ${isOwnMessage ? 'bg-indigo-600 text-white' : 'text-slate-700 text-white'}`}>
                <div className="mb-1 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold">
                        {isOwnMessage ? 'Vous' : message.author}
                    </span>

                    <span className="text-xs text-slate-300">
                        {time}
                    </span>
                </div>

                <p className="break-words whitespace-pre-wrap text-sm">
                    {message.content}
                </p>
            </div>
        </div>
    );
}

export default ChatMessageItem;