// i want this to match my backend
export type RoomPlayer = {
    userId: number; 
    displayName: string;
    avatarUrl: string | null;
    ready: boolean;
    score?: number;//I added this 
    connected: boolean; // I added this
};

export type RoomState = {
    code: string;
    name: string;
    isPublic: boolean;
    state: "LOBBY" | "PLAYING";
    hostId: number;
    maxPlayers: number;
    players: RoomPlayer[];
};

export type RoomSummary = {
    code: string;
    name: string;
    hostName: string;
    playerCount: number;
    maxPlayers: number;
};

export type RoomErrorCode =
    | "ROOM_NOT_FOUND"
    | "ROOM_FULL"
    | "ALREADY_IN_ROOM"
    | "INVALID_STATE";

export type Ack<T extends object = object> =
    | ({ ok: true } & T)
    | { ok: false; code: RoomErrorCode };

export type SessionSync = {
    rooms: RoomSummary[];
    currentRoom: RoomState | null;
};

//My old type
// export type Player = {
//     id: string;
//     username: string;
//     avatar: string;
//     isReady: boolean;
//     isHost: boolean;
    
// };
