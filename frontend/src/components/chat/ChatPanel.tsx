import { useEffect, useRef } from "react";
import { useRoom } from "../../contexts/useRoom";
import { useAuth } from "../../contexts/useAuth";
import ChatInput from "./ChatInput";
import ChatMessageItem from "./ChatMessageItem";

function ChatPanel() {
    const { messages, sendMessage, currentRoom } = useRoom();
    const { user } = useAuth();

    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: 'smooth',
        });
    }, [messages]);

    if (!currentRoom) return null;

    return (
        <section className="flex h-[500px] flex-col rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white">
            <h2 className="mb-4 border-b border-slate-700 pb-3 text-lg font-bold">
                Chat du salon
            </h2>

            <div className="flex-1 space-y-3 overflow-y-auto">
                {messages.length === 0 && (
                    <p className="text-center text-sm text-slate-400">Aucun message pour le moment</p>
                )}

                {messages.map((message) => (
                    <ChatMessageItem key={message.id} message={message}
                    isOwnMessage={message.from === user?.id} />
                ))}

                <div ref={bottomRef} />
            </div>
            <ChatInput onSend={sendMessage} />
        </section>
    );
}

export default ChatPanel;