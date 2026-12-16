import { pgTable, serial, integer, text, varchar, timestamp, boolean, numeric, jsonb } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 20 }),
  referralCode: varchar("referralCode", { length: 32 }),
  referredByCode: varchar("referredByCode", { length: 32 }),
  passwordResetTokenHash: varchar("passwordResetTokenHash", { length: 128 }),
  passwordResetExpiresAt: timestamp("passwordResetExpiresAt", { mode: "date" }),
  loginMethod: varchar("loginMethod", { length: 128 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  passwordExpiresAt: timestamp("passwordExpiresAt", { mode: "date" }),
  mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
  role: varchar("role", { length: 20 }).$type<"user" | "admin">().default("user").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn", { mode: "date" }).defaultNow().notNull(),
});

export const curriculumResources = pgTable("curriculum_resources", {
  id: serial("id").primaryKey(), level: varchar("level", { length: 40 }).notNull(), grade: varchar("grade", { length: 20 }).notNull(),
  pathway: varchar("pathway", { length: 50 }), subject: varchar("subject", { length: 100 }).notNull(),
  strand: varchar("strand", { length: 255 }), subStrand: varchar("subStrand", { length: 255 }), content: text("content").notNull(),
  sourceVersion: varchar("sourceVersion", { length: 80 }), isLegacy: boolean("isLegacy").default(false).notNull(),
  isPublished: boolean("isPublished").default(false).notNull(), createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
});
export const documentDrafts = pgTable("document_drafts", {
  id: serial("id").primaryKey(), userId: integer("userId"), documentType: varchar("documentType", { length: 100 }).notNull(),
  level: varchar("level", { length: 40 }).notNull(), grade: varchar("grade", { length: 20 }).notNull(), pathway: varchar("pathway", { length: 50 }),
  subject: varchar("subject", { length: 100 }).notNull(), title: varchar("title", { length: 255 }).notNull(), content: jsonb("content").notNull(),
  status: varchar("status", { length: 20 }).$type<"draft" | "generated" | "purchased">().default("draft").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(), updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
});
export const pricing = pgTable("pricing", {
  id: serial("id").primaryKey(), documentType: varchar("documentType", { length: 100 }).notNull().unique(),
  amountKes: numeric("amountKes", { precision: 10, scale: 2 }).notNull(), isActive: boolean("isActive").default(true).notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
});
export const teacherWallets = pgTable("teacher_wallets", {
  userId: integer("userId").primaryKey(),
  balanceKes: numeric("balanceKes", { precision: 10, scale: 2 }).default("0").notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
});
export const teacherWalletTransactions = pgTable("teacher_wallet_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("userId").notNull(),
  amountKes: numeric("amountKes", { precision: 10, scale: 2 }).notNull(),
  type: varchar("type", { length: 30 }).notNull(),
  reference: varchar("reference", { length: 120 }).notNull().unique(),
  description: text("description").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
});
export const teacherReferrals = pgTable("teacher_referrals", {
  id: serial("id").primaryKey(),
  referrerUserId: integer("referrerUserId").notNull(),
  referredUserId: integer("referredUserId").notNull().unique(),
  referralCode: varchar("referralCode", { length: 32 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(),
  rewardKes: numeric("rewardKes", { precision: 10, scale: 2 }).default("5").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  creditedAt: timestamp("creditedAt", { mode: "date" }),
});

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(), userId: integer("userId"), draftId: integer("draftId").notNull(),
  phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(), amountKes: numeric("amountKes", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).$type<"pending" | "success" | "failed">().default("pending").notNull(),
  merchantReference: varchar("merchantReference", { length: 100 }), checkoutRequestId: varchar("checkoutRequestId", { length: 120 }),
  mpesaReceipt: varchar("mpesaReceipt", { length: 80 }), createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  verifiedAt: timestamp("verifiedAt", { mode: "date" }),
});
export const aiProviders = pgTable("ai_providers", {
  id: serial("id").primaryKey(), name: varchar("name", { length: 40 }).notNull().unique(), model: varchar("model", { length: 100 }),
  isActive: boolean("isActive").default(false).notNull(), isDefault: boolean("isDefault").default(false).notNull(),
  usageLimit: integer("usageLimit"), createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
