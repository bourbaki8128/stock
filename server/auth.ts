import passport from "passport";
import { Express } from "express";
import session from "express-session";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";
import { getDriveClient, MIME_TYPES, setStandardPermissions, checkFolderExists } from './google-docs';

// Google Drive root folder ID
const ROOT_FOLDER_ID = '1id-0DhMXfBRqiD8Ctw1qYVEzP_Y0Ix9v';

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

async function createCohortFolders(cohortNumber: number) {
  try {
    const drive = await getDriveClient();
    console.log(`Creating folder structure for cohort ${cohortNumber}...`);

    // Check if cohort folder already exists
    const cohortFolderName = `${cohortNumber}기`;
    const existingFolder = await checkFolderExists(cohortFolderName, ROOT_FOLDER_ID);

    if (existingFolder) {
      console.log(`Cohort folder already exists: ${cohortFolderName}`);
      return;
    }

    // Create cohort folder
    const cohortFolderMetadata = {
      name: cohortFolderName,
      mimeType: MIME_TYPES.folder,
      parents: [ROOT_FOLDER_ID]
    };

    const cohortFolder = await drive.files.create({
      requestBody: cohortFolderMetadata,
      fields: 'id, name, webViewLink'
    });

    console.log(`Created cohort folder: ${cohortFolderName}`);

    // Set permissions for cohort folder
    await setStandardPermissions(drive, cohortFolder.data.id);

    // Create subfolder structure
    const subfolders = [
      '월별 작성',
      '토론',
      '월별 투표'
    ];

    for (const folderName of subfolders) {
      // Check if subfolder already exists
      const existingSubfolder = await checkFolderExists(folderName, cohortFolder.data.id);

      if (existingSubfolder) {
        console.log(`Subfolder already exists: ${folderName}`);
        continue;
      }

      const folderMetadata = {
        name: folderName,
        mimeType: MIME_TYPES.folder,
        parents: [cohortFolder.data.id]
      };

      const subfolder = await drive.files.create({
        requestBody: folderMetadata,
        fields: 'id, name'
      });

      await setStandardPermissions(drive, subfolder.data.id);
      console.log(`Created subfolder: ${folderName}`);
    }

    console.log(`Completed folder structure creation for cohort ${cohortNumber}`);
  } catch (error) {
    console.error('Failed to create cohort folders:', error);
    throw error;
  }
}

export function setupAuth(app: Express) {
  // Update session settings with better security and logging
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "your-secret-key",
    resave: true, // Changed to true to ensure session is saved back to the store
    saveUninitialized: true, // Changed to true to save new sessions
    store: storage.sessionStore,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      httpOnly: true
    },
    name: 'writers-hub.sid' // Custom session ID name
  };

  app.set('trust proxy', 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user, done) => {
    console.log('Serializing user:', { 
      id: user.id, 
      name: user.name,
      googleId: user.googleId ? 'Present' : 'Missing',
      isApproved: user.isApproved 
    });
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      console.log('Deserializing user ID:', id);
      const user = await storage.getUser(id);
      if (!user) {
        console.log('User not found during deserialization:', id);
        return done(null, false);
      }
      console.log('Successfully deserialized user:', { 
        id: user.id, 
        name: user.name, 
        googleId: user.googleId ? 'Present' : 'Missing',
        isApproved: user.isApproved 
      });
      done(null, user);
    } catch (err) {
      console.error('Error during user deserialization:', err);
      done(err);
    }
  });

  // Google OAuth login endpoint with improved error handling
  app.post("/api/auth/google", async (req, res) => {
    console.log('Google OAuth login request:', {
      ...req.body,
      accessToken: req.body.accessToken ? 'Present' : 'Missing',
      refreshToken: req.body.refreshToken ? 'Present' : 'Missing',
      googleId: req.body.googleId ? 'Present' : 'Missing'
    });

    try {
      const { googleId, googleEmail, name, accessToken, refreshToken, phoneNumber, cohortNumber, username } = req.body;

      if (!googleId || !googleEmail || !name || !accessToken) {
        throw new Error('필수 정보가 누락되었습니다.');
      }

      // Check if user exists
      let user = await storage.getUserByGoogleId(googleId);
      console.log('Existing user found:', user ? { id: user.id, name: user.name } : 'No user found');

      if (!user) {
        // 새 사용자의 경우 전화번호와 기수가 필수
        if (!phoneNumber || !cohortNumber) {
          return res.status(400).json({
            error: "new_user_additional_info_required",
            message: "새 사용자는 전화번호와 기수 정보가 필요합니다."
          });
        }
        
        // Create cohort folders if this is a new user
        await createCohortFolders(cohortNumber);

        // Check if this user should be auto-approved as admin based on email
        const isAdmin = googleEmail === 'bourbaki8128@gmail.com';
        
        // Admin users are auto-approved, all others need approval
        const isApproved = isAdmin;
        
        // Create new user with admin rights and approval status
        user = await storage.createUser({
          googleId,
          googleEmail,
          name,
          phoneNumber,
          cohortNumber,
          username: username || googleEmail.split('@')[0],
          isAdmin,
          isApproved
        });
        console.log('Created new user:', { 
          id: user.id, 
          name: user.name, 
          isAdmin: user.isAdmin, 
          isApproved: user.isApproved 
        });
      }

      // Update Google credentials
      user = await storage.updateUserGoogleCredentials(user.id, {
        googleAccessToken: accessToken,
        googleRefreshToken: refreshToken
      });
      console.log('Updated user credentials:', { id: user.id, hasAccessToken: !!accessToken });

      // Log in the user
      req.login(user, (err) => {
        if (err) {
          console.error('Login error:', err);
          return res.status(500).json({ error: "로그인 중 오류가 발생했습니다." });
        }
        console.log('Login successful. Session info:', {
          id: req.sessionID,
          user: { id: user.id, name: user.name },
          cookie: req.session.cookie
        });
        res.json(user);
      });
    } catch (error: any) {
      console.error('Google OAuth error:', error);
      res.status(500).json({ error: error.message || "인증 중 오류가 발생했습니다." });
    }
  });

  app.get("/api/user", (req, res) => {
    console.log("GET /api/user - Session info:", {
      sessionID: req.sessionID,
      isAuthenticated: req.isAuthenticated(),
      user: req.user ? { id: req.user.id, name: req.user.name } : 'Not authenticated',
      session: req.session,
      cookies: req.headers.cookie
    });

    if (!req.isAuthenticated()) {
      console.log('User not authenticated');
      return res.sendStatus(401);
    }

    res.json(req.user);
  });

  app.post("/api/logout", (req, res, next) => {
    console.log('Logging out user:', req.user ? { id: req.user.id, name: req.user.name } : 'Not authenticated');
    req.logout((err) => {
      if (err) return next(err);
      req.session.destroy((err) => {
        if (err) return next(err);
        console.log('Session destroyed successfully');
        res.sendStatus(200);
      });
    });
  });
}