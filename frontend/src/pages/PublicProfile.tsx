import { useState, useEffect } from "react";
import { Button, PresenceBadge } from "../components/ui";
import { useAuth } from '../contexts/useAuth';
import MatchHistory from "../components/profile/History";
import StatCard from "../components/profile/StatCard";
import ScoreChart from "../components/profile/ScoreChart";
import CategoryChart from "../components/profile/CategoryChart";
import ProgressBar from "../components/profile/ProgressBar";
import AchievementCard from "../components/progression/AchievementCard";
import { useMatchHistory, useUserStats } from "../lib/stats";
import { useProgress } from "../lib/progression";
import { Link, useParams, Navigate } from "react-router-dom";
import { useFriendStatus } from '../contexts/usePresence.ts';

const DEFAULT_AVATAR = "/api/avatars/default.svg";

export type PublicUser = {
  id:           number;
  userName:     string;
  bio?:         string;
  createdAt:    string;
  avatarUrl?:    string;
  connected?:  boolean;  
};

function PublicProfile() {
    const { username } = useParams<{ username: string }>();
    const { user: currentUser } = useAuth();
    const [player, setPlayer] = useState<PublicUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    const status = useFriendStatus(player?.id ?? 0);

    const { data: stats, isError: statsError } = useUserStats(username);
    const [historyPage, setHistoryPage] = useState(1);
    const { data: history } = useMatchHistory(username, historyPage);
    const { data: progression } = useProgress(username);

    const winRate = stats && stats.gamesPlayed > 0
        ? `${Math.round((stats.wins / stats.gamesPlayed) * 100)}%`
        : "—";

    useEffect(() => {
        if (!username) return;

        const fetchPublicProfile = async () => {
            setLoading(true);
            setNotFound(false);
            try {
                const response = await fetch(`/api/users/${encodeURIComponent(username)}`, {
                    method: 'GET',
                    credentials: 'include',
                });
                if (!response.ok) {
                    setNotFound(true);
                    return;
                }
                const data = await response.json();
                setPlayer(data.user || data);
            }
            catch {
                setNotFound(true);
            }
            finally {
                setLoading(false);
            }
        };
        fetchPublicProfile();
    }, [username]);

    if (currentUser?.userName === username ) {
        return <Navigate to="/profile" replace />;
    }

    if (loading) return <main className="min-h-screen bg-page px-4 py-16">Loading...</main>;
    if (notFound || !player) return <Navigate to="/error404" replace/>;

    const unlocked = progression?.achievements.filter((a) => a.unlockedAt !== null) ?? [];
    //  const presence = status && (status ?? 'offline') === 'offline';

    return (
        <main className="min-h-screen bg-page px-4 py-16">
            {progression && <ProgressBar progress={progression.progress} />}

            <div className="mb-8 flex items-center gap-4">
                <img
                    src={player.avatarUrl ?? DEFAULT_AVATAR}
                    alt={`${player.userName}'s avatar`}
                    className="h-20 w-20 rounded-full object-cover"
                />
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl font-bold">{player.userName}</h1>
                        <PresenceBadge userId={player.id} fallbackOffline />
                    </div>
                        <p className="text-sm text-muted">
                        Membre depuis {new Date(player.createdAt).toLocaleDateString('fr-Fr')}
                    </p>
                </div>
            </div>

            <section className="mt-6">
                <h2 className="border-b border-border pb-2 text-xl font-bold">Biographie</h2>
                <p className="mt-3 text-fg">{player.bio || "Aucune biographie."}</p>
            </section>

             <section className="mt-10" aria-labelledby="achievements-title">
                <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 id="achievements-title" className="text-2xl font-bold">Achievements</h2>
                    {progression && (
                        <span className="text-muted">{progression.unlocked} / {progression.total}</span>
                    )}
                </div>

            {progression && (unlocked.length === 0 ? (
                    <p className="mt-4">No achievement yet: finish a game to unlock “First steps”.</p>
                ) : (
                    <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {unlocked.map((achievement) => (
                            <AchievementCard key={achievement.code} achievement={achievement} compact />
                        ))}
                    </ul>
                ))}
                <Link to="/achievements"
                className="mt-4 inline-block font-medium underline decoration-primary underline-offset-4 hover:decoration-2">
                    See all achievements and how to unlock them
                </Link>
            </section>

            <section className="mt-10">
                <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 className="text-2xl font-bold">Stats</h2>
                </div>

                {statsError ? (
                    <p className="mt-4 text-error">Could not load your stats.</p>
                ) : !stats ? (
                    <p className="mt-4">Loading…</p>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 mt-4">
                        <StatCard title="Games played" value={stats.gamesPlayed} />
                        <StatCard title="Games won" value={stats.wins} />
                        <StatCard title="Win rate" value={winRate} />
                        <StatCard title="Best score" value={stats.bestScore} />
                        <StatCard title="Correct answers"
                        value={stats.correctRate === null ? "—" : `${stats.correctRate}%`} />
                        <StatCard title="Average answer time"
                        value={stats.avgResponseMs === null ? "—" : `${(stats.avgResponseMs / 1000).toFixed(1)} s`} />
                        <StatCard title="Total points" value={stats.totalScore} />
                        <StatCard title="Favorite category" value={stats.favoriteCategory ?? "—"} />
                    </div>
                )}
            </section>

            {stats && <ScoreChart scores={stats.recentScores} />}
            {stats && stats.categories.length > 0 && <CategoryChart categories={stats.categories} />}
            {history && username && (
                <MatchHistory 
                    matches={history.data} 
                    userName={username}
                    page={historyPage} 
                    totalPages={history.meta.totalPages} 
                    onPageChange={setHistoryPage} 
                />
            )}

            <div className="mt-8">
                <Link to="/friends">
                <Button variant="secondary">Retour aux amis</Button>
                </Link>
            </div>
        </main>
    );
}

export default PublicProfile;


