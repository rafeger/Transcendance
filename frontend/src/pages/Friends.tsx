import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { AvatarUploader } from '../components/profile/AvatarUploader';
import React, { useState, useEffect } from "react";
import { Input, Button, useToast } from "../components/ui";
import { useAuth } from '../contexts/useAuth';



type Friend = {
  id: number;
  username: string;
  online: boolean;
};

function Friends() {

  const { user, updateUser } = useAuth();

  const { showToast } = useToast();

  const { isDark } = useTheme();
  const {
    data: friends,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['friends'],
    queryFn: () => apiFetch<Friend[]>('/friends'),
  });

  const [addFriend, setAddFriend] = useState(false);
  const [friendUsername, setFriendUsername] = useState("");

  function handleFriend(event: React.SubmitEvent<HTMLFormElement>) {
     event.preventDefault()
     if (!friendUsername.trim()) return ;
     console.log("You send a friend request to: ", friendUsername);
     setFriendUsername("");
     setAddFriend(false);
  }

  if (isPending) {
    return (
      <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
        <div className="mx-auto max-w_3xl">
          <p className="text-slate-400">Loading friends...</p>
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
        <div className="mx-auto max-w-3xl">
          <p className="text-slate-400">Impossible to load friends.</p>
        </div>
      </main>
    );
  }

  return (
    <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
      <div className="mx-auto max-w_3xl">
        <h1 className="text-3xl font-bold">My Friends</h1>
      </div>

      <div className="mt-4">
        <Button type="button" variant="primary" size="md" 
                onClick={() => setAddFriend(!addFriend)}>
                  Add a friend
        </Button>
        {addFriend && (
            <form onSubmit={handleFriend} 
            className="mt-4 flex gap-2">
                <input type="text" value={friendUsername}
                onChange={(e) => setFriendUsername(e.target.value)}
                placeholder="Enter an username..."
                className="min-w-0 rounded-lg border border-white/20
                bg-slate-800 p-2" />
                <Button type="submit" variant="primary" size="md">Send</Button>
            </form>
          )}
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">My friends list</h2>
          <span className="text-sm text-slate-400">
            {friends.length} ami(s)
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {friends.map((friend) => (
            <div key={friend.id} className="flex items-center gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-semibold">{friend.username}</h3>
                <p
                  className={`mt-1 text-sm ${
                    friend.online ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {friend.online ? 'Connected' : 'Disconnected'}
                </p>
              </div>
            </div>
          ))}
          {friends.length === 0 && (
            <p className="rounded-xl bg-slate-900 p-6 text-center text-slate-400">
              You still don't have any friends.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

export default Friends;
