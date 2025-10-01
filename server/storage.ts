import { users, writings, votes, type User, type InsertUser, type Writing, type InsertWriting, type Vote } from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  approveUser(id: number): Promise<User>;
  revokeUser(id: number): Promise<User>;
  updateUserGoogleCredentials(id: number, credentials: { googleAccessToken: string, googleRefreshToken?: string }): Promise<User>;
  getAllUsers(): Promise<User[]>;
  getUsersByCohort(cohortNumber: number): Promise<User[]>;
  getPendingUsers(): Promise<User[]>;
  getWritings(cohortNumber?: number, type?: string, parentId?: number | null): Promise<Writing[]>;
  createWriting(writing: InsertWriting & { userId: number, createdAt: string, isFolder?: boolean, parentId?: number }): Promise<Writing>;
  updateWriting(id: number, writing: InsertWriting & { 
    userId: number,
    googleFileId?: string,
    googleFileType?: string,
    googleFileUrl?: string 
  }): Promise<Writing>;
  getWriting(id: number): Promise<Writing | undefined>;
  voteForWriting(userId: number, writingId: number): Promise<Vote>;
  getVotesForWriting(writingId: number): Promise<Vote[]>;
  sessionStore: session.Store;
  getWritingByGoogleFileId(googleFileId: string): Promise<Writing | undefined>;
  deleteWriting(id: number): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private writings: Map<number, Writing>;
  private votes: Map<number, Vote>;
  public sessionStore: session.Store;
  private currentId: number;
  private currentWritingId: number;
  private currentVoteId: number;

  constructor() {
    this.users = new Map();
    this.writings = new Map();
    this.votes = new Map();
    this.currentId = 1;
    this.currentWritingId = 1;
    this.currentVoteId = 1;
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 하루에 한 번 만료된 세션 체크
      stale: false // 만료된 세션을 자동으로 삭제하지 않음
    });

    // Create admin user with Google account
    const adminUser: User = {
      id: this.currentId++,
      username: "bourbaki8128",
      name: "이동윤",
      phoneNumber: "01045770759",
      cohortNumber: 1,
      isAdmin: true,
      isApproved: true,
      googleId: "bourbaki8128",
      googleEmail: "bourbaki8128@gmail.com",
      googleAccessToken: null,
      googleRefreshToken: null
    };
    this.users.set(adminUser.id, adminUser);
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.googleId === googleId,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentId++;
    
    // Use the provided values for isAdmin and isApproved or default to false
    // bourbaki8128@gmail.com is auto-admin and auto-approved
    const isAdmin = insertUser.isAdmin || 
                   (insertUser.googleEmail === 'bourbaki8128@gmail.com');
    const isApproved = insertUser.isApproved || isAdmin;
    
    const user: User = { 
      ...insertUser, 
      id, 
      isApproved,
      isAdmin,
      googleAccessToken: null,
      googleRefreshToken: null
    };
    this.users.set(id, user);
    return user;
  }

  async approveUser(id: number): Promise<User> {
    const user = await this.getUser(id);
    if (!user) throw new Error("User not found");
    const approvedUser = { ...user, isApproved: true };
    this.users.set(id, approvedUser);
    return approvedUser;
  }

  async updateUserGoogleCredentials(id: number, credentials: { googleAccessToken: string, googleRefreshToken?: string }): Promise<User> {
    const user = await this.getUser(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { 
      ...user, 
      googleAccessToken: credentials.googleAccessToken,
      googleRefreshToken: credentials.googleRefreshToken || user.googleRefreshToken 
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getUsersByCohort(cohortNumber: number): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.cohortNumber === cohortNumber && user.isApproved,
    );
  }

  async getPendingUsers(): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => !user.isApproved,
    );
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.isApproved,
    );
  }

  async getWritings(cohortNumber?: number, type?: string, parentId?: number | null): Promise<Writing[]> {
    return Array.from(this.writings.values()).filter(writing => {
      if (cohortNumber !== undefined && writing.cohortNumber !== cohortNumber) return false;
      if (type !== undefined && writing.type !== type) return false;
      if (parentId !== undefined && writing.parentId !== parentId) return false;
      return true;
    });
  }

  async createWriting(writing: InsertWriting & { 
    userId: number, 
    createdAt: string, 
    isFolder?: boolean, 
    parentId?: number, 
    googleFileId?: string, 
    googleFileType?: string, 
    googleFileUrl?: string 
  }): Promise<Writing> {
    const id = this.currentWritingId++;
    const newWriting: Writing = {
      ...writing,
      id,
      cohortNumber: writing.cohortNumber ?? null,
      isFolder: writing.isFolder ?? false,
      parentId: writing.parentId ?? null,
      googleFileId: writing.googleFileId ?? null,
      googleFileType: writing.googleFileType ?? null,
      googleFileUrl: writing.googleFileUrl ?? null
    };
    this.writings.set(id, newWriting);
    return newWriting;
  }

  async updateWriting(id: number, writing: InsertWriting & { 
    userId: number,
    googleFileId?: string,
    googleFileType?: string,
    googleFileUrl?: string 
  }): Promise<Writing> {
    const existingWriting = await this.getWriting(id);
    if (!existingWriting) throw new Error("Writing not found");

    const updatedWriting: Writing = {
      ...existingWriting,
      ...writing,
      id,
      cohortNumber: writing.cohortNumber ?? null,
      createdAt: existingWriting.createdAt,
      isFolder: existingWriting.isFolder,
      parentId: existingWriting.parentId,
      googleFileId: writing.googleFileId ?? existingWriting.googleFileId,
      googleFileType: writing.googleFileType ?? existingWriting.googleFileType,
      googleFileUrl: writing.googleFileUrl ?? existingWriting.googleFileUrl
    };
    this.writings.set(id, updatedWriting);
    return updatedWriting;
  }

  async getWriting(id: number): Promise<Writing | undefined> {
    return this.writings.get(id);
  }

  async voteForWriting(userId: number, writingId: number): Promise<Vote> {
    const id = this.currentVoteId++;
    const vote: Vote = {
      id,
      userId,
      writingId,
      createdAt: new Date().toISOString(),
    };
    this.votes.set(id, vote);
    return vote;
  }

  async getVotesForWriting(writingId: number): Promise<Vote[]> {
    return Array.from(this.votes.values()).filter(
      (vote) => vote.writingId === writingId,
    );
  }

  async revokeUser(id: number): Promise<User> {
    const user = await this.getUser(id);
    if (!user) throw new Error("User not found");
    const revokedUser = { ...user, isApproved: false };
    this.users.set(id, revokedUser);
    return revokedUser;
  }

  async getWritingByGoogleFileId(googleFileId: string): Promise<Writing | undefined> {
    return Array.from(this.writings.values()).find(
      (writing) => writing.googleFileId === googleFileId
    );
  }

  async deleteWriting(id: number): Promise<void> {
    this.writings.delete(id);
  }
}

export const storage = new MemStorage();