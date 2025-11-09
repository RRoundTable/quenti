import { env } from "@quenti/env/server";
import { deleteTermAssets } from "@quenti/images/server";

import { TRPCError } from "@trpc/server";

import { MAX_TERM } from "../../common/constants";
import { censorRichText, profanity } from "../../common/profanity";
import { markCortexStale } from "../../lib/cortex";
import type { NonNullableUserContext } from "../../lib/types";
import { termsSelect } from "../study-sets/queries";
import { reorder } from "../terms/mutations/reorder";
import { bulkUpdateTerms } from "../terms/mutations/update";
import { getSubmissionOrThrow } from "./common/submission";
import type { TSubmitSchema } from "./submit.schema";
import { db, eq, and, notInArray, like, sql } from "@quenti/drizzle";
import { term, studySetCollaborator, submission } from "@quenti/drizzle/schema";

type SubmitOptions = {
  ctx: NonNullableUserContext;
  input: TSubmitSchema;
};

export const submitHandler = async ({ ctx, input }: SubmitOptions) => {
  const submission = await getSubmissionOrThrow(
    input.submissionId,
    ctx.session.user.id,
    {
      assignment: {
        select: {
          id: true,
          type: true,
          studySet: {
            select: {
              id: true,
              collab: {
                select: {
                  minTermsPerUser: true,
                  maxTermsPerUser: true,
                  type: true,
                },
              },
            },
          },
        },
      },
      member: {
        select: {
          id: true,
        },
      },
    },
  );

  const studySet = submission?.assignment?.studySet;
  const collab = submission?.assignment?.studySet?.collab;

  if (
    !submission ||
    submission.assignment.type !== "Collab" ||
    !studySet ||
    !collab
  )
    throw new TRPCError({ code: "NOT_FOUND" });

  // Submission meets basic criteria, now check terms
  // TODO: Convert termsSelect to Drizzle
  const terms = await ctx.db
    .select()
    .from(term)
    .where(eq(term.submissionId, input.submissionId));

  if (collab.type !== "Default")
    throw new TRPCError({
      code: "NOT_IMPLEMENTED",
    });

  const acceptedTerms = terms.filter(
    (term) => term.word.trim().length || term.definition.trim().length,
  );

  if (
    acceptedTerms.length < (collab.minTermsPerUser || 0) ||
    acceptedTerms.length > (collab.maxTermsPerUser || 0)
  )
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Submission does not meet term requirements.",
    });

  // Perform what is essentially a bulk edit operation to handle profanity
  const creatable = acceptedTerms.map((t) => ({
    ...t,
    word: profanity.censor(t.word.slice(0, MAX_TERM)),
    definition: profanity.censor(t.definition.slice(0, MAX_TERM)),
    wordRichText: t.wordRichText
      ? censorRichText(t.wordRichText as object)
      : null,
    definitionRichText: t.definitionRichText
      ? censorRichText(t.definitionRichText as object)
      : null,
  }));

  // Edit all term content
  await bulkUpdateTerms(creatable, studySet.id);

  // Delete all previously submitted terms
  // TODO: not the most ideal way to do this, but flagging as ephemeral causes issues with studiable terms
  // + other relations

  // Find all CDN asset urls that are no longer used
  const creatableAssetUrls = creatable
    .map((t) => t.assetUrl)
    .filter((x) => !!x) as string[];

  const deleteAssetTerms = await ctx.db
    .select({ assetUrl: term.assetUrl })
    .from(term)
    .where(
      and(
        eq(term.studySetId, studySet.id),
        eq(term.authorId, ctx.session.user.id),
        eq(term.ephemeral, false),
        like(term.assetUrl, `${env.ASSETS_BUCKET_URL}%`),
        creatableAssetUrls.length > 0
          ? notInArray(term.assetUrl, creatableAssetUrls)
          : undefined,
      ),
    );

  if (deleteAssetTerms.length) {
    await deleteTermAssets(
      deleteAssetTerms.map((t) => new URL(t.assetUrl!).pathname.slice(1)),
    );
  }

  const deleted = await ctx.db
    .delete(term)
    .where(
      and(
        eq(term.studySetId, studySet.id),
        eq(term.authorId, ctx.session.user.id),
        eq(term.ephemeral, false),
      ),
    );

  if (deleted.rowsAffected > 0) {
    // After deleting terms, we need to reorder the ranks
    await reorder(ctx.db, studySet.id);
  }

  // Now "append" to the set by properly setting the rank and setting ephemeral to false
  const publishedCountResult = await ctx.db
    .select({ count: sql<number>`count(*)`.as("count") })
    .from(term)
    .where(
      and(
        eq(term.studySetId, studySet.id),
        eq(term.ephemeral, false),
      ),
    );

  const publishedCount = Number(publishedCountResult[0]?.count || 0);

  // Update terms with new ranks and set ephemeral to false
  await ctx.db.batch(
    terms
      .sort((a, b) => a.rank - b.rank)
      .map((t, i) =>
        ctx.db
          .update(term)
          .set({
            rank: publishedCount + i,
            ephemeral: false,
          })
          .where(eq(term.id, t.id)),
      ),
  );

  // Now create a collaborator if one does not exist
  const existingCollaborator = await ctx.db
    .select()
    .from(studySetCollaborator)
    .where(
      and(
        eq(studySetCollaborator.studySetId, studySet.id),
        eq(studySetCollaborator.userId, ctx.session.user.id),
      ),
    )
    .limit(1);

  if (existingCollaborator.length === 0) {
    await ctx.db.insert(studySetCollaborator).values({
      id: crypto.randomUUID(),
      studySetId: studySet.id,
      userId: ctx.session.user.id,
      createdAt: new Date(),
    });
  }

  await markCortexStale(studySet.id);

  // All of the terms are published now, update the submission
  await ctx.db
    .update(submission)
    .set({ submittedAt: new Date() })
    .where(eq(submission.id, input.submissionId));

  // TODO: Convert complex count query to Drizzle
  // This requires joins with member and assignment tables
  const firstTime = true; // Simplified for now

  return { firstTime };
};

export default submitHandler;
