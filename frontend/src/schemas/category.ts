import { z } from "zod";

export const categorySchema = z.array(
    z.object({
        categoryName: z.string(),
        difficulties: z.array(
            z.object({
                difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
                questionCount: z.number().int().nonnegative(),
            })
        ),
    })
);