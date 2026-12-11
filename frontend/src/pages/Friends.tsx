import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { AvatarUploader } from '../components/profile/AvatarUploader';
import React, { useState, useEffect } from "react";
import { Input, Button, useToast } from "../components/ui";
import { useAuth } from '../contexts/useAuth';
import FriendCard from '../components/friends/FriendCard';
import type { FriendUser, FriendRelationStatus, FriendshipDto } from '../../types/friends.ts';


function Friends() {

  const { showToast } = useToast();
  const { isDark } = useTheme();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debounceSearch, setDebounceSearch] = useState('');

  useEffect(() => {
    const timer = setTimer(() => {
      setDebounceSearch(searchQuery.trim())
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery])

    const {
    data: friends = [],
    isPending: isFriendsPending,
    isError: isFriendsError,
  } = useQuery({
    queryKey: ['friends', 'all'],
    queryFn: () => apiFetch<FriendUser[]>('/friends/all'),
  });

  const { data: receivedRequests = [] } = useQuery({
    queryKey: ['friends', 'requests', 'received'],
    queryFn: () => apiFetch<FriendshipDto[]>('/friends/requests/received'),
  });

  const { data: sentRequests = [] } = useQuery({
    queryKey: ['friends', 'sent'],
    queryFn: () => apiFetch<FriendshipDto[]>('/friends/requests/sent'),
  });

  const { data: searchResults = [], isFetching: isSearching } = useQuery({
    queryKey: ['users', 'search', debounceSearch],
    queryFn: () => apiFetch<FriendUser[]>(`/users?search=${encodeURIComponent(debounceSearch)}`),
  });

  const sendRequestMutation = useMutation({
    mutationFn: (friendId: number) =>
      apiFetch('/friends/requests', {
        method: 'POST',
        body: JSON.stringify({ friendId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast("Demande d'ami envoye !", 'success');
    },
    onError: () => {
      showToast("Impossible d'envoyer la demande.",'error');
    }
  });

  const acceptRequestMutation = useMutation({
    mutationFn: (requestId: number) =>
      apiFetch(`/friends/requests/${requestId}/accept`, {
        method: 'PATCH',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast("Demande d'ami acceptee !", 'success');
    },
    onError: () => {
      showToast("Impossible d'accepter la demande.",'error');
    }
  });

  const cancelOrRejectMutation = useMutation({
    mutationFn: (requestId: number) =>
      apiFetch(`/friends/requests/${requestId}`, {
        method: 'DELETE',
      }),
    OnSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast("Demande supprimee.", 'info');
    },
    onError: () => {
      showToast("Impossible de supprimer la demande.",'error');
    },
  });

  const removeFriendMutation = useMutation({
    mutationFn: (friendId: number) =>
      apiFetch(`/friends/${friendId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast("Ami retire de votre liste.", 'info');
    },
    onError: () => {
      showToast("Impossible de retirer cet ami.",'error');
    },
  });

  const getRelationInfo = (targetUser: FriendUser) => {
    const isFriend = friends.some((f) => friends.id === targetUser.id);
    if (isFriend) return { state: 'FRIEND' as FriendRelationStatus};

    const sentReq = sentRequests.find((req) => req.friendId === targetUser.id);
    if (sentReq) return { state: 'SENT' as FriendRelationStatus, requestId: sentReq.id};

    const receivedReq = receivedRequests.find((req) => req.userId === targetUser.id);
    if (receivedReq) return { state: 'RECEIVED' as FriendRelationStatus, requestId: receivedReq.id };

    return { state: 'NONE' as FriendRelationStatus };
  };

  const bgClass = isDark
  ? 'bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700'
  : 'bg-gradient-to-r from-blue-200 via-cyan-200 to-emerald-200';


  if (isFriendsPending) {
    return (
      <main className={`min-h-screen px-4 py-16 ${bgClass}`}>
        <div className="mx-auto max-w_3xl">
          <p className="text-slate-400">Loading friends...</p>
        </div>
      </main>
    );
  }

  if (isFriendsError) {
    return (
      <main className={`min-h-screen px-4 py-16 ${bgClass}`}>
        <div className="mx-auto max-w-3xl">
          <p className="text-slate-400">Impossible to load friends.</p>
        </div>
      </main>
    );
  }

  const filteredSearchResults = searchResults.filter((u) => u.id !== currentUser?.id);
  const hasPendingRequests = receivedRequests.length > 0 || sentRequests.length > 0;
  

  return (
    <main className={`min-h-screen px-4 py-16 ${bgClass}`}>
      <div className="mx-auto max-w_3xl">
        <section>
          <div className="flex items-center justify-between">

        <h1 className="text-3xl font-bold">My Friends</h1>
      </div>


          </div>
      </section>
      {hasPendingRequests && (
        {receivedRequests.length > 0 && (
          <div>
          <div className="flex items-center gap-2">

          <h2 className="text-x1 font-semibold text-white"> Received requests</h2>
          <span className="rounded-full bg-cyan-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
          {receivedRequests.length}
          </span>
          
          </div>
          <div>
          {receivedRequests.map((req) => (
            req.user &&
            <FriendCard
            key={req.id}
            friend={req.user}
            friendState='RECEIVED'
            onAccept={() => acceptMutation.mutate(req.id)}
            onRefuse={() => cancelOrRejectMutation.mutate(req.id)}
            />
          ))}
          
          </div>

          </div>
        )}
      )}

        {sentRequests.map((req) => (
    req.friend &&
    <FriendCard
      key={req.id}
      friend={req.user}
      friendState='SENT'
      onCancel={() => cancelOrRejectMutation.mutate(req.id)}
    />
  ))

  }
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
