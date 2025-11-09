import { shuffleArray } from "@quenti/lib/array";

import { TRPCError } from "@trpc/server";

import { db, eq, and } from "@quenti/drizzle";
import { container, term, studiableTerm } from "@quenti/drizzle/schema";
import type { NonNullableUserContext } from "../../lib/types";
import type { TSetShuffleLearnSchema } from "./set-shuffle-learn.schema";

type SetShuffleLearnOptions = {
  ctx: NonNullableUserContext;
  input: TSetShuffleLearnSchema;
};

export const setShuffleLearnHandler = async ({
  ctx,
  input,
}: SetShuffleLearnOptions) => {
  const [containerData] = await ctx.db
    .update(container)
    .set({ shuffleLearn: input.shuffleLearn })
    .where(
      and(
        eq(container.userId, ctx.session.user.id),
        eq(container.entityId, input.entityId),
        eq(container.type, "StudySet"),
      ),
    )
    .returning();

  if (!containerData) throw new TRPCError({ code: "NOT_FOUND" });

  if (input.shuffleLearn) {
    const termResults = await ctx.db
      .select({ id: term.id })
      .from(term)
      .where(
        and(
          eq(term.studySetId, input.entityId),
          eq(term.ephemeral, false),
        ),
      );

    const termIds = termResults.map((x) => x.id);
    const shuffledIds = shuffleArray(termIds);

    // Use batch insert/update
    await ctx.db.batch(
      shuffledIds.map((id, i) =>
        ctx.db
          .insert(studiableTerm)
          .values({
            userId: ctx.session.user.id,
            termId: id,
            containerId: containerData.id,
            correctness: 0,
            studiableRank: i,
            mode: "Learn",
          })
          .onConflictDoUpdate({
            target: [
              studiableTerm.userId,
              studiableTerm.containerId,
              studiableTerm.termId,
              studiableTerm.mode,
            ],
            set: {
              studiableRank: i,
            },
          }),
      ),
    );
  } else {
    await ctx.db
      .update(studiableTerm)
      .set({ studiableRank: null })
      .where(
        and(
          eq(studiableTerm.userId, ctx.session.user.id),
          eq(studiableTerm.containerId, containerData.id),
        ),
      );
  }
};

export default setShuffleLearnHandler;
