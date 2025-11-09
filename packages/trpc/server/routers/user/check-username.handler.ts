import { failsPrecondition } from "@quenti/lib/usernames";
import { eq } from "@quenti/drizzle";
import { user } from "@quenti/drizzle/schema";

import { importConsole } from "../../../console";
import { usernameProfanity } from "../../common/profanity";
import type { NonNullableUserContext } from "../../lib/types";
import type { TCheckUsernameSchema } from "./check-username.schema";

type CheckUsernameOptions = {
  ctx: NonNullableUserContext;
  input: TCheckUsernameSchema;
};

export const checkUsernameHandler = async ({
  ctx,
  input,
}: CheckUsernameOptions) => {
  if (usernameProfanity.exists(input.username)) {
    return {
      available: false,
      isProfane: true,
    };
  }

  try {
    if (
      failsPrecondition(input.username) ||
      (await importConsole("index")).usernameAvailable(input.username) === false
    ) {
      return { available: false, isProfane: false };
    }
  } catch {}

  const [existingUser] = await ctx.db
    .select()
    .from(user)
    .where(eq(user.username, input.username))
    .limit(1);

  return {
    available: existingUser === undefined || existingUser.id === ctx.session.user.id,
    isProfane: false,
  };
};

export default checkUsernameHandler;
