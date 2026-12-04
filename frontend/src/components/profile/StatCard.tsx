import { useTheme } from "../../contexts/ThemeContext";
import { Card } from "../ui";

type StatCardProps = {
    title: string;
    value: string | number;
};

function StatCard({ title, value }: StatCardProps) {
    const { theme } = useTheme();

    return (
        <Card padding="md" className={`${theme === 'dark' ? "bg-surface" :
            theme === 'light' ? "bg-pink-200" : "bg-yellow-50"}`}>
            <p className="text-sm text-slate-400">{title}</p>
            <p className="mt-2 text-3xl font-bold">{value}</p>
        </Card>
    );
}

export default StatCard;