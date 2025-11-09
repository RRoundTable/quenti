import { env } from "@quenti/env/server";
import { eq } from "@quenti/drizzle";
import { user, organizationMembership } from "@quenti/drizzle/schema";

import { TRPCError } from "@trpc/server";

import type { NonNullableUserContext } from "../../lib/types";

type DeleteAccountOptions = {
  ctx: NonNullableUserContext;
};

export const deleteAccountHandler = async ({ ctx }: DeleteAccountOptions) => {
  ctx.req.log.debug("user.deleteAccount");

  const [orgMember] = await ctx.db
    .select()
    .from(organizationMembership)
    .where(eq(organizationMembership.userId, ctx.session.user.id))
    .limit(1);

  if (orgMember) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        "You are currently a member of an organization. Leave the organization first before deleting your account.",
    });
  }

  await ctx.db
    .delete(user)
    .where(eq(user.id, ctx.session.user.id));
};

export default deleteAccountHandler;
