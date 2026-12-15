import { ResponsiveContainer, PieChart, Pie, Sector, Tooltip } from "recharts";
import { useTheme } from "../../contexts/ThemeContext";
import { useTranslation } from "react-i18next";

export type CategoryStat = { category: string; games: number; };

type Props = {
    categories: CategoryStat[];
};

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];
// sépia, vert, or, bleu canard : lisibles sur le parchemin
const PAPYRUS_COLORS = ['#8a5a2b', '#2c6419', '#b8860b', '#1b5866'];

function CategoryChart({ categories }: Props) {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const colors = theme === 'papyrus' ? PAPYRUS_COLORS : COLORS;

    if (categories.length === 0) {
        return <p>{t('profile.category_chart.no_cat')}</p>
    }

    return (
        <section className="mt-6 rounded-xl border border-muted bg-surface p-4">
            <h2 className="mb-4 text-xl font-bold">
                {t('profile.category_chart.title')}
            </h2>

            <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie data={categories} dataKey="games" nameKey="category"
                        cx="50%" cy="50%" outerRadius={120}
                        label={({name, percent}) =>
                        `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                            shape={(props) => (
                                <Sector {...props}
                                fill={colors[props.index % colors.length]}
                                />
                            )}
                        />
                        <Tooltip />
                    </PieChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-4">
                {categories.map((item, index) => (
                    <div key={item.category} className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: colors[index % colors.length] }} />

                        <span className="text-sm text-fg">
                            {item.category}
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

export default CategoryChart;