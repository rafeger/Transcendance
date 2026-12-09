import type { RoomResult } from "../contexts/RoomContext";

type FailedResult = Extract<RoomResult, { ok: false }>;

// Un message par code d'erreur du protocole (types/game.ts) : TypeScript
// refuse de compiler si un code du protocole n'a pas de message ici.
const MESSAGES: Record<FailedResult["code"], string> = {
    ROOM_NOT_FOUND: "No room with this code.",
    ROOM_FULL: "This room is full.",
    ALREADY_IN_ROOM: "You are already in a room. Leave it first.",
    INVALID_STATE: "You can't do that right now.",
    NOT_HOST: "Only the host can do that.",
    NOT_ENOUGH_PLAYERS: "Everyone must be ready, and you need at least 2 players.",
    QUESTIONS_UNAVAILABLE: "Not enough questions for these settings.",
    ALREADY_ANSWERED: "You already answered this question.",
    WRONG_QUESTION: "This question is over.",
    TOO_LATE: "Too late, time is up!",
    INVALID_CHOICE: "This answer does not exist.",
    NO_POWER: "You have no power left to use.",
    POWER_NOT_ALLOWED: "This power can't be used on this question.",
    BAD_MESSAGE: "The request was refused (invalid data).",
    UNAUTHORIZED: "You are not logged in anymore. Please log in again.",
    RATE_LIMITED: "Too many requests, slow down a little.",
    INTERNAL_ERROR: "Server error, please try again.",
    NO_RESPONSE: "The server did not answer. Check your connection and try again.",
};

/** Message à afficher pour une réponse refusée (avec le détail utile). */
export function roomErrorMessage(
    code: FailedResult["code"],
    failed?: Partial<FailedResult>,
): string {
    if (code === "QUESTIONS_UNAVAILABLE" && failed && "available" in failed) {
        return `Not enough questions for these settings (only ${failed.available} available).`;
    }
    return MESSAGES[code];
}
