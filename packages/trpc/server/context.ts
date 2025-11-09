import type { GetServerSidePropsContext } from "next";
import type { AxiomAPIRequest } from "next-axiom";

import { db } from "@quenti/drizzle";

import type { CreateNextContextOptions } from "./adapters/next";

type CreateContextOptions =
  | (CreateNextContextOptions & { req: AxiomAPIRequest })
  | (GetServerSidePropsContext & { req: AxiomAPIRequest });

export const createContext = ({ req, res }: CreateContextOptions) => {
  return {
    db,
    req,
    res,
    session: null,
  };
};
