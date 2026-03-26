import { google } from "googleapis";

function getAuth() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const creds = JSON.parse(raw) as Record<string, unknown>;
    return new google.auth.GoogleAuth({
      credentials: creds,
      scopes: [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive",
      ],
    });
  } catch {
    return null;
  }
}

/** Accepts a raw spreadsheet ID or a full Google Sheets URL. */
export function extractSpreadsheetId(raw: string | null | undefined): string | null {
  if (raw == null || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

export function getSheetsFromRefreshToken(refreshToken: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Google OAuth is not configured on the server");
  }
  const oauth2 = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2.setCredentials({ refresh_token: refreshToken });
  return google.sheets({ version: "v4", auth: oauth2 });
}

const HEADERS = [
  "Lead ID",
  "Created",
  "Name",
  "Phone",
  "Status",
  "Urgency",
  "Issue",
  "Address",
  "Availability",
];

export async function createLeadLoopSpreadsheet(title: string): Promise<string | null> {
  const auth = getAuth();
  if (!auth) return null;

  const sheets = google.sheets({ version: "v4", auth });
  const drive = google.drive({ version: "v3", auth });

  const created = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title },
      sheets: [{ properties: { title: "Leads" } }],
    },
  });

  const id = created.data.spreadsheetId;
  if (!id) return null;

  await sheets.spreadsheets.values.update({
    spreadsheetId: id,
    range: "Leads!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [HEADERS] },
  });

  await drive.permissions.create({
    fileId: id,
    requestBody: { role: "reader", type: "anyone" },
    fields: "id",
  });

  return id;
}

export async function appendLeadRow(
  spreadsheetId: string,
  row: (string | number | null)[],
  refreshToken: string
): Promise<number | null> {
  const id = extractSpreadsheetId(spreadsheetId);
  if (!id) return null;

  const sheets = getSheetsFromRefreshToken(refreshToken);
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: id,
    range: "Leads!A:Z",
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row.map((c) => (c === null ? "" : String(c)))] },
  });

  const range = res.data.updates?.updatedRange;
  if (!range) return null;
  const m = range.match(/!A(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

export async function updateLeadRow(
  spreadsheetId: string,
  rowIndex: number,
  row: (string | number | null)[],
  refreshToken: string
): Promise<void> {
  const id = extractSpreadsheetId(spreadsheetId);
  if (!id) return;

  const sheets = getSheetsFromRefreshToken(refreshToken);
  await sheets.spreadsheets.values.update({
    spreadsheetId: id,
    range: `Leads!A${rowIndex}:I${rowIndex}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row.map((c) => (c === null ? "" : String(c)))] },
  });
}

/** Append rows to Sheet1 (A:E) — used by manual sync and POST /api/leads. */
export async function appendSheet1RowsOAuth(
  spreadsheetIdRaw: string,
  values: string[][],
  refreshToken: string,
  range = "Sheet1!A:E",
  valueInputOption: "RAW" | "USER_ENTERED" = "RAW"
) {
  const id = extractSpreadsheetId(spreadsheetIdRaw);
  if (!id) {
    throw new Error("Invalid Google Sheet ID. Paste the ID from the sheet URL or the full URL.");
  }
  const sheets = getSheetsFromRefreshToken(refreshToken);
  await sheets.spreadsheets.values.append({
    spreadsheetId: id,
    range,
    valueInputOption,
    requestBody: { values },
  });
}

export function leadToSheetRow(input: {
  id: string;
  created_at: string;
  customer_name: string | null;
  customer_phone: string;
  status: string;
  urgency: string | null;
  issue_clean: string | null;
  address: string | null;
  availability: string | null;
}): (string | number | null)[] {
  return [
    input.id,
    input.created_at,
    input.customer_name ?? "",
    input.customer_phone,
    input.status,
    input.urgency ?? "",
    input.issue_clean ?? "",
    input.address ?? "",
    input.availability ?? "",
  ];
}
