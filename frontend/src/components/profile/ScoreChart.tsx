import { CartesianGrid, Line, XAxis, YAxis,
    ResponsiveContainer, LineChart, Tooltip } from 'recharts';
import { useTranslation } from 'react-i18next';

type Props = {
    /** Scores des dernières parties, de la plus ancienne à la plus récente. */
    scores: { date: string | null; score: number }[];
};

function ScoreChart({ scores }: Props) {
    const { t } = useTranslation();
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
                        <CartesianGrid stroke='#b8a4fe'/>
                        <XAxis dataKey="match" stroke='#c0bfbc'/>
                        <YAxis stroke='#c0bfbc' allowDecimals={false}/>
                        <Tooltip />
                        <Line type="monotone" dataKey="score" name='Score'
                        stroke='#8B5CF6' strokeWidth={3} dot={{ r: 4 }}
                        activeDot={{ r: 7 }} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

export default ScoreChart;
