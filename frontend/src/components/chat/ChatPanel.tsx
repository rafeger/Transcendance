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
        <section className="flex h-[500px] flex-col rounded-2xl border border-border bg-panel p-4 text-fg">
            <h2 className="mb-4 border-b border-borderpb-3 text-lg font-bold">
                Chat du salon
            </h2>

            <div className="flex-1 space-y-3 overflow-y-auto">
                {messages.length === 0 && (
                    <p className="text-center text-sm text-muted-foreground">
                        Aucun message pour le moment
                    </p>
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