import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  name: text("name").notNull(),
  phoneNumber: text("phone_number").notNull(),
  cohortNumber: integer("cohort_number").notNull(),
  isApproved: boolean("is_approved").default(false),
  isAdmin: boolean("is_admin").default(false),
  googleId: text("google_id").notNull().unique(),
  googleEmail: text("google_email").notNull(),
  googleAccessToken: text("google_access_token"),
  googleRefreshToken: text("google_refresh_token"),
});

export const writings = pgTable("writings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  type: text("type").notNull(), // 'discussion', 'thematic', 'voting', 'free'
  cohortNumber: integer("cohort_number"), // null for general section
  createdAt: text("created_at").notNull(),
  isFolder: boolean("is_folder").default(false),
  parentId: integer("parent_id"), // null for root level items
  googleFileId: text("google_file_id"), // ID of the associated Google Drive file
  googleFileType: text("google_file_type"), // 'document', 'spreadsheet', 'presentation', 'folder'
  googleFileUrl: text("google_file_url"), // Web view URL for the Google Drive file
});

export const votes = pgTable("votes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  writingId: integer("writing_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const insertWritingSchema = createInsertSchema(writings).omit({
  id: true,
  userId: true,
  createdAt: true,
  isFolder: true,
  parentId: true,
  googleFileId: true,
  googleFileType: true,
  googleFileUrl: true
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertWriting = z.infer<typeof insertWritingSchema>;
export type User = typeof users.$inferSelect;
export type Writing = typeof writings.$inferSelect;
export type Vote = typeof votes.$inferSelect;

// Modified to require Google account information and remove password
export const insertUserSchema = createInsertSchema(users).omit({ 
  id: true,
  googleAccessToken: true,
  googleRefreshToken: true
}).extend({
  cohortNumber: z.number().min(1, "Cohort number must be at least 1"),
  phoneNumber: z.string().min(10, "Phone number must be at least 10 digits"),
  isAdmin: z.boolean().optional().default(false),
  isApproved: z.boolean().optional().default(false)
});