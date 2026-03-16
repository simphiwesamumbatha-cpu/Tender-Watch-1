import { Resend } from "resend";
import { db, tendersTable, alertLogTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import type { Tender } from "@workspace/db";

function getResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY not set — email alerts disabled");
    return null;
  }
  return new Resend(apiKey);
}

const FROM_EMAIL = process.env.ALERT_FROM_EMAIL || "TenderWatch <onboarding@resend.dev>";
const TO_EMAIL = process.env.ALERT_TO_EMAIL || "";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function daysUntil(date: Date): number {
  const now = new Date();
  return Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export async function sendNewTenderAlert(tender: Tender): Promise<void> {
  const resend = getResend();
  if (!resend || !TO_EMAIL) return;

  const daysLeft = daysUntil(new Date(tender.closingAt));
  const urgencyColor = daysLeft <= 7 ? "#CC0000" : "#C9A84C";

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0a; color: #ffffff; padding: 20px; border-radius: 8px;">
      <div style="border-bottom: 2px solid #C9A84C; padding-bottom: 16px; margin-bottom: 20px;">
        <h1 style="color: #C9A84C; margin: 0; font-size: 20px;">🔔 New Tender Match — TenderWatch</h1>
      </div>
      <h2 style="color: #ffffff; font-size: 16px; margin: 0 0 12px 0;">${tender.title}</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <tr><td style="color: #888; padding: 4px 8px 4px 0;">Tender No:</td><td style="color: #fff; padding: 4px 0;">${tender.tenderNumber}</td></tr>
        <tr><td style="color: #888; padding: 4px 8px 4px 0;">Authority:</td><td style="color: #fff; padding: 4px 0;">${tender.issuingAuthority}</td></tr>
        <tr><td style="color: #888; padding: 4px 8px 4px 0;">Published:</td><td style="color: #fff; padding: 4px 0;">${formatDate(new Date(tender.publishedAt))}</td></tr>
        <tr><td style="color: #888; padding: 4px 8px 4px 0;">Closing:</td><td style="color: ${urgencyColor}; font-weight: bold; padding: 4px 0;">${formatDate(new Date(tender.closingAt))} (${daysLeft} days)</td></tr>
        <tr><td style="color: #888; padding: 4px 8px 4px 0;">Keywords:</td><td style="color: #C9A84C; padding: 4px 0;">${tender.keywordsMatched.join(", ")}</td></tr>
      </table>
      <a href="${tender.sourceUrl}" style="display: inline-block; background: #CC0000; color: #ffffff; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: bold;">View Tender →</a>
      <p style="color: #666; font-size: 12px; margin-top: 24px;">Ninno Entertainment (Pty) Ltd — TenderWatch Alert System</p>
    </div>
  `;

  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: [TO_EMAIL],
      subject: `New Tender: ${tender.title.slice(0, 60)}`,
      html,
    });

    await db.insert(alertLogTable).values({
      tenderId: tender.id,
      channel: "email",
      deliveryStatus: "sent",
    });
  } catch (err) {
    console.error("Email send failed:", err);
    await db.insert(alertLogTable).values({
      tenderId: tender.id,
      channel: "email",
      deliveryStatus: "failed",
    });
  }
}

export async function sendDailyDigest(): Promise<void> {
  const resend = getResend();
  if (!resend || !TO_EMAIL) return;

  const activeTenders = await db
    .select()
    .from(tendersTable)
    .where(inArray(tendersTable.status, ["new", "reviewing", "bidding", "submitted"]));

  if (activeTenders.length === 0) return;

  const tenderRows = activeTenders
    .map((t) => {
      const daysLeft = daysUntil(new Date(t.closingAt));
      const urgencyColor = daysLeft <= 7 ? "#CC0000" : daysLeft <= 14 ? "#C9A84C" : "#4CAF50";
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #222; color: #fff;">${t.tenderNumber}</td>
          <td style="padding: 8px; border-bottom: 1px solid #222; color: #fff;">${t.title.slice(0, 80)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #222; color: #fff;">${t.issuingAuthority}</td>
          <td style="padding: 8px; border-bottom: 1px solid #222; color: ${urgencyColor}; font-weight: bold;">${formatDate(new Date(t.closingAt))} (${daysLeft}d)</td>
          <td style="padding: 8px; border-bottom: 1px solid #222;"><a href="${t.sourceUrl}" style="color: #C9A84C;">View</a></td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; background: #0a0a0a; color: #ffffff; padding: 20px; border-radius: 8px;">
      <div style="border-bottom: 2px solid #C9A84C; padding-bottom: 16px; margin-bottom: 20px;">
        <h1 style="color: #C9A84C; margin: 0; font-size: 20px;">📋 Daily Tender Digest — TenderWatch</h1>
        <p style="color: #888; margin: 4px 0 0 0;">${formatDate(new Date())} • ${activeTenders.length} active tender(s)</p>
      </div>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background: #1a1a1a;">
            <th style="padding: 8px; text-align: left; color: #C9A84C; border-bottom: 2px solid #333;">No.</th>
            <th style="padding: 8px; text-align: left; color: #C9A84C; border-bottom: 2px solid #333;">Title</th>
            <th style="padding: 8px; text-align: left; color: #C9A84C; border-bottom: 2px solid #333;">Authority</th>
            <th style="padding: 8px; text-align: left; color: #C9A84C; border-bottom: 2px solid #333;">Closing</th>
            <th style="padding: 8px; text-align: left; color: #C9A84C; border-bottom: 2px solid #333;">Link</th>
          </tr>
        </thead>
        <tbody>
          ${tenderRows}
        </tbody>
      </table>
      <p style="color: #666; font-size: 12px; margin-top: 24px;">Ninno Entertainment (Pty) Ltd — TenderWatch Alert System</p>
    </div>
  `;

  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: [TO_EMAIL],
      subject: `TenderWatch Daily Digest — ${activeTenders.length} Active Tender(s)`,
      html,
    });
    console.log(`Daily digest sent: ${activeTenders.length} tenders`);

    for (const t of activeTenders) {
      await db.insert(alertLogTable).values({
        tenderId: t.id,
        channel: "email_digest",
        deliveryStatus: "sent",
      });
    }
  } catch (err) {
    console.error("Daily digest email failed:", err);

    for (const t of activeTenders) {
      await db.insert(alertLogTable).values({
        tenderId: t.id,
        channel: "email_digest",
        deliveryStatus: "failed",
      });
    }
  }
}
