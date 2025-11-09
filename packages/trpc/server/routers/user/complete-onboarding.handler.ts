import { eq } from "@quenti/drizzle";
import { user } from "@quenti/drizzle/schema";
import type { NonNullableUserContext } from "../../lib/types";

type CompleteOnboardingOptions = {
  ctx: NonNullableUserContext;
};

export const completeOnboardingHandler = async ({
  ctx,
}: CompleteOnboardingOptions) => {
  await ctx.db
    .update(user)
    .set({ completedOnboarding: true })
    .where(eq(user.id, ctx.session.user.id));
};

export default completeOnboardingHandler;
