export type FriendUser = {
  id:           number;
  userName:     string;
  bio:          string | null;
  createdAt:    string;
  avatarUrl:    string | null;
  totalScore:   number;
  gamesPlayed:  number;
  connected?:   boolean;
};

export type FriendRelationStatus = 'FRIEND' | 'SENT' | 'RECEIVED' | 'NONE';

export type FriendshipDto = {
    id:         number;
    status:     string;
    createdAt:  string;
    userId:     number;
    friendId:   number;
    user?:      FriendUser;
    friend?:    FriendUser;
};