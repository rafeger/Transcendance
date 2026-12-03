export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export type CategoryDifficulty = {
    difficulty: Difficulty;
    questionCount: number;
};

export type CategoryData = {
    categoryName: string;
    difficulties: CategoryDifficulty[];
};