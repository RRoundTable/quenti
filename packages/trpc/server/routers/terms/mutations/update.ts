import { db, eq } from "@quenti/drizzle";
import { term } from "@quenti/drizzle/schema";

export const bulkUpdateTerms = async (
  terms: Array<{
    id: string;
    word: string;
    definition: string;
    wordRichText: string | null;
    definitionRichText: string | null;
    rank: number;
  }>,
  studySetId: string,
) => {
  if (terms.length === 0) return;

  // Use batch insert/update for better performance
  await db.batch(
    terms.map((termData) =>
      db
        .insert(term)
        .values({
          id: termData.id,
          word: termData.word,
          definition: termData.definition,
          wordRichText: termData.wordRichText,
          definitionRichText: termData.definitionRichText,
          rank: termData.rank,
          studySetId,
        })
        .onConflictDoUpdate({
          target: term.id,
          set: {
            word: termData.word,
            definition: termData.definition,
            wordRichText: termData.wordRichText,
            definitionRichText: termData.definitionRichText,
          },
        }),
    ),
  );
};
