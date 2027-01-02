import { NextResponse } from "next/server";

// Vercel Cron Job — triggers the scan-comms endpoint every 4 hours
export async function GET(req: Request) {
  // Verify this is a legit cron call (Vercel sets this header)
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Call the scan-comms endpoint
    // Own address: XCOIN_BASE_URL if set, else Vercel's VERCEL_URL, else the address this call came in on.
    // (On Cloudflare the Worker's Cron Trigger calls /api/scan-comms directly; see custom-worker.js.)
    const baseUrl = process.env.XCOIN_BASE_URL
      || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : new URL(req.url).origin);

    const res = await fetch(`${baseUrl}/api/scan-comms`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (cronSecret || "") },
      body: JSON.stringify({ source: "both" }),
    });

    const result = await res.json();
    console.log("[cron-scan] Completed:", result.message);

    return NextResponse.json({
      success: true,
      message: result.message,
      scannedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[cron-scan] Error:", err);
    return NextResponse.json({ success: false, error: "Cron scan failed" }, { status: 500 });
  }
}
