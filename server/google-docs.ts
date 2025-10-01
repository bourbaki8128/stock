import { google } from 'googleapis';
import { JWT } from 'google-auth-library';
import { Express } from 'express';
import { storage } from './storage';

// Required scopes for Google Drive API
const SCOPES = ['https://www.googleapis.com/auth/drive'];

// MIME types for Google Drive files
export const MIME_TYPES = {
  'document': 'application/vnd.google-apps.document',
  'folder': 'application/vnd.google-apps.folder'
} as const;

let driveClient: any = null;

// Initialize Google Drive client
export async function getDriveClient() {
  if (driveClient) return driveClient;

  try {
    const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY!);
    console.log('Initializing Drive client with:', credentials.client_email);

    const auth = new JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: SCOPES
    });

    driveClient = google.drive({ version: 'v3', auth });
    return driveClient;
  } catch (error) {
    console.error('Failed to initialize Drive client:', error);
    throw error;
  }
}

// Create file in Google Drive
export async function createDriveFile(name: string, parentId: string, isFolder: boolean = false) {
  const drive = await getDriveClient();

  try {
    console.log(`Creating ${isFolder ? 'folder' : 'document'}: ${name}`);

    const response = await drive.files.create({
      requestBody: {
        name,
        mimeType: isFolder ? MIME_TYPES.folder : MIME_TYPES.document,
        parents: [parentId]
      },
      fields: 'id, name, webViewLink'
    });

    console.log('Created:', response.data);

    // Set permissions -  Retained from original code, but simplified in edited code.
    await drive.permissions.create({
      fileId: response.data.id,
      requestBody: {
        role: 'writer',
        type: 'anyone' //Simplified permission settings.  Original had both admin and public.
      }
    });

    return response.data;
  } catch (error) {
    console.error('Failed to create file:', error);
    throw error;
  }
}

// Get folder contents
export async function getFolderContents(folderId: string) {
  const drive = await getDriveClient();

  try {
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType, webViewLink)',
      spaces: 'drive'
    });

    return response.data.files;
  } catch (error) {
    console.error('Failed to get folder contents:', error);
    throw error;
  }
}

// Check if folder exists
export async function checkFolderExists(name: string, parentId: string) {
  const drive = await getDriveClient();

  try {
    const response = await drive.files.list({
      q: `name='${name}' and mimeType='${MIME_TYPES.folder}' and '${parentId}' in parents and trashed = false`,
      fields: 'files(id, name, webViewLink)',
      spaces: 'drive'
    });

    return response.data.files[0] || null;
  } catch (error) {
    console.error('Failed to check folder:', error);
    throw error;
  }
}

// Root folder ID
export const ROOT_FOLDER_ID = '1id-0DhMXfBRqiD8Ctw1qYVEzP_Y0Ix9v';

// Set standard permissions - Retained from original code
export async function setStandardPermissions(drive: any, fileId: string) {
  console.log(`Setting permissions for: ${fileId}`);

  try {
    // Admin permission
    console.log('Setting admin permission...');
    await drive.permissions.create({
      fileId,
      requestBody: {
        type: 'user',
        role: 'writer',
        emailAddress: 'bourbaki8128@gmail.com'
      },
      fields: 'id',
      supportsAllDrives: true,
      sendNotificationEmail: false
    });
    console.log('Admin permission set');

    // Public permission
    console.log('Setting public permission...');
    await drive.permissions.create({
      fileId,
      requestBody: {
        type: 'anyone',
        role: 'writer',
        allowFileDiscovery: true
      },
      fields: 'id',
      supportsAllDrives: true
    });
    console.log('Public permission set');
  } catch (error: any) {
    console.error('Failed to set permissions:', error);
    if (error.response?.data) {
      console.error('API Error details:', error.response.data);
    }
    throw error;
  }
}

// Helper functions
// ...rest of the original code remains (syncFolderStructure, getFolderContents, checkFolderExists2, renameFile, deleteFile, updateFileMetadata, getFileDetails, setupGoogleDocs)

export async function syncFolderStructure(folderId: string) {
  console.log(`Syncing folder: ${folderId}`);

  try {
    const drive = await getDriveClient();
    const contents = await getFolderContents(folderId);

    // 각 항목 처리
    for (const item of contents) {
      const isFolder = item.mimeType === MIME_TYPES.folder;
      const existingWriting = await storage.getWritingByGoogleFileId(item.id);

      if (!existingWriting) {
        // 새로운 파일/폴더
        const writing = await storage.createWriting({
          title: item.name,
          content: '',
          type: 'thematic',
          userId: 1,
          cohortNumber: 1,
          createdAt: new Date().toISOString(),
          isFolder,
          googleFileId: item.id,
          googleFileType: item.mimeType,
          googleFileUrl: item.webViewLink
        });

        if (isFolder) {
          await syncFolderStructure(item.id);
        }
      } else {
        // 기존 파일/폴더 업데이트
        if (existingWriting.title !== item.name) {
          await storage.updateWriting(existingWriting.id, {
            ...existingWriting,
            title: item.name
          });
        }

        if (isFolder) {
          await syncFolderStructure(item.id);
        }
      }
    }

    // 삭제된 항목 처리
    const dbWritings = await storage.getWritings();
    for (const writing of dbWritings) {
      if (writing.googleFileId) {
        try {
          await drive.files.get({
            fileId: writing.googleFileId,
            fields: 'id',
            supportsAllDrives: true
          });
        } catch (error: any) {
          if (error.code === 404) {
            await storage.deleteWriting(writing.id);
          }
        }
      }
    }
  } catch (error: any) {
    console.error(`Sync error for folder ${folderId}:`, error);
    throw error;
  }
}


// 폴더 내용 가져오기 (This function is already defined above)


// Helper function to check if folder exists (This function is already defined above)


// 파일/폴더 이름 변경
export async function renameFile(fileId: string, newName: string) {
  const drive = await getDriveClient();
  console.log(`Renaming file ${fileId} to: ${newName}`);

  try {
    const response = await drive.files.update({
      fileId,
      requestBody: { name: newName },
      fields: 'id, name, webViewLink',
      supportsAllDrives: true
    });

    // Update webViewLink for documents
    let webViewLink = response.data.webViewLink;
    if (response.data.mimeType === MIME_TYPES.document) {
      webViewLink = `https://docs.google.com/document/d/${response.data.id}/edit`;
    }

    console.log('Renamed successfully');
    return {
      ...response.data,
      webViewLink
    };
  } catch (error: any) {
    console.error('Error renaming file:', error);
    throw new Error(`Failed to rename file: ${error.message}`);
  }
}

// 파일/폴더 삭제
export async function deleteFile(fileId: string) {
  const drive = await getDriveClient();
  console.log(`Deleting file: ${fileId}`);

  try {
    await drive.files.delete({
      fileId,
      supportsAllDrives: true
    });
    console.log('Deleted successfully');
    return true;
  } catch (error: any) {
    if (error.code === 404) {
      console.log('File already deleted');
      return true;
    }
    console.error('Error deleting file:', error);
    throw new Error(`Failed to delete file: ${error.message}`);
  }
}

// Helper function to update file metadata
export async function updateFileMetadata(fileId: string, metadata: any) {
  const drive = await getDriveClient();
  try {
    const response = await drive.files.update({
      fileId,
      requestBody: metadata,
      fields: 'id, name, webViewLink',
      supportsAllDrives: true
    });
    return response.data;
  } catch (error: any) {
    console.error('Error updating file metadata:', error);
    throw new Error(`Failed to update file metadata: ${error.message}`);
  }
}

//Helper function to check if file exists and get its details
export async function getFileDetails(fileId: string) {
  const drive = await getDriveClient();
  try {
    const response = await drive.files.get({
      fileId,
      fields: 'id, name, mimeType, modifiedTime, webViewLink',
      supportsAllDrives: true
    });
    return response.data;
  } catch (error: any) {
    if (error.code === 404) {
      return null;
    }
    throw error;
  }
}

// Setup webhooks
export function setupGoogleDocs(app: Express) {
  app.post('/api/drive/webhook', (req, res) => {
    console.log('Received webhook:', req.body);
    res.sendStatus(200);
  });
  const startWatching = async () => {
    if (!process.env.APP_URL) {
      console.log('Webhook setup skipped - APP_URL not set');
      return;
    }

    try {
      const drive = await getDriveClient();
      await drive.changes.watch({
        requestBody: {
          id: 'writers-hub-drive-channel',
          type: 'web_hook',
          address: `${process.env.APP_URL}/api/drive/webhook`
        }
      });
      console.log('Drive change watching started');
    } catch (error: any) {
      console.error('Failed to start watching:', error);
    }
  };

  startWatching();
}