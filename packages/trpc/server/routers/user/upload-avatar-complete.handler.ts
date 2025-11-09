import { getUserAvatarUrl } from "@quenti/images/server";
import { eq } from "@quenti/drizzle";
import { user } from "@quenti/drizzle/schema";

import type { NonNullableUserContext } from "../../lib/types";

type UploadAvatarCompleteOptions = {
  ctx: NonNullableUserContext;
};

export const uploadAvatarCompleteHandler = async ({
  ctx,
}: UploadAvatarCompleteOptions) => {
  const url = await getUserAvatarUrl(ctx.session.user.id);
  if (!url) return;

  await ctx.db
    .update(user)
    .set({ image: url })
    .where(eq(user.id, ctx.session.user.id));
};

export default uploadAvatarCompleteHandler;
