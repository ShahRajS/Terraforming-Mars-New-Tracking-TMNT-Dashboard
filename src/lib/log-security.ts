export interface LogThreatFinding {
  code: string;
  severity: "block" | "warn";
  message: string;
}

export interface LogScanResult {
  safe: boolean;
  sanitizedText: string;
  findings: LogThreatFinding[];
}

const MAX_LOG_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_LINES = 25_000;
const MAX_LINE_LENGTH = 2_000;

// Standard EICAR antivirus test string
const EICAR_SIGNATURE =
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

// Unicode BiDi override / Trojan Source characters
const BIDI_REGEX = /[\u202A-\u202E\u2066-\u2069]/;

// Non-printable control characters other than \t, \n, \r
const BINARY_CTRL_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

const BLOCK_PATTERNS: { code: string; regex: RegExp; message: string }[] = [
  {
    code: "HTML_SCRIPT",
    regex: /<\s*(script|iframe|object|embed|applet|meta|link|style|form)\b/i,
    message: "Blocked HTML or script tag detected in log text.",
  },
  {
    code: "XSS_URI_OR_HANDLER",
    regex: /\b(javascript|vbscript)\s*:|data\s*:\s*text\/html|\bon(error|load|click|mouseover|focus)\s*=/i,
    message: "Blocked script URI or inline event handler detected.",
  },
  {
    code: "SHELL_EXEC",
    regex:
      /\b(powershell(?:\.exe)?|cmd\.exe|invoke-expression|iex\s*\(|-encodedcommand|-enc\s+[A-Za-z0-9+/=]{16,}|\/bin\/(?:ba)?sh|child_process)\b|(?:curl|wget)\s+[^\n|]+\|\s*(?:ba)?sh\b/i,
    message: "Blocked shell or PowerShell execution payload detected.",
  },
  {
    code: "CODE_EVAL",
    regex: /\b(eval|Function)\s*\(|document\.cookie|window\.location|fetch\s*\(\s*['"`]https?:/i,
    message: "Blocked JavaScript execution or exfiltration pattern detected.",
  },
  {
    code: "EMBEDDED_URL",
    regex: /\bhttps?:\/\/[^\s"'<>]+/i,
    message: "Unexpected external URL detected (Terraforming Mars logs do not contain URLs).",
  },
  {
    code: "SUSPICIOUS_BASE64_BLOB",
    regex: /[A-Za-z0-9+/]{400,}={0,2}/,
    message: "Large encoded base64 blob detected in plain-text log.",
  },
];

/**
 * Deterministically scans an uploaded or pasted Terraforming Mars .txt game log
 * for common malware/script/injection/smuggling threats before parsing or storing.
 */
export function scanGameLogText(rawText: string): LogScanResult {
  const findings: LogThreatFinding[] = [];
  const byteSize = new TextEncoder().encode(rawText).length;

  if (byteSize > MAX_LOG_BYTES) {
    findings.push({
      code: "FILE_TOO_LARGE",
      severity: "block",
      message: "Game log exceeds the 2 MB maximum size limit.",
    });
  }

  if (rawText.includes(EICAR_SIGNATURE)) {
    findings.push({
      code: "EICAR_TEST_MALWARE",
      severity: "block",
      message: "Malware test signature (EICAR) detected.",
    });
  }

  if (BINARY_CTRL_REGEX.test(rawText)) {
    findings.push({
      code: "BINARY_OR_NULL_BYTES",
      severity: "block",
      message: "Null bytes or non-printable binary control characters detected.",
    });
  }

  if (BIDI_REGEX.test(rawText)) {
    findings.push({
      code: "UNICODE_BIDI_OVERRIDE",
      severity: "block",
      message: "Hidden Unicode directional override (Trojan Source) characters detected.",
    });
  }

  const normalized = rawText.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  if (lines.length > MAX_LINES) {
    findings.push({
      code: "TOO_MANY_LINES",
      severity: "block",
      message: `Log exceeds the ${MAX_LINES.toLocaleString()} line limit.`,
    });
  }

  if (lines.some((line) => line.length > MAX_LINE_LENGTH)) {
    findings.push({
      code: "LINE_TOO_LONG",
      severity: "block",
      message: `A line exceeds ${MAX_LINE_LENGTH} characters (possible obfuscated payload).`,
    });
  }

  for (const rule of BLOCK_PATTERNS) {
    if (rule.regex.test(normalized)) {
      findings.push({
        code: rule.code,
        severity: "block",
        message: rule.message,
      });
    }
  }

  // Structural check: verify the text actually resembles a Terraforming Mars game log
  const trimmed = normalized.trim();
  if (trimmed.length > 0) {
    const looksLikeTmLog =
      /\bGeneration\s+\d+\b/.test(trimmed) ||
      /\bplayed\s+.+/.test(trimmed) ||
      /\bThis game id was\s+[a-zA-Z0-9_-]+/.test(trimmed) ||
      /\bFirst player this generation is\b/.test(trimmed);

    if (!looksLikeTmLog) {
      findings.push({
        code: "NOT_TM_LOG",
        severity: "block",
        message:
          "Text does not look like a Terraforming Mars game log (missing generation or action lines).",
      });
    }
  }

  const safe = !findings.some((f) => f.severity === "block");
  return {
    safe,
    sanitizedText: safe ? trimmed : "",
    findings,
  };
}
