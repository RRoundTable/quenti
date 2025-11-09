import { db, eq, and, asc } from "@quenti/drizzle";
import { term } from "@quenti/drizzle/schema";

export const reorder = async (
  dbClient: typeof db,
  studySetId: string,
  submissionId?: string,
) => {
  // Sort all of the terms by rank, and update the ranks to be consecutive
  const terms = await dbClient
    .select()
    .from(term)
    .where(
      and(
        eq(term.studySetId, studySetId),
        submissionId
          ? and(eq(term.submissionId, submissionId), eq(term.ephemeral, true))
          : eq(term.ephemeral, false),
      ),
    )
    .orderBy(asc(term.rank));

  if (!terms.length) return;

  // Update ranks using batch
  await dbClient.batch(
    terms.map((t, i) =>
      dbClient
        .update(term)
        .set({ rank: i })
        .where(eq(term.id, t.id)),
    ),
  );
};
