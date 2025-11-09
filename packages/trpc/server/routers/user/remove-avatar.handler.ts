import { env } from "@quenti/env/client";
import { deleteAvatar } from "@quenti/images/server";
import { eq } from "@quenti/drizzle";
import { user } from "@quenti/drizzle/schema";

import type { NonNullableUserContext } from "../../lib/types";

type RemoveAvatarOptions = {
  ctx: NonNullableUserContext;
};

export const removeAvatarHandler = async ({ ctx }: RemoveAvatarOptions) => {
  const index = Math.floor(Math.random() * 5);
  const image = `${env.NEXT_PUBLIC_APP_URL}/avatars/default/${index}.png`;

  await deleteAvatar(ctx.session.user.id);

  await ctx.db
    .update(user)
    .set({ image })
    .where(eq(user.id, ctx.session.user.id));

  return { image };
};

export default removeAvatarHandler;
