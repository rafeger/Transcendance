import React, { useState, useEffect } from "react";
import { Input, Button, useToast } from "../components/ui";
import { profileSchema, type ProfileFormData } from "../schemas/profile";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AvatarUploader } from '../components/profile/AvatarUploader';
import { TwoFactorSettings } from '../components/profile/TwoFactorSettings';
import { useAuth } from '../contexts/useAuth';
import MatchHistory from "../components/profile/History";
import StatCard from "../components/profile/StatCard";
import ScoreChart from "../components/profile/ScoreChart";
import CategoryChart from "../components/profile/CategoryChart";
import ProgressBar from "../components/profile/ProgressBar";
import AchievementCard from "../components/progression/AchievementCard";
import { useMatchHistory, useUserStats } from "../lib/stats";
import { useProgress } from "../lib/progression";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

type Profile = {
    username:   string; 
    bio:        string;
};

function Profile() {
    const { t } = useTranslation();
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState<Profile>({
        username: "",
        bio: "",
    });

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<ProfileFormData>({
        resolver: zodResolver(profileSchema),
        defaultValues: profile,
    });

    const { showToast } = useToast();

    
    const [isEdit, setEdit] = useState(false);
    const [addFriend, setAddFriend] = useState(false);
    const [friendUsername, setFriendUsername] = useState("");
    
    // statistiques réelles (API #28), rechargées à chaque visite du profil
    const userName = user?.userName;
    const { data: stats, isError: statsError } = useUserStats(userName);
    const [historyPage, setHistoryPage] = useState(1);
    const { data: history } = useMatchHistory(userName, historyPage);
    const winRate = stats && stats.gamesPlayed > 0
        ? `${Math.round((stats.wins / stats.gamesPlayed) * 100)}%` : "—";
    // niveau, XP et succès (#45), mis à jour à la fin de chaque partie
    const { data: progression } = useProgress(userName);
    const unlocked = progression?.achievements.filter((a) => a.unlockedAt !== null) ?? [];

    // Charge profil depuis backend
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await fetch('/api/users/me', {
                    method: 'GET',
                    credentials: 'include', //to save jwt in the front 
                });
                if (response.ok) {
                    const userData = await response.json();
                    const user = userData.user || userData;

                    const formattedProfile: Profile = {
                        username: user.userName || "",
                        bio: user.bio || "",
                    };

                    setProfile(formattedProfile);
                    reset(formattedProfile); //pre remplit formulaire
                }
            }
            catch (error){
                console.error("Error during thue update of the profile: ", error);
            }
        };

        fetchProfile();
    }, [reset]);


      const onSubmit = async (data: ProfileFormData) => {
        try {
            const payload = {
                userName: data.username,
                bio: data.bio,
            };

            const response = await fetch('/api/users/me', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json'},
                credentials: 'include', //to save jwt in the front 
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            // si username déjà pris : error
            if (!response.ok) {
                showToast({
                    title: "Error",
                    message: result.message || "Failed to update profile !",
                    variant: "error",
                });
                return;
            }
            
            const updatedUser = result.user || result;
            // garde le Header et le reste de l'app à jour (nouveau pseudo)
            updateUser({ userName: updatedUser.userName });
            setProfile({

                ...profile,
                username: updatedUser.userName || data.username,
                bio: updatedUser.bio ?? data.bio,
            });
            setEdit(false);
            
            showToast({
                title: "Success",
                message: "Your profile has been updated!",
                variant: "success",
            });
        }
        catch {
            showToast({
                title: "Network Error",
                message: "Unable to reach server",
                variant: "error",
            });
        }
    };

    function handleEdit() {
        reset(profile);
        setEdit(true);
    }

    function handleCancel() {
        reset(profile);
        setEdit(false);
    }

    function handleFriend(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!friendUsername.trim()) return ;
        console.log("You send a friend request to: ", friendUsername);
        setFriendUsername("");
        setAddFriend(false);
    }

    return (
        <main className="min-h-screen bg-page px-4 py-16">

            {progression && <ProgressBar progress={progression.progress} />}

            {user && (
                <div className="mb-8 space-y-3">
                    <h2 className="text-xl font-bold">{profile.username || user.userName}</h2>
                    <AvatarUploader
                        userName={user.userName}
                        avatarUrl={user.avatarUrl}
                        onChange={(avatarUrl) => updateUser({ avatarUrl })}
                    />
                </div>
            )}

            <div className="mt-4">
                <Button type="button" variant="primary" size="md" 
                onClick={() => setAddFriend(!addFriend)}>{t('profile.add_friend')}</Button>

                {addFriend && (
                    <form onSubmit={handleFriend} 
                    className="mt-4 flex gap-2">
                        <input type="text" value={friendUsername}
                        onChange={(e) => setFriendUsername(e.target.value)}
                        placeholder="Enter an username..."
                        className="min-w-0 rounded-lg border border-border
                        bg-surface p-2 text-fg" />

                        <Button type="submit" variant="primary" size="md">{t('profile.send')}</Button>
                    </form>
                )}
            </div>

            {user?.hasPassword && <TwoFactorSettings />}

            <section className="mt-8">
                <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 className="text-2xl font-bold">Informations</h2>
                    {!isEdit && (
                        <Button type="button" onClick={handleEdit}
                        variant="primary" size="md">{t('profile.modify')}</Button>
                    )}
                </div>

                {isEdit ? (
                    <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">

                        <Input label="Username" {... register('username')}
                        error={errors.username?.message} />

                        <Input label="Biography (optional)" {... register('bio')}
                        error={errors.bio?.message} />

                        <Button type="submit" variant="secondary"
                        size="md" className="mr-2">{t('profile.submit')}</Button>

                        <Button type="button" onClick={handleCancel}
                        variant="danger" size="md">{t('profile.cancel')}</Button>
                    </form>
                ) : (
                    <div className="mt-6 space-y-4 p-2">
                        <p>{t('profile.label_username')}: {profile.username || t('profile.no_info')}</p>
                        <p>{t('profile.bio')}: {profile.bio || t('profile.no_info')}</p>
                    </div>
                )}
            </section>

            <section className="mt-10" aria-labelledby="achievements-title">
                <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 id="achievements-title" className="text-2xl font-bold">Achievements</h2>
                    {progression && (
                        <span className="text-muted">{progression.unlocked} / {progression.total}</span>
                    )}
                </div>

                {progression && (unlocked.length === 0 ? (
                    <p className="mt-4">{t('profile.no_achievements')}</p>
                ) : (
                    <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {unlocked.map((achievement) => (
                            <AchievementCard key={achievement.code} achievement={achievement} compact />
                        ))}
                    </ul>
                ))}
                <Link to="/achievements"
                className="mt-4 inline-block font-medium underline decoration-primary underline-offset-4 hover:decoration-2">
                    {t('profile.see_all')}
                </Link>
            </section>

            <section className="mt-10">
                <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 className="text-2xl font-bold">{t('profile.stats')}</h2>
                </div>

                {statsError ? (
                    <p className="mt-4 text-error">{t('profile.stats_cards.error_stats')}</p>
                ) : !stats ? (
                    <p className="mt-4">{t('profile.stats_cards.loading')}</p>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 mt-4">
                        <StatCard title={t('profile.stats_cards.games_played')} value={stats.gamesPlayed} />
                        <StatCard title={t('profile.stats_cards.games_won')} value={stats.wins} />
                        <StatCard title={t('profile.stats_cards.win_rate')} value={winRate} />
                        <StatCard title={t('profile.stats_cards.best_score')} value={stats.bestScore} />
                        <StatCard title={t('profile.stats_cards.correct_answers')}
                        value={stats.correctRate === null ? "—" : `${stats.correctRate}%`} />
                        <StatCard title={t('profile.stats_cards.average')}
                        value={stats.avgResponseMs === null ? "—" : `${(stats.avgResponseMs / 1000).toFixed(1)} s`} />
                        <StatCard title={t('profile.stats_cards.total_pts')} value={stats.totalScore} />
                        <StatCard title={t('profile.stats_cards.favorite_category')} value={stats.favoriteCategory ?? "—"} />
                    </div>
                )}
            </section>

            {stats && <ScoreChart scores={stats.recentScores} />}
            {stats && stats.categories.length > 0 && <CategoryChart categories={stats.categories} />}
            {history && userName && (
                <MatchHistory matches={history.data} userName={userName}
                page={historyPage} totalPages={history.meta.totalPages} onPageChange={setHistoryPage} />
            )}
        </main>
    );
}

export default Profile;
