import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useState, useEffect } from "react";
import { Input, Button, useToast } from "../components/ui";
import { useAuth } from '../contexts/useAuth';
import FriendCard from '../components/friends/FriendCard';
import type { FriendUser, FriendRelationStatus, FriendshipDto } from '../types/friends';
import { socket } from '../lib/socket';
import { usePresence } from '../contexts/usePresence';
import { useTranslation } from "react-i18next";


function Friends() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debounceSearch, setDebounceSearch] = useState('');

  const { removeFriendStatuses } = usePresence();

  useEffect(() => {
    const timer = setTimeout(() => {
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
    queryFn: async () => {
      const res = await apiFetch<{ data: FriendUser[] }>(
        `/users?search=${encodeURIComponent(debounceSearch)}`);
        return res.data ?? [];
      },
    enabled: debounceSearch.length > 0,
  });

  const sendRequestMutation = useMutation({
    mutationFn: (friendId: number) =>
      apiFetch('/friends/requests', {
        method: 'POST',
        body: JSON.stringify({ friendId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({ variant: "success", message: t('friends.request_sent') });
    },
    onError: (err: Error) => {
      showToast({
        variant: 'error', 
        message: err.message || t('friends.impossible_send')});
    }
  });

  const acceptRequestMutation = useMutation({
    mutationFn: (requestId: number) =>
      apiFetch(`/friends/requests/${requestId}/accept`, {
        method: 'PATCH',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({variant:'success', message: t('friends.request_accepted') });
    },
    onError: (err :Error) => {
      showToast({
        variant: 'error', 
        message: err.message || t('friends.impossible_accept') });
    }
  });

  const cancelOrRejectMutation = useMutation({
    mutationFn: (requestId: number) =>
      apiFetch(`/friends/requests/${requestId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({variant:'info', message: t('friends.request_suppressed')});
    },
    onError: (err: Error) => {
      showToast({
        variant: 'error', 
        message: err.message || t('friends.impossible_suppress')});
    },
  });

  const removeFriendMutation = useMutation({
    mutationFn: (friendId: number) =>
      apiFetch(`/friends/${friendId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_data, friendId) => {
      removeFriendStatuses(friendId);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({ variant: 'info', message: t('friends.friend_removed')});
    },
    onError: (err: Error) => {
      showToast({ 
        variant: 'error', 
        message: err.message || t('friends.impossible_remove') });
    },
  });

  useEffect(() => {
    const handleRequestReceived = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({variant:'info', message: t('friends.request_recieved')});
    };

    const handleRequestAccepted = (payload?: { message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({
        variant:'success', 
        message: payload?.message || t('friends.request_accepted')});
    };

    const handleFriendsRemoved = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    };

    socket.on('friend:request_received', handleRequestReceived);
    socket.on('friend:request_accepted', handleRequestAccepted);
    socket.on('friend:removed', handleFriendsRemoved);

    return () => {
      socket.off('friend:request_received', handleRequestReceived);
      socket.off('friend:request_accepted', handleRequestAccepted);
      socket.off('friend:removed', handleFriendsRemoved)
    };
  }, [queryClient, showToast]);

  const getRelationInfo = (targetUser: FriendUser) => {
    const isFriend = friends.some((f) => f.id === targetUser.id);
    if (isFriend) return { state: 'FRIEND' as FriendRelationStatus};

    const sentReq = sentRequests.find((req) => req.friendId === targetUser.id);
    if (sentReq) return { state: 'SENT' as FriendRelationStatus, requestId: sentReq.id};

    const receivedReq = receivedRequests.find((req) => req.userId === targetUser.id);
    if (receivedReq) return { state: 'RECEIVED' as FriendRelationStatus, requestId: receivedReq.id };

    return { state: 'NONE' as FriendRelationStatus };
  };

  if (isFriendsPending) {
    return (
      <main className="min-h-screen bg-page px-4 py-16">
        <div className="mx-auto max-w-3xl">
          <p className="text-muted">{t('friends.loading')}</p>
        </div>
      </main>
    );
  }

  if (isFriendsError) {
    return (
      <main className="min-h-screen bg-page px-4 py-16">
        <div className="mx-auto max-w-3xl">
          <p className="text-slate-400">{t('friends.impossible_load')}</p>
        </div>
      </main>
    );
  }

  const filteredSearchResults = searchResults.filter((u) => u.id !== currentUser?.id);
  const hasPendingRequests = receivedRequests.length > 0 || sentRequests.length > 0;
  

  return (
    <main className="min-h-screen bg-page px-4 py-16">
      <div className="mx-auto max-w-3xl">
        <section>
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold">{t('friends.my_friends')}</h1>
            <Button type="button" variant="primary" size="md"
                    onClick={() => {
                      setShowSearch(!showSearch);
                      if (showSearch) setSearchQuery('');
                    }}
                  >
                    {showSearch ? t('friends.close_search'): t('friends.add_a_friend')}
            </Button>
          </div>

          {showSearch && (
            <div className='mt-4 rounded-xl border border-border bg-surface p-4'>
              <Input
                label={t('friends.search_username')}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder= {t('friends.search_by_username')}
                autoFocus
              />

              {debounceSearch.length > 0 && (
                <div className='mt-4 space-y-3'>
                  {isSearching ? (
                    <p className='text-sm text-slate-400'>
                      {t('friends.searching')}
                    </p>
                  ) : filteredSearchResults.length === 0 ? (
                    <p className='text-sm text-slate-400'>
                      {t('friends.no_player')}
                    </p>
                  ) : (
                    filteredSearchResults.map((targetUser) => {
                    const { state, requestId } = getRelationInfo(targetUser);

                    return(
                      <FriendCard
                        key={targetUser.id}
                        friend={targetUser}
                        friendState={state}
                        onAdd={(userId) => sendRequestMutation.mutate(userId)}
                        onRemove={(userId) => removeFriendMutation.mutate(userId)}
                        onCancel={() => {
                          if (requestId) cancelOrRejectMutation.mutate(requestId) }}
                        onAccept={() => {
                          if (requestId) acceptRequestMutation.mutate(requestId) }}
                        onRefuse={() => {
                          if (requestId) cancelOrRejectMutation.mutate(requestId) }}
                      />
                    );
                  })
                )}
                </div>
              )}
            </div>
          )}
        </section>

        {hasPendingRequests && (
          
          <section className='space-y-6'>
            {receivedRequests.length > 0 && (
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-x1 font-semibold text-white"> {t('friends.recieved_requests')}</h2>
                  <span className="rounded-full bg-cyan-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
                    {receivedRequests.length}
                  </span>
                </div>
                  <div className='mt-3 space-y-3'>
                    {receivedRequests.map((req) => (
                      req.user &&
                      <FriendCard
                       key={req.id}
                       friend={req.user}
                       friendState='RECEIVED'
                       onAccept={() => acceptRequestMutation.mutate(req.id)}
                       onRefuse={() => cancelOrRejectMutation.mutate(req.id)}
                      />
                    ))}
                  </div>

              </div>
            )}

            {sentRequests.length > 0 && (
              <div>
                <h2 className='text-xl font-semibold text-white'>
                  {t('friends.sent_requests')}
                </h2>
                <div className='mt-3 space-y-3'>
                  {sentRequests.map((req) => (
                      req.friend &&
                      <FriendCard
                        key={req.id}
                        friend={req.friend}
                        friendState='SENT'
                        onCancel={() => cancelOrRejectMutation.mutate(req.id)}
                      />
                    ))
                  }
                </div>
              </div>
            )}
          </section>
        )}

        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{t('friends.friends_list')}</h2>
            <span className="text-sm text-slate-400">
              {friends.length} {t('friends.friends')}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {friends.map((friend) => (
              <FriendCard
              key={friend.id}
              friend={friend}
              friendState='FRIEND'
              onRemove={(userId) => removeFriendMutation.mutate(userId)}
              />
            
            ))}
            {friends.length === 0 && (
              <p className="rounded-xl bg-slate-900 p-6 text-center text-slate-400">
                {t('friends.no_friend')}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default Friends;
