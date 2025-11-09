import { db } from "@quenti/drizzle";

import { TRPCError } from "@trpc/server";

// TODO: Convert this function to use Drizzle ORM
// This function uses complex Prisma queries that need to be converted
export const getSubmissionOrThrow = async <T extends any>(
  submissionId: string,
  userId: string,
  args?: T,
  termId?: string,
) => {
  // TODO: Implement with Drizzle
  // This requires complex joins and conditions
  throw new Error("Not implemented yet - needs Drizzle conversion");
};

export const saveSubmisson = async (id: string) => {
  await db.execute({
    sql: "UPDATE Submission SET savedAt = datetime('now') WHERE id = ?",
    args: [id],
  });
};
