import type { Adapter } from "next-auth/adapters";
import { eq, and, isNotNull } from "@quenti/drizzle";
import { nanoid } from "nanoid";

import { env as clientEnv } from "@quenti/env/client";
import { env } from "@quenti/env/server";
import { USERNAME_REPLACE_REGEXP } from "@quenti/lib/constants/characters";
import { db } from "@quenti/drizzle";
import {
  account,
  session,
  verificationToken,
  user,
  organizationDomain,
  pendingOrganizationInvite,
  organization,
} from "@quenti/drizzle/schema";

type UserType = "Student" | "Teacher";

export function DrizzleAdapter(): Adapter {
  return {
    async createUser(data) {
      console.log("[DrizzleAdapter] createUser called with:", data);
      const name = data.name;

      let uniqueUsername = null;
      if (name) {
        const sanitized = name.replace(USERNAME_REPLACE_REGEXP, "");
        uniqueUsername = sanitized;

        // Get all usernames that start with sanitized name
        const existing = await db
          .select({ username: user.username })
          .from(user)
          .where(isNotNull(user.username));

        const existingUsernames = existing
          .map((u) => u.username?.toLowerCase())
          .filter((u) => u?.startsWith(sanitized.toLowerCase())) as string[];

        if (existingUsernames.length) {
          let suffix = "1";
          while (
            existingUsernames.some(
              (u) => u === (sanitized + suffix).toLowerCase(),
            )
          ) {
            suffix = (Number(suffix) + 1).toString();
          }
          uniqueUsername = sanitized + suffix;
        }
      }

      const [base, domain] = data.email.split("@");
      const all =
        env.BYPASS_ORG_DOMAIN_BLACKLIST === "true"
          ? []
          : Array.from(await import("email-providers/all.json"));
      const isOrgEligible = !all.find((d) => d == domain);

      let associatedDomain = undefined;
      if (isOrgEligible) {
        // First find the domain
        const domains = await db
          .select()
          .from(organizationDomain)
          .where(eq(organizationDomain.domain, domain))
          .limit(1);

        if (domains.length > 0) {
          // Check if organization is published
          const [org] = await db
            .select()
            .from(organization)
            .where(
              and(
                eq(organization.id, domains[0].orgId),
                eq(organization.published, true),
              ),
            )
            .limit(1);

          if (org) {
            associatedDomain = domains[0];
          }
        }
      }

      let userType: UserType = "Student";
      if (associatedDomain?.type == "Base") {
        if (associatedDomain.filter) {
          try {
            const regex = new RegExp(associatedDomain.filter);
            if (regex.test(base!)) {
              userType = "Teacher";
            }
          } catch {}
        } else {
          userType = "Teacher";
        }
      }

      let image = data.image;
      if (!image) {
        const index = Math.floor(Math.random() * 5);
        image = `${clientEnv.NEXT_PUBLIC_APP_URL}/avatars/default/${index}.png`;
      }

      const userId = nanoid();
      const now = new Date();

      let newUser;
      try {
        [newUser] = await db
          .insert(user)
          .values({
            id: userId,
            name: data.name,
            email: data.email,
            emailVerified: data.emailVerified ? new Date(data.emailVerified) : null,
            image,
            username: uniqueUsername,
            organizationId: associatedDomain?.orgId,
            displayName: !!data.name,
            isOrgEligible,
            type: userType,
            createdAt: now,
            lastSeenAt: now,
          })
          .returning();
      } catch (error) {
        console.error("[DrizzleAdapter] createUser error:", error);
        throw error;
      }

      if (isOrgEligible && associatedDomain) {
        await db
          .update(pendingOrganizationInvite)
          .set({ userId: newUser.id })
          .where(eq(pendingOrganizationInvite.email, data.email));
      }

      return {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        emailVerified: newUser.emailVerified,
        image: newUser.image,
        username: newUser.username,
        type: newUser.type as UserType,
        verified: newUser.verified,
        createdAt: newUser.createdAt,
        lastSeenAt: newUser.lastSeenAt,
        bannedAt: newUser.bannedAt,
        displayName: newUser.displayName,
        flags: newUser.flags,
        metadata: newUser.metadata,
        completedOnboarding: newUser.completedOnboarding,
        isOrgEligible: newUser.isOrgEligible,
        organizationId: newUser.organizationId,
      } as any;
    },

    async getUser(id) {
      const [result] = await db
        .select()
        .from(user)
        .where(eq(user.id, id))
        .limit(1);

      return result || null;
    },

    async getUserByEmail(email) {
      const [result] = await db
        .select()
        .from(user)
        .where(eq(user.email, email))
        .limit(1);

      return result || null;
    },

    async getUserByAccount({ providerAccountId, provider }) {
      const [result] = await db
        .select({
          user: user,
        })
        .from(account)
        .innerJoin(user, eq(account.userId, user.id))
        .where(
          and(
            eq(account.providerAccountId, providerAccountId),
            eq(account.provider, provider),
          ),
        )
        .limit(1);

      return result?.user || null;
    },

    async updateUser(data) {
      if (!data.id) {
        throw new Error("User id is required");
      }

      const [updated] = await db
        .update(user)
        .set(data)
        .where(eq(user.id, data.id))
        .returning();

      return updated;
    },

    async linkAccount(data) {
      await db.insert(account).values({
        id: nanoid(),
        userId: data.userId,
        type: data.type,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        refresh_token: data.refresh_token,
        access_token: data.access_token,
        expires_at: data.expires_at,
        token_type: data.token_type,
        scope: data.scope,
        id_token: data.id_token,
        session_state: data.session_state,
      });
    },

    async createSession(data) {
      const [sessionData] = await db
        .insert(session)
        .values({
          id: nanoid(),
          sessionToken: data.sessionToken,
          userId: data.userId,
          expires: new Date(data.expires),
        })
        .returning();

      return {
        sessionToken: sessionData.sessionToken,
        userId: sessionData.userId,
        expires: sessionData.expires,
      };
    },

    async getSessionAndUser(sessionToken) {
      const [result] = await db
        .select({
          session: session,
          user: user,
        })
        .from(session)
        .innerJoin(user, eq(session.userId, user.id))
        .where(eq(session.sessionToken, sessionToken))
        .limit(1);

      if (!result) return null;

      return {
        session: {
          sessionToken: result.session.sessionToken,
          userId: result.session.userId,
          expires: result.session.expires,
        },
        user: result.user,
      };
    },

    async updateSession(data) {
      if (!data.sessionToken) {
        throw new Error("Session token is required");
      }

      const updateData: any = {};
      if (data.expires) updateData.expires = new Date(data.expires);
      if (data.userId) updateData.userId = data.userId;

      const [updated] = await db
        .update(session)
        .set(updateData)
        .where(eq(session.sessionToken, data.sessionToken))
        .returning();

      return updated
        ? {
            sessionToken: updated.sessionToken,
            userId: updated.userId,
            expires: updated.expires,
          }
        : null;
    },

    async deleteSession(sessionToken) {
      await db.delete(session).where(eq(session.sessionToken, sessionToken));
    },

    async createVerificationToken(data) {
      const [token] = await db
        .insert(verificationToken)
        .values({
          identifier: data.identifier,
          token: data.token,
          expires: new Date(data.expires),
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      return {
        identifier: token.identifier,
        token: token.token,
        expires: token.expires,
      };
    },

    async useVerificationToken({ identifier, token }) {
      const [result] = await db
        .select()
        .from(verificationToken)
        .where(
          and(
            eq(verificationToken.identifier, identifier),
            eq(verificationToken.token, token),
          ),
        )
        .limit(1);

      if (!result) return null;

      await db
        .delete(verificationToken)
        .where(
          and(
            eq(verificationToken.identifier, identifier),
            eq(verificationToken.token, token),
          ),
        );

      return {
        identifier: result.identifier,
        token: result.token,
        expires: result.expires,
      };
    },
  };
}

