import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, json } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"), email: varchar("email", { length: 320 }), loginMethod: varchar("loginMethod", { length: 64 }), referralCode: varchar("referralCode", { length: 32 }), referredByCode: varchar("referredByCode", { length: 32 }), passwordHash: varchar("passwordHash", { length: 255 }), passwordExpiresAt: timestamp("passwordExpiresAt"), mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(), lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const curriculumResources = mysqlTable("curriculum_resources", {
  id: int("id").autoincrement().primaryKey(), level: varchar("level", { length: 40 }).notNull(), grade: varchar("grade", { length: 20 }).notNull(), pathway: varchar("pathway", { length: 50 }), subject: varchar("subject", { length: 100 }).notNull(), strand: varchar("strand", { length: 255 }), subStrand: varchar("subStrand", { length: 255 }), content: text("content").notNull(), sourceVersion: varchar("sourceVersion", { length: 80 }), isLegacy: boolean("isLegacy").default(false).notNull(), isPublished: boolean("isPublished").default(false).notNull(), createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const documentDrafts = mysqlTable("document_drafts", {
  id: int("id").autoincrement().primaryKey(), userId: int("userId"), documentType: varchar("documentType", { length: 100 }).notNull(), level: varchar("level", { length: 40 }).notNull(), grade: varchar("grade", { length: 20 }).notNull(), pathway: varchar("pathway", { length: 50 }), subject: varchar("subject", { length: 100 }).notNull(), title: varchar("title", { length: 255 }).notNull(), content: json("content").notNull(), status: mysqlEnum("status", ["draft", "generated", "purchased"]).default("draft").notNull(), createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const pricing = mysqlTable("pricing", { id: int("id").autoincrement().primaryKey(), documentType: varchar("documentType", { length: 100 }).notNull().unique(), amountKes: decimal("amountKes", { precision: 10, scale: 2 }).notNull(), isActive: boolean("isActive").default(true).notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull() });
export const purchases = mysqlTable("purchases", { id: int("id").autoincrement().primaryKey(), userId: int("userId"), draftId: int("draftId").notNull(), phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(), amountKes: decimal("amountKes", { precision: 10, scale: 2 }).notNull(), status: mysqlEnum("status", ["pending", "success", "failed"]).default("pending").notNull(), merchantReference: varchar("merchantReference", { length: 100 }), checkoutRequestId: varchar("checkoutRequestId", { length: 120 }), mpesaReceipt: varchar("mpesaReceipt", { length: 80 }), createdAt: timestamp("createdAt").defaultNow().notNull(), verifiedAt: timestamp("verifiedAt") });
export const aiProviders = mysqlTable("ai_providers", { id: int("id").autoincrement().primaryKey(), name: varchar("name", { length: 40 }).notNull().unique(), model: varchar("model", { length: 100 }), isActive: boolean("isActive").default(false).notNull(), isDefault: boolean("isDefault").default(false).notNull(), usageLimit: int("usageLimit"), createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull() });

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
