import { TRPCError } from "@trpc/server";
import { eq } from "@quenti/drizzle";
import { user } from "@quenti/drizzle/schema";

import type { NonNullableUserContext } from "../../lib/types";
import type { TSetDisplayNameSchema } from "./set-display-name.schema";

type SetDisplayNameOptions = {
  ctx: NonNullableUserContext;
  input: TSetDisplayNameSchema;
};

export const setDisplayNameHandler = async ({
  ctx,
  input,
}: SetDisplayNameOptions) => {
  if (!ctx.session.user.name)
    throw new TRPCError({ code: "PRECONDITION_FAILED" });

  await ctx.db
    .update(user)
    .set({ displayName: input.displayName })
    .where(eq(user.id, ctx.session.user.id));
};

export default setDisplayNameHandler;
