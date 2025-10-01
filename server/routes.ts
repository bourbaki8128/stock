import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { setupGoogleDocs, getDriveClient, MIME_TYPES, createDriveFile, checkFolderExists, ROOT_FOLDER_ID } from './google-docs';

export function registerRoutes(app: Express): Server {
  // Setup auth routes first
  setupAuth(app);
  setupGoogleDocs(app);
  
  // Test endpoint for Google Drive
  app.post("/api/test-drive", async (req, res) => {
    try {
      if (!req.user?.isApproved) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      console.log('Testing Google Drive API...');

      // 1. First test creating a folder
      const testFolder = await createDriveFile(
        'Test Folder ' + new Date().toISOString(),
        ROOT_FOLDER_ID,
        true
      );
      console.log('Test folder created:', testFolder);

      // 2. Then test creating a document in that folder
      const testDoc = await createDriveFile(
        'Test Document ' + new Date().toISOString(),
        testFolder.id,
        false
      );
      console.log('Test document created:', testDoc);

      res.json({
        success: true,
        testFolder,
        testDoc
      });
    } catch (error: any) {
      console.error('Drive test failed:', error);
      res.status(500).json({
        error: error.message,
        details: error.response?.data
      });
    }
  });

  // Basic health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  
  // Get all pending users for approval
  app.get("/api/admin/pending-users", async (req, res) => {
    try {
      console.log('Admin check for pending-users:', {
        user: req.user ? {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin,
          isApproved: req.user.isApproved
        } : 'Not authenticated'
      });
      
      if (!req.isAuthenticated()) {
        console.log('User not authenticated for admin request');
        return res.status(401).json({ error: "인증이 필요합니다." });
      }
      
      if (!req.user?.isAdmin) {
        console.log('User is not admin:', {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin
        });
        return res.status(403).json({ error: "관리자 권한이 필요합니다." });
      }
      
      const pendingUsers = await storage.getPendingUsers();
      console.log('Returning pending users:', pendingUsers.length);
      res.json(pendingUsers);
    } catch (error: any) {
      console.error('Failed to get pending users:', error);
      res.status(500).json({ error: error.message || "대기 중인 사용자 목록을 가져오는데 실패했습니다." });
    }
  });
  
  // Approve a user
  app.post("/api/admin/approve-user/:id", async (req, res) => {
    try {
      console.log('Admin check for approve-user:', {
        user: req.user ? {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin,
          isApproved: req.user.isApproved
        } : 'Not authenticated',
        targetUserId: req.params.id
      });
      
      if (!req.isAuthenticated()) {
        console.log('User not authenticated for admin request');
        return res.status(401).json({ error: "인증이 필요합니다." });
      }
      
      if (!req.user?.isAdmin) {
        console.log('User is not admin:', {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin
        });
        return res.status(403).json({ error: "관리자 권한이 필요합니다." });
      }
      
      const userId = parseInt(req.params.id);
      const approvedUser = await storage.approveUser(userId);
      console.log('User approved successfully:', { 
        id: approvedUser.id, 
        name: approvedUser.name,
        email: approvedUser.googleEmail
      });
      res.json(approvedUser);
    } catch (error: any) {
      console.error('Failed to approve user:', error);
      res.status(500).json({ error: error.message || "사용자 승인에 실패했습니다." });
    }
  });
  
  // Revoke a user's access
  app.post("/api/admin/revoke-user/:id", async (req, res) => {
    try {
      console.log('Admin check for revoke-user:', {
        user: req.user ? {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin,
          isApproved: req.user.isApproved
        } : 'Not authenticated',
        targetUserId: req.params.id
      });
      
      if (!req.isAuthenticated()) {
        console.log('User not authenticated for admin request');
        return res.status(401).json({ error: "인증이 필요합니다." });
      }
      
      if (!req.user?.isAdmin) {
        console.log('User is not admin:', {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin
        });
        return res.status(403).json({ error: "관리자 권한이 필요합니다." });
      }
      
      const userId = parseInt(req.params.id);
      const revokedUser = await storage.revokeUser(userId);
      console.log('User revoked successfully:', { 
        id: revokedUser.id, 
        name: revokedUser.name,
        email: revokedUser.googleEmail
      });
      res.json(revokedUser);
    } catch (error: any) {
      console.error('Failed to revoke user:', error);
      res.status(500).json({ error: error.message || "사용자 접근 취소에 실패했습니다." });
    }
  });
  
  // Get all users
  app.get("/api/admin/users", async (req, res) => {
    try {
      console.log('Admin check for get-users:', {
        user: req.user ? {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin,
          isApproved: req.user.isApproved
        } : 'Not authenticated'
      });
      
      if (!req.isAuthenticated()) {
        console.log('User not authenticated for admin request');
        return res.status(401).json({ error: "인증이 필요합니다." });
      }
      
      if (!req.user?.isAdmin) {
        console.log('User is not admin:', {
          id: req.user.id,
          email: req.user.googleEmail,
          isAdmin: req.user.isAdmin
        });
        return res.status(403).json({ error: "관리자 권한이 필요합니다." });
      }
      
      const users = await storage.getAllUsers();
      console.log('Returning approved users:', users.length);
      res.json(users);
    } catch (error: any) {
      console.error('Failed to get users:', error);
      res.status(500).json({ error: error.message || "사용자 목록을 가져오는데 실패했습니다." });
    }
  });

  // Auth routes already set up at the beginning

  // Create new writing
  app.post("/api/writings", async (req, res) => {
    try {
      if (!req.user?.isApproved) {
        return res.status(403).json({ error: "승인된 사용자만 작성할 수 있습니다." });
      }

      console.log('Creating writing:', req.body);

      // 1. Find parent folder
      let parentFolderId = ROOT_FOLDER_ID;

      if (req.body.cohortNumber) {
        // Find cohort folder
        const cohortFolder = await checkFolderExists(`${req.body.cohortNumber}기`, ROOT_FOLDER_ID);
        if (!cohortFolder) {
          throw new Error('기수 폴더를 찾을 수 없습니다.');
        }

        // Find type folder
        const typeFolder = await checkFolderExists('월별 작성', cohortFolder.id);
        if (!typeFolder) {
          throw new Error('문서 타입 폴더를 찾을 수 없습니다.');
        }

        parentFolderId = typeFolder.id;
      }

      // 2. Create in Google Drive
      const driveFile = await createDriveFile(
        req.body.title,
        parentFolderId,
        req.body.isFolder || false
      );

      // 3. Create in database
      const writing = await storage.createWriting({
        ...req.body,
        userId: req.user.id,
        createdAt: new Date().toISOString(),
        googleFileId: driveFile.id,
        googleFileType: req.body.isFolder ? MIME_TYPES.folder : MIME_TYPES.document,
        googleFileUrl: driveFile.webViewLink
      });

      // 4. Update with Google file ID if it wasn't saved properly
      if (!writing.googleFileId) {
        await storage.updateWriting(writing.id, {
          ...writing,
          userId: req.user.id,
          googleFileId: driveFile.id,
          googleFileType: req.body.isFolder ? MIME_TYPES.folder : MIME_TYPES.document,
          googleFileUrl: driveFile.webViewLink
        });
      }

      console.log('Writing created:', writing);
      res.status(201).json(writing);
    } catch (error: any) {
      console.error('Failed to create writing:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get writings
  app.get("/api/writings", async (req, res) => {
    try {
      if (!req.user?.isApproved) {
        return res.status(403).json({ error: "승인된 사용자만 볼 수 있습니다." });
      }

      const { cohort, type, parentId } = req.query;
      const writings = await storage.getWritings(
        cohort ? parseInt(cohort as string) : undefined,
        type as string | undefined,
        parentId ? parseInt(parentId as string) : undefined
      );
      res.json(writings);
    } catch (error: any) {
      console.error('Failed to get writings:', error);
      res.status(500).json({ error: error.message || "글 목록을 가져오는데 실패했습니다." });
    }
  });

  // 파일 수정
  app.patch("/api/writings/:id", async (req, res) => {
    try {
      if (!req.user?.isApproved) {
        return res.status(403).json({ error: "승인된 사용자만 수정할 수 있습니다." });
      }

      const writing = await storage.getWriting(parseInt(req.params.id));
      if (!writing) {
        return res.status(404).json({ error: "문서를 찾을 수 없습니다." });
      }

      const drive = await getDriveClient();

      // 1. Check if file exists in Drive and create a reference if it doesn't
      if (!writing.googleFileId) {
        // Let's find the parent folder first
        let parentFolderId = ROOT_FOLDER_ID;
        
        if (writing.cohortNumber) {
          // Find cohort folder
          const cohortFolder = await checkFolderExists(`${writing.cohortNumber}기`, ROOT_FOLDER_ID);
          if (cohortFolder) {
            const typeFolder = await checkFolderExists('월별 작성', cohortFolder.id);
            if (typeFolder) {
              parentFolderId = typeFolder.id;
            }
          }
        }
        
        // Create the file in Google Drive
        const driveFile = await createDriveFile(
          req.body.title,
          parentFolderId,
          writing.isFolder || false
        );
        
        // Update the writing with Google Drive information
        const updatedWriting = await storage.updateWriting(writing.id, {
          ...writing,
          title: req.body.title,
          userId: req.user.id,
          googleFileId: driveFile.id,
          googleFileType: writing.isFolder ? MIME_TYPES.folder : MIME_TYPES.document,
          googleFileUrl: driveFile.webViewLink
        });
        
        return res.json(updatedWriting);
      }

      // 2. If file exists in Drive, update its name
      await drive.files.update({
        fileId: writing.googleFileId,
        requestBody: { name: req.body.title },
        fields: 'id, name',
        supportsAllDrives: true
      });

      // 3. Update in database
      const updatedWriting = await storage.updateWriting(writing.id, {
        ...writing,
        title: req.body.title,
        userId: req.user.id
      });

      res.json(updatedWriting);
    } catch (error: any) {
      console.error('Failed to update writing:', error);
      res.status(500).json({ error: error.message || "수정에 실패했습니다." });
    }
  });

  // 파일 삭제
  app.delete("/api/writings/:id", async (req, res) => {
    try {
      if (!req.user?.isApproved) {
        return res.status(403).json({ error: "승인된 사용자만 삭제할 수 있습니다." });
      }

      const writing = await storage.getWriting(parseInt(req.params.id));
      if (!writing) {
        return res.status(404).json({ error: "문서를 찾을 수 없습니다." });
      }

      if (writing.googleFileId) {
        // 1. Drive에서 파일 삭제
        const drive = await getDriveClient();
        await drive.files.delete({
          fileId: writing.googleFileId,
          supportsAllDrives: true
        });
      }

      // 2. DB에서 Writing 삭제
      await storage.deleteWriting(writing.id);
      res.sendStatus(200);
    } catch (error: any) {
      console.error('Failed to delete writing:', error);
      res.status(500).json({ error: error.message || "삭제에 실패했습니다." });
    }
  });


  // Error handling middleware for /api routes
  app.use('/api', (err: any, req: Express.Request, res: Express.Response, next: Express.NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ error: err.message || "Internal Server Error" });
  });

  const httpServer = createServer(app);
  return httpServer;
}