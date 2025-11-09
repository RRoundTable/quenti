import { eq } from "@quenti/drizzle";
import {
  user,
  organization,
  organizationDomain,
  organizationMembership,
  pendingOrganizationInvite,
} from "@quenti/drizzle/schema";
import type { NonNullableUserContext } from "../../lib/types";

type MeOptions = {
  ctx: NonNullableUserContext;
};

export const meHandler = async ({ ctx }: MeOptions) => {
  // Get user basic info
  const [userData] = await ctx.db
    .select()
    .from(user)
    .where(eq(user.id, ctx.session.user.id))
    .limit(1);

  if (!userData) return;

  // Get user's organization if they have one
  let userOrganization = null;
  let orgDomains = [];
  if (userData.organizationId) {
    const [org] = await ctx.db
      .select({
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
        logoHash: organization.logoHash,
      })
      .from(organization)
      .where(eq(organization.id, userData.organizationId))
      .limit(1);

    if (org) {
      userOrganization = org;
      
      // Get domains for this organization
      orgDomains = await ctx.db
        .select({
          id: organizationDomain.id,
          type: organizationDomain.type,
          requestedDomain: organizationDomain.requestedDomain,
          domain: organizationDomain.domain,
        })
        .from(organizationDomain)
        .where(eq(organizationDomain.orgId, org.id));
    }
  }

  // Get organization membership
  const orgMembershipData = await ctx.db
    .select({
      id: organizationMembership.id,
      role: organizationMembership.role,
      metadata: organizationMembership.metadata,
      orgId: organizationMembership.orgId,
    })
    .from(organizationMembership)
    .where(eq(organizationMembership.userId, userData.id))
    .limit(1);

  let userOrgMembership = null;
  if (orgMembershipData.length > 0) {
    const membership = orgMembershipData[0];
    const [memberOrg] = await ctx.db
      .select({
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
        logoHash: organization.logoHash,
      })
      .from(organization)
      .where(eq(organization.id, membership.orgId))
      .limit(1);

    if (memberOrg) {
      userOrgMembership = {
        id: membership.id,
        role: membership.role,
        metadata: membership.metadata,
        organization: memberOrg,
      };
    }
  }

  // Get pending organization invites
  const invites = await ctx.db
    .select({
      orgId: pendingOrganizationInvite.orgId,
    })
    .from(pendingOrganizationInvite)
    .where(eq(pendingOrganizationInvite.email, userData.email));

  const userOrgInvites = [];
  for (const invite of invites) {
    const [org] = await ctx.db
      .select({
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
        logoHash: organization.logoHash,
        published: organization.published,
      })
      .from(organization)
      .where(eq(organization.id, invite.orgId))
      .limit(1);

    if (org) {
      // TODO: Add _count for members and users (requires complex aggregation)
      userOrgInvites.push({
        organization: {
          ...org,
          _count: {
            members: 0, // Placeholder
            users: 0, // Placeholder
          },
        },
      });
    }
  }

  return {
    id: userData.id,
    username: userData.username,
    email: userData.email,
    name: userData.name,
    image: userData.image,
    organization: userOrganization ? { ...userOrganization, domains: orgDomains } : null,
    orgInvites: userOrgInvites,
    orgMembership: userOrgMembership,
    type: userData.type,
  };
};

export default meHandler;
