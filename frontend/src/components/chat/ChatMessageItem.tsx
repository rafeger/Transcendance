import { useTranslation } from "react-i18next";
import type { ChatMessage } from "../../types/chat";

type ChatMessageItemProps = {
    message: ChatMessage;
    isOwnMessage: boolean;
};

function ChatMessageItem({ message, isOwnMessage }: ChatMessageItemProps) {
    const { t } = useTranslation();
    const time = new Date(message.at).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    });

    return (
        <div className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2
            ${isOwnMessage ? 'bg-primary text-white' : 'bg-inset text-fg'}`}>
                <div className="mb-1 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold">
                        {isOwnMessage ? t('chat.you') : message.author}
                    </span>

                    <span className="text-xs opacity-75">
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