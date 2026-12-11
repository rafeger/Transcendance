export type FriendUser = {
  id:           number;
  userName:     string;
  createdAt:    string;
  avatarUrl:    string | null; 
  connected?:   boolean;
};

export type FriendRelationStatus = 'FRIEND' | 'SENT' | 'RECEIVED' | 'NONE';