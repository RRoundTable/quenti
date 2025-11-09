import type { Session } from "next-auth";
import type { AxiomAPIRequest } from "next-axiom";

import type { db } from "@quenti/drizzle";

export type HandlerInput = object;

export type UserContext = {
  req: AxiomAPIRequest;
  session: {
    user: Session["user"];
  };
  db: typeof db;
};

export type DefaultContext = {
  req: AxiomAPIRequest;
  session: Session | null;
  db: typeof db;
};

export type NonNullableUserContext = {
  req: AxiomAPIRequest;
  session: {
    user: NonNullable<Session["user"]>;
  };
  db: typeof db;
};
