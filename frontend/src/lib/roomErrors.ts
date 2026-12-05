import type { RoomResult } from "../contexts/RoomContext";

type FailedResult = Extract<RoomResult, { ok: false }>;

const MESSAGES: Record<FailedResult["code"], string> = {
    ROOM_NOT_FOUND: "No room with this code.",
    ROOM_FULL: "This room is full.",
    ALREADY_IN_ROOM: "You are already in a room. Leave it first.",
    INVALID_STATE: "You can't do that right now.",
    NO_RESPONSE: "The server did not answer. Check your connection and try again.",
};

export function roomErrorMessage(code: FailedResult["code"]): string {
    return MESSAGES[code];
}
