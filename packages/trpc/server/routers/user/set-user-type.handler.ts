import { TRPCError } from "@trpc/server";
import { eq } from "@quenti/drizzle";
import { user, organizationMembership } from "@quenti/drizzle/schema";

import type { NonNullableUserContext } from "../../lib/types";
import type { TSetUserTypeSchema } from "./set-user-type.schema";

type SetUserTypeOptions = {
  ctx: NonNullableUserContext;
  input: TSetUserTypeSchema;
};

export async function setUserTypeHandler({ ctx, input }: SetUserTypeOptions) {
  const [userData] = await ctx.db
    .select({
      organizationId: user.organizationId,
    })
    .from(user)
    .where(eq(user.id, ctx.session.user.id))
    .limit(1);

  if (!userData) throw new TRPCError({ code: "NOT_FOUND" });

  // Check org membership
  const orgMembership = await ctx.db
    .select({ id: organizationMembership.id })
    .from(organizationMembership)
    .where(eq(organizationMembership.userId, ctx.session.user.id))
    .limit(1);

  if (userData.organizationId || orgMembership.length > 0)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cannot change account type if bound to an organization",
    });

  await ctx.db
    .update(user)
    .set({ type: input.type })
    .where(eq(user.id, ctx.session.user.id));
}

export default setUserTypeHandler;
