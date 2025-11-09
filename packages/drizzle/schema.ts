import { relations } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

export const entityShare = sqliteTable(
  "EntityShare",
  {
    id: text("id").notNull(),
    entityId: text("entityId").notNull(),
    type: text("type", { enum: ["StudySet", "Folder"] }).notNull(),
  },
  (table) => {
    return {
      entityShareIdPk: primaryKey({
        columns: [table.id],
        name: "EntityShare_id_pk",
      }),
      entityShareEntityIdKey: unique("EntityShare_entityId_key").on(
        table.entityId,
      ),
    };
  },
);

export const classJoinCode = sqliteTable(
  "ClassJoinCode",
  {
    id: text("id").notNull(),
    classId: text("classId").notNull(),
    sectionId: text("sectionId").notNull(),
    code: text("code").notNull(),
  },
  (table) => {
    return {
      classJoinCodeIdPk: primaryKey({
        columns: [table.id],
        name: "ClassJoinCode_id_pk",
      }),
      classJoinCodeSectionIdKey: unique("ClassJoinCode_sectionId_key").on(
        table.sectionId,
      ),
      classJoinCodeCodeKey: unique("ClassJoinCode_code_key").on(table.code),
      classJoinCodeClassIdIdx: index("ClassJoinCode_classId_idx").on(
        table.classId,
      ),
    };
  },
);

export const classJoinCodeRelations = relations(classJoinCode, ({ one }) => ({
  class: one(class_, {
    fields: [classJoinCode.classId],
    references: [class_.id],
  }),
}));

export const class_ = sqliteTable(
  "Class",
  {
    id: text("id").notNull(),
    orgId: text("orgId"),
    name: text("name").notNull(),
    description: text("description").notNull(),
    logoUrl: text("logoUrl"),
    logoHash: text("logoHash"),
    bannerColor: text("bannerColor").notNull(),
    bannerUrl: text("bannerUrl"),
    bannerHash: text("bannerHash"),
  },
  (table) => {
    return {
      classIdPk: primaryKey({
        columns: [table.id],
        name: "Class_id_pk",
      }),
      orgIdIdx: index("Class_orgId_idx").on(table.orgId),
    };
  },
);

export const studySetsOnClasses = sqliteTable(
  "StudySetsOnClasses",
  {
    studySetId: text("studySetId").notNull(),
    classId: text("classId").notNull(),
  },
  (table) => {
    return {
      studySetIdClassIdPk: primaryKey({
        columns: [table.studySetId, table.classId],
        name: "StudySetsOnClasses_studySetId_classId_pk",
      }),
      studySetIdIdx: index("StudySetsOnClasses_studySetId_idx").on(
        table.studySetId,
      ),
      classIdIdx: index("StudySetsOnClasses_classId_idx").on(table.classId),
    };
  },
);

export const foldersOnClasses = sqliteTable(
  "FoldersOnClasses",
  {
    folderId: text("folderId").notNull(),
    classId: text("classId").notNull(),
  },
  (table) => {
    return {
      folderIdClassIdPk: primaryKey({
        columns: [table.folderId, table.classId],
        name: "FoldersOnClasses_folderId_classId_pk",
      }),
      folderIdIdx: index("FoldersOnClasses_folderId_idx").on(table.folderId),
      classIdIdx: index("FoldersOnClasses_classId_idx").on(table.classId),
    };
  },
);

export const folder = sqliteTable(
  "Folder",
  {
    id: text("id").notNull(),
    userId: text("userId").notNull(),
    title: text("title").notNull(),
    slug: text("slug"),
    description: text("description").notNull(),
  },
  (table) => {
    return {
      folderIdPk: primaryKey({ columns: [table.id], name: "Folder_id_pk" }),
      folderIdUserIdKey: unique("Folder_id_userId_key").on(
        table.id,
        table.userId,
      ),
      folderUserIdSlugKey: unique("Folder_userId_slug_key").on(
        table.userId,
        table.slug,
      ),
    };
  },
);

export const folderRelations = relations(folder, ({ one }) => ({
  user: one(user, {
    fields: [folder.userId],
    references: [user.id],
  }),
}));

export const studySet = sqliteTable(
  "StudySet",
  {
    id: text("id").notNull(),
    userId: text("userId").notNull(),
    title: text("title").notNull(),
    type: text("type", { enum: ["Default", "Collab"] }).notNull(),
    description: text("description").notNull(),
    visibility: text("visibility", {
      enum: ["Private", "Unlisted", "Public", "Class"],
    })
      .default("Public")
      .notNull(),
  },
  (table) => {
    return {
      userIdIdx: index("StudySet_userId_idx").on(table.userId),
      studySetIdPk: primaryKey({ columns: [table.id], name: "StudySet_id_pk" }),
      studySetIdUserIdKey: unique("StudySet_id_userId_key").on(
        table.id,
        table.userId,
      ),
    };
  },
);

export const studySetRelations = relations(studySet, ({ one, many }) => ({
  user: one(user, {
    fields: [studySet.userId],
    references: [user.id],
  }),
  collaborators: many(studySetCollaborator),
}));

export const studySetCollaborator = sqliteTable(
  "StudySetCollaborator",
  {
    id: text("id").notNull(),
    studySetId: text("studySetId").notNull(),
    userId: text("userId").notNull(),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  },
  (table) => {
    return {
      idPk: primaryKey({
        columns: [table.id],
      }),
      studySetIdIdx: index("StudySetCollaborator_studySetId_idx").on(
        table.studySetId,
        table.userId,
      ),
      userIdIdx: index("StudySetCollaborator_userId_idx").on(table.userId),
      studySetIdUserIdKey: unique(
        "StudySetCollaborator_studySetId_userId_key",
      ).on(table.studySetId, table.userId),
    };
  },
);

export const studySetCollaboratorRelations = relations(
  studySetCollaborator,
  ({ one }) => ({
    studySet: one(studySet, {
      fields: [studySetCollaborator.studySetId],
      references: [studySet.id],
    }),
    user: one(user, {
      fields: [studySetCollaborator.userId],
      references: [user.id],
    }),
  }),
);

export const studySetsOnFolders = sqliteTable(
  "StudySetsOnFolders",
  {
    studySetId: text("studySetId").notNull(),
    folderId: text("folderId").notNull(),
  },
  (table) => {
    return {
      studySetIdIdx: index("StudySetsOnFolders_studySetId_idx").on(
        table.studySetId,
      ),
      folderIdIdx: index("StudySetsOnFolders_folderId_idx").on(table.folderId),
      studySetsOnFoldersStudySetIdFolderIdPk: primaryKey({
        columns: [table.studySetId, table.folderId],
        name: "StudySetsOnFolders_studySetId_folderId_pk",
      }),
    };
  },
);

export const term = sqliteTable(
  "Term",
  {
    id: text("id").notNull(),
    word: text("word").notNull(),
    definition: text("definition").notNull(),
    wordRichText: text("wordRichText"),
    definitionRichText: text("definitionRichText"),
    assetUrl: text("assetUrl"),
    rank: integer("rank").notNull(),
    studySetId: text("studySetId").notNull(),
    ephemeral: integer("ephemeral", { mode: "boolean" }).notNull().default(false),
    authorId: text("authorId"),
    topicId: text("topicId"),
    submissionId: text("submissionId"),
  },
  (table) => {
    return {
      studySetIdIdx: index("Term_studySetId_idx").on(table.studySetId),
      authorIdIdx: index("Term_authorId_idx").on(table.authorId),
      topicIdIdx: index("Term_topicId_idx").on(table.topicId),
      submissionIdIdx: index("Term_submissionId_idx").on(table.submissionId),
      termIdPk: primaryKey({ columns: [table.id], name: "Term_id_pk" }),
      termIdStudySetIdKey: unique("Term_id_studySetId_key").on(
        table.id,
        table.studySetId,
      ),
      termIdSubmissionIdKey: unique("Term_id_submissionId_key").on(
        table.id,
        table.submissionId,
      ),
    };
  },
);

export const container = sqliteTable(
  "Container",
  {
    id: text("id").notNull(),
    entityId: text("entityId").notNull(),
    type: text("type").notNull(),
    userId: text("userId").notNull(),
    viewedAt: integer("viewedAt", { mode: "timestamp" }).notNull(),
    shuffleFlashcards: integer("shuffleFlashcards", { mode: "boolean" })
      .notNull()
      .default(false),
    learnRound: integer("learnRound").notNull().default(0),
    learnMode: text("learnMode").notNull().default("Learn"),
    shuffleLearn: integer("shuffleLearn", { mode: "boolean" })
      .notNull()
      .default(false),
    studyStarred: integer("studyStarred", { mode: "boolean" })
      .notNull()
      .default(false),
    answerWith: text("answerWith").notNull().default("Word"),
    multipleAnswerMode: text("multipleAnswerMode").notNull().default("Unknown"),
    extendedFeedbackBank: integer("extendedFeedbackBank", { mode: "boolean" })
      .notNull()
      .default(false),
    enableCardsSorting: integer("enableCardsSorting", { mode: "boolean" })
      .notNull()
      .default(false),
    cardsRound: integer("cardsRound").notNull().default(0),
    cardsStudyStarred: integer("cardsStudyStarred", { mode: "boolean" })
      .notNull()
      .default(false),
    cardsAnswerWith: text("cardsAnswerWith").notNull().default("Definition"),
    matchStudyStarred: integer("matchStudyStarred", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => {
    return {
      containerIdPk: primaryKey({
        columns: [table.id],
        name: "Container_id_pk",
      }),
      containerUserIdEntityIdTypeKey: unique(
        "Container_userId_entityId_type_key",
      ).on(table.userId, table.entityId, table.type),
      containerEntityIdIdx: index("Container_entityId_idx").on(table.entityId),
    };
  },
);

export const studiableTerm = sqliteTable(
  "StudiableTerm",
  {
    userId: text("userId").notNull(),
    termId: text("termId").notNull(),
    containerId: text("containerId").notNull(),
    mode: text("mode").notNull().default("Learn"),
    correctness: integer("correctness").notNull(),
    appearedInRound: integer("appearedInRound"),
    incorrectCount: integer("incorrectCount").notNull().default(0),
    studiableRank: integer("studiableRank"),
  },
  (table) => {
    return {
      studiableTermUserIdContainerIdTermIdModePk: primaryKey({
        columns: [table.userId, table.containerId, table.termId, table.mode],
        name: "StudiableTerm_userId_containerId_termId_mode_pk",
      }),
      studiableTermContainerIdIdx: index("StudiableTerm_containerId_idx").on(
        table.containerId,
      ),
    };
  },
);

export const submission = sqliteTable(
  "Submission",
  {
    id: text("id").notNull(),
    memberId: text("memberId").notNull(),
    assignmentId: text("assignmentId").notNull(),
    startedAt: integer("startedAt", { mode: "timestamp" }).notNull(),
    savedAt: integer("savedAt", { mode: "timestamp" }).notNull(),
    submittedAt: integer("submittedAt", { mode: "timestamp" }),
  },
  (table) => {
    return {
      submissionIdPk: primaryKey({
        columns: [table.id],
        name: "Submission_id_pk",
      }),
      submissionMemberIdIdx: index("Submission_memberId_idx").on(
        table.memberId,
      ),
      submissionAssignmentIdIdx: index("Submission_assignmentId_idx").on(
        table.assignmentId,
      ),
    };
  },
);

// NextAuth tables
export const account = sqliteTable(
  "Account",
  {
    id: text("id").notNull(),
    userId: text("userId").notNull(),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => {
    return {
      accountIdPk: primaryKey({ columns: [table.id], name: "Account_id_pk" }),
      accountProviderProviderAccountIdKey: unique(
        "Account_provider_providerAccountId_key",
      ).on(table.provider, table.providerAccountId),
      accountUserIdIdx: index("Account_userId_idx").on(table.userId),
    };
  },
);

export const session = sqliteTable(
  "Session",
  {
    id: text("id").notNull(),
    sessionToken: text("sessionToken").notNull(),
    userId: text("userId").notNull(),
    expires: integer("expires", { mode: "timestamp" }).notNull(),
  },
  (table) => {
    return {
      sessionIdPk: primaryKey({ columns: [table.id], name: "Session_id_pk" }),
      sessionSessionTokenKey: unique("Session_sessionToken_key").on(
        table.sessionToken,
      ),
      sessionUserIdIdx: index("Session_userId_idx").on(table.userId),
    };
  },
);

export const verificationToken = sqliteTable(
  "VerificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: integer("expires", { mode: "timestamp" }).notNull(),
    expiresInDays: integer("expiresInDays"),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
    organizationId: text("organizationId"),
  },
  (table) => {
    return {
      verificationTokenTokenKey: unique("VerificationToken_token_key").on(
        table.token,
      ),
      verificationTokenIdentifierTokenKey: unique(
        "VerificationToken_identifier_token_key",
      ).on(table.identifier, table.token),
      verificationTokenTokenIdx: index("VerificationToken_token_idx").on(
        table.token,
      ),
      verificationTokenOrganizationIdKey: unique(
        "VerificationToken_organizationId_key",
      ).on(table.organizationId),
    };
  },
);

export const user = sqliteTable(
  "User",
  {
    id: text("id").notNull(),
    name: text("name"),
    username: text("username"),
    email: text("email").notNull(),
    emailVerified: integer("emailVerified", { mode: "timestamp" }),
    image: text("image"),
    type: text("type").notNull().default("Student"),
    verified: integer("verified", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    lastSeenAt: integer("lastSeenAt", { mode: "timestamp" }).notNull(),
    bannedAt: integer("bannedAt", { mode: "timestamp" }),
    displayName: integer("displayName", { mode: "boolean" })
      .notNull()
      .default(true),
    flags: integer("flags").notNull().default(0),
    metadata: text("metadata"),
    completedOnboarding: integer("completedOnboarding", { mode: "boolean" })
      .notNull()
      .default(false),
    isOrgEligible: integer("isOrgEligible", { mode: "boolean" })
      .notNull()
      .default(false),
    organizationId: text("organizationId"),
  },
  (table) => {
    return {
      userIdPk: primaryKey({ columns: [table.id], name: "User_id_pk" }),
      userUsernameKey: unique("User_username_key").on(table.username),
      userEmailKey: unique("User_email_key").on(table.email),
      userOrganizationIdIdx: index("User_organizationId_idx").on(
        table.organizationId,
      ),
      userTypeIdx: index("User_type_idx").on(table.type),
    };
  },
);

// NextAuth relations
export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

// Organization tables
export const organization = sqliteTable(
  "Organization",
  {
    id: text("id").notNull(),
    name: text("name").notNull(),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    logoUrl: text("logoUrl"),
    logoHash: text("logoHash"),
    published: integer("published", { mode: "boolean" }).notNull().default(false),
    deletedAt: integer("deletedAt", { mode: "timestamp" }),
    metadata: text("metadata"),
  },
  (table) => {
    return {
      organizationIdPk: primaryKey({
        columns: [table.id],
        name: "Organization_id_pk",
      }),
    };
  },
);

export const organizationDomain = sqliteTable(
  "OrganizationDomain",
  {
    id: text("id").notNull(),
    orgId: text("orgId").notNull(),
    type: text("type").notNull(),
    requestedDomain: text("requestedDomain").notNull(),
    domain: text("domain"),
    verifiedEmail: text("verifiedEmail").notNull(),
    otpHash: text("otpHash"),
    verifiedAt: integer("verifiedAt", { mode: "timestamp" }),
    filter: text("filter"),
  },
  (table) => {
    return {
      organizationDomainIdPk: primaryKey({
        columns: [table.id],
        name: "OrganizationDomain_id_pk",
      }),
      organizationDomainDomainKey: unique(
        "OrganizationDomain_domain_key",
      ).on(table.domain),
      organizationDomainOrgIdTypeKey: unique(
        "OrganizationDomain_orgId_type_key",
      ).on(table.orgId, table.type),
      organizationDomainOrgIdRequestedDomainKey: unique(
        "OrganizationDomain_orgId_requestedDomain_key",
      ).on(table.orgId, table.requestedDomain),
      organizationDomainOrgIdIdx: index("OrganizationDomain_orgId_idx").on(
        table.orgId,
      ),
    };
  },
);

export const organizationMembership = sqliteTable(
  "OrganizationMembership",
  {
    id: text("id").notNull(),
    orgId: text("orgId").notNull(),
    userId: text("userId").notNull(),
    role: text("role").notNull(),
    metadata: text("metadata"),
  },
  (table) => {
    return {
      organizationMembershipIdPk: primaryKey({
        columns: [table.id],
        name: "OrganizationMembership_id_pk",
      }),
      organizationMembershipUserIdKey: unique(
        "OrganizationMembership_userId_key",
      ).on(table.userId),
      organizationMembershipOrgIdIdx: index(
        "OrganizationMembership_orgId_idx",
      ).on(table.orgId),
    };
  },
);

export const pendingOrganizationInvite = sqliteTable(
  "PendingOrganizationInvite",
  {
    id: text("id").notNull(),
    orgId: text("orgId").notNull(),
    userId: text("userId"),
    email: text("email").notNull(),
    role: text("role").notNull(),
  },
  (table) => {
    return {
      pendingOrganizationInviteIdPk: primaryKey({
        columns: [table.id],
        name: "PendingOrganizationInvite_id_pk",
      }),
      pendingOrganizationInviteOrgIdEmailKey: unique(
        "PendingOrganizationInvite_orgId_email_key",
      ).on(table.orgId, table.email),
      pendingOrganizationInviteOrgIdUserIdKey: unique(
        "PendingOrganizationInvite_orgId_userId_key",
      ).on(table.orgId, table.userId),
      pendingOrganizationInviteEmailIdx: index(
        "PendingOrganizationInvite_email_idx",
      ).on(table.email),
      pendingOrganizationInviteOrgIdIdx: index(
        "PendingOrganizationInvite_orgId_idx",
      ).on(table.orgId),
      pendingOrganizationInviteUserIdIdx: index(
        "PendingOrganizationInvite_userId_idx",
      ).on(table.userId),
    };
  },
);

export const whitelistedEmail = sqliteTable(
  "WhitelistedEmail",
  {
    email: text("email").notNull(),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  },
  (table) => {
    return {
      whitelistedEmailEmailPk: primaryKey({
        columns: [table.email],
        name: "WhitelistedEmail_email_pk",
      }),
      whitelistedEmailEmailKey: unique("WhitelistedEmail_email_key").on(
        table.email,
      ),
    };
  },
);

// Organization relations
export const organizationRelations = relations(organization, ({ many }) => ({
  domains: many(organizationDomain),
  members: many(organizationMembership),
  users: many(user),
  pendingInvites: many(pendingOrganizationInvite),
}));

export const organizationDomainRelations = relations(
  organizationDomain,
  ({ one }) => ({
    organization: one(organization, {
      fields: [organizationDomain.orgId],
      references: [organization.id],
    }),
  }),
);

export const organizationMembershipRelations = relations(
  organizationMembership,
  ({ one }) => ({
    organization: one(organization, {
      fields: [organizationMembership.orgId],
      references: [organization.id],
    }),
    user: one(user, {
      fields: [organizationMembership.userId],
      references: [user.id],
    }),
  }),
);

export const pendingOrganizationInviteRelations = relations(
  pendingOrganizationInvite,
  ({ one }) => ({
    organization: one(organization, {
      fields: [pendingOrganizationInvite.orgId],
      references: [organization.id],
    }),
    user: one(user, {
      fields: [pendingOrganizationInvite.userId],
      references: [user.id],
    }),
  }),
);
