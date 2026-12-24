import {
  getAppConfig,
  REQUIRED_DRIVE_SUBFOLDERS,
  REQUIRED_SHEETS,
} from "./config";

export async function createGoogleOAuthClient() {
  const cfg = getAppConfig();
  if (!cfg.googleClientId || !cfg.googleClientSecret || !cfg.googleRefreshToken) {
    throw new Error(
      "Kredensial Google OAuth (CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN) belum lengkap."
    );
  }
  const { google } = await import("googleapis");
  const auth = new google.auth.OAuth2(
    cfg.googleClientId,
    cfg.googleClientSecret
  );
  auth.setCredentials({ refresh_token: cfg.googleRefreshToken });
  return auth;
}

export async function getSheetsClient() {
  const [{ google }, auth] = await Promise.all([
    import("googleapis"),
    createGoogleOAuthClient(),
  ]);
  return google.sheets({ version: "v4", auth });
}

export async function getDriveClient() {
  const [{ google }, auth] = await Promise.all([
    import("googleapis"),
    createGoogleOAuthClient(),
  ]);
  return google.drive({ version: "v3", auth });
}

export interface GoogleHealthReport {
  mode: "local" | "google";
  checkedAt: string;
  sheets: {
    status: "terhubung" | "simulasi" | "gagal";
    spreadsheetTitle?: string;
    missingSheets: string[];
    error?: string;
  };
  drive: {
    status: "terhubung" | "simulasi" | "gagal";
    rootFolderName?: string;
    missingSubfolders: string[];
    error?: string;
  };
}

export async function checkGoogleHealth(): Promise<GoogleHealthReport> {
  const cfg = getAppConfig();
  const checkedAt = new Date().toISOString();

  if (cfg.mode === "local") {
    return {
      mode: "local",
      checkedAt,
      sheets: {
        status: "simulasi",
        spreadsheetTitle: "Mode Lokal (Simulasi Spreadsheet RT 05)",
        missingSheets: [],
      },
      drive: {
        status: "simulasi",
        rootFolderName: "Mode Lokal (Simulasi Drive RT 05)",
        missingSubfolders: [],
      },
    };
  }

  const sheetsReport: GoogleHealthReport["sheets"] = {
    status: "gagal",
    missingSheets: [],
  };
  const driveReport: GoogleHealthReport["drive"] = {
    status: "gagal",
    missingSubfolders: [],
  };

  try {
    const sheets = await getSheetsClient();
    const res = await sheets.spreadsheets.get({
      spreadsheetId: cfg.spreadsheetId,
      fields: "properties.title,sheets.properties.title",
    });
    const existingSheets = new Set(
      (res.data.sheets || [])
        .map((s) => s.properties?.title)
        .filter((t): t is string => Boolean(t))
    );
    sheetsReport.spreadsheetTitle = res.data.properties?.title || "";
    sheetsReport.missingSheets = REQUIRED_SHEETS.filter(
      (name) => !existingSheets.has(name)
    );
    sheetsReport.status = "terhubung";
  } catch (err) {
    sheetsReport.error =
      err instanceof Error ? err.message : "Gagal terhubung ke Google Sheets.";
  }

  try {
    const drive = await getDriveClient();
    const rootRes = await drive.files.get({
      fileId: cfg.driveRootFolderId,
      fields: "id,name,mimeType",
    });
    driveReport.rootFolderName = rootRes.data.name || "";

    const childRes = await drive.files.list({
      q: `'${cfg.driveRootFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: "files(id,name)",
      pageSize: 50,
    });
    const existingFolders = new Set(
      (childRes.data.files || [])
        .map((f) => f.name)
        .filter((n): n is string => Boolean(n))
    );
    driveReport.missingSubfolders = REQUIRED_DRIVE_SUBFOLDERS.filter(
      (name) => !existingFolders.has(name)
    );
    driveReport.status = "terhubung";
  } catch (err) {
    driveReport.error =
      err instanceof Error ? err.message : "Gagal terhubung ke Google Drive.";
  }

  return {
    mode: "google",
    checkedAt,
    sheets: sheetsReport,
    drive: driveReport,
  };
}
