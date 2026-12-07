import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  extractGameFromScreenshot,
  NotAResultScreenshotError,
  validateExtractedGame,
} from "@/lib/extractor";
import { enrichWithGameLog } from "@/lib/local-ocr";
import { parseGameLog } from "@/lib/log-parser";
import { scanGameLogText } from "@/lib/log-security";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    // Enforce verified account when Supabase is live
    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

      if (!user) {
        return NextResponse.json({ error: "Please sign in to upload a game." }, { status: 401 });
      }
      if (!user.email_confirmed_at) {
        return NextResponse.json(
          { error: "Please verify your email address before uploading games." },
          { status: 403 }
        );
      }
    }

    const formData = await request.formData();
    const screenshot = formData.get("screenshot");
    const logFile = formData.get("log");
    const pastedLogRaw = formData.get("logText");

    if (!(screenshot instanceof File) || screenshot.size === 0) {
      return NextResponse.json(
        { error: "A standings/VP chart screenshot is required." },
        { status: 400 }
      );
    }

    if (!screenshot.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Screenshot must be an image file (PNG, JPG, or WEBP)." },
        { status: 400 }
      );
    }

    if (screenshot.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Screenshot must be under 10 MB." },
        { status: 400 }
      );
    }

    let rawLogText: string | null = null;
    if (logFile instanceof File && logFile.size > 0) {
      if (logFile.size > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Game log .txt file must be under 2 MB." },
          { status: 400 }
        );
      }
      rawLogText = await logFile.text();
    } else if (typeof pastedLogRaw === "string" && pastedLogRaw.trim().length > 0) {
      rawLogText = pastedLogRaw;
    }

    let logSummary = null;
    if (rawLogText !== null) {
      const scan = scanGameLogText(rawLogText);
      if (!scan.safe) {
        return NextResponse.json(
          {
            error: `Game log blocked by security scan: ${scan.findings.map((f) => f.message).join(" ")}`,
            findings: scan.findings,
          },
          { status: 422 }
        );
      }
      logSummary = parseGameLog(scan.sanitizedText);
    }

    const arrayBuffer = await screenshot.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const imageHash = crypto.createHash("sha256").update(buffer).digest("hex");

    const { game: rawExtracted, modelUsed } = await extractGameFromScreenshot(
      buffer,
      screenshot.type || "image/png"
    );

    const extracted = enrichWithGameLog(rawExtracted, logSummary);
    const warnings = validateExtractedGame(extracted);

    return NextResponse.json({
      extracted,
      warnings,
      imageHash,
      logSummary,
      modelUsed,
    });
  } catch (err) {
    if (err instanceof NotAResultScreenshotError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    const message = err instanceof Error ? err.message : "Failed to parse screenshot.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
