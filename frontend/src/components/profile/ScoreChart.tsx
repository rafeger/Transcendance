import { CartesianGrid, Line, XAxis, YAxis,
    ResponsiveContainer, LineChart, Tooltip } from 'recharts';
import { useTheme } from '../../contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

// recharts veut des couleurs en props (attributs SVG) : on les choisit ici
const COLORS = { grid: '#b8a4fe', axis: '#c0bfbc', line: '#8B5CF6' };
const PAPYRUS_COLORS = { grid: '#d8bd91', axis: '#6b4c2c', line: '#8a5a2b' };

type Props = {
    /** Scores des dernières parties, de la plus ancienne à la plus récente. */
    scores: { date: string | null; score: number }[];
};

function ScoreChart({ scores }: Props) {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const colors = theme === 'papyrus' ? PAPYRUS_COLORS : COLORS;
    const chartData = scores.map((game, index) => ({
        match: `Game ${index + 1}`, score: game.score,
    }));

    if (scores.length === 0) {
        return <p className="mt-6">{t('profile.score_chart.no_data')}</p>;
    }

    return (
        <div className='mt-6 rounded-xl border border-muted bg-surface p-4'>
            <h2 className='mb-4 text-xl font-bold'>{t('profile.score_chart.title')}</h2>

            <div className='h-72 w-full'>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                        <CartesianGrid stroke={colors.grid}/>
                        <XAxis dataKey="match" stroke={colors.axis}/>
                        <YAxis stroke={colors.axis} allowDecimals={false}/>
                        <Tooltip />
                        <Line type="monotone" dataKey="score" name='Score'
                        stroke={colors.line} strokeWidth={3} dot={{ r: 4 }}
                        activeDot={{ r: 7 }} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

export default ScoreChart;
