function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. Add it in Vercel → Settings → Environment Variables.`);
  return v;
}

export const env = {
  get appUrl() { return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""); },
  get adminName() { return process.env.ADMIN_NAME || "Annapurna Gupta"; },
  get adminEmail() { return need("ADMIN_EMAIL").trim().toLowerCase(); },
  get googleClientId() { return need("GOOGLE_CLIENT_ID"); },
  get googleClientSecret() { return need("GOOGLE_CLIENT_SECRET"); },
  get supabaseUrl() { return need("SUPABASE_URL"); },
  get supabaseSecretKey() { return need("SUPABASE_SECRET_KEY"); },
  get sheetId() { return process.env.SHEET_ID || ""; },
  get sessionSecret() { return need("SESSION_SECRET"); },
  get sheetWebhookSecret() { return process.env.SHEET_WEBHOOK_SECRET || ""; },
};
