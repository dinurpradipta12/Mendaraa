import type { ValidationIssue } from './types';

const BLOCKED_EXECUTABLE_EXTENSIONS = [
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.jsx',
  '.tsx',
  '.exe',
  '.dll',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.php',
  '.py',
  '.rb',
  '.wasm',
  '.jar',
];

const UNSAFE_CONTENT_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /<\s*script\b/i,
    reason: 'Executable <script> tags are strictly prohibited in imported templates.',
  },
  {
    pattern: /\bjavascript\s*:/i,
    reason: 'javascript: URI protocol is prohibited.',
  },
  {
    pattern: /\bvbscript\s*:/i,
    reason: 'vbscript: URI protocol is prohibited.',
  },
  {
    pattern: /\bdata\s*:\s*text\/html/i,
    reason: 'Executable data:text/html payloads are prohibited.',
  },
  {
    pattern: /\bon(click|load|error|mouseover|mouseenter|focus|blur|submit|change|input|keydown|keyup)\s*=/i,
    reason: 'Inline DOM event handlers (on*=) are prohibited.',
  },
  {
    pattern: /<\s*(object|embed|applet)\b/i,
    reason: 'Active plugin tags (<object>, <embed>, <applet>) are prohibited.',
  },
  {
    pattern: /expression\s*\(/i,
    reason: 'Legacy CSS expression() execution is prohibited.',
  },
  {
    pattern: /\b(eval|new\s+Function)\s*\(/i,
    reason: 'Dynamic code execution calls (eval / new Function) are prohibited.',
  },
];

export function scanFileNameSecurity(fileName: string): ValidationIssue | null {
  const lower = fileName.toLowerCase();
  if (lower.includes('..') || lower.startsWith('/') || lower.startsWith('\\')) {
    return {
      id: `sec_path_${fileName}`,
      severity: 'error',
      category: 'security',
      message: `Unsafe path traversal detected in "${fileName}".`,
      path: fileName,
    };
  }
  const blocked = BLOCKED_EXECUTABLE_EXTENSIONS.find((ext) => lower.endsWith(ext));
  if (blocked) {
    return {
      id: `sec_ext_${fileName}`,
      severity: 'error',
      category: 'security',
      message: `Executable file "${fileName}" (${blocked}) is rejected for security.`,
      path: fileName,
    };
  }
  return null;
}

export function scanTextSecurity(content: string, sourceLabel: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (let i = 0; i < UNSAFE_CONTENT_PATTERNS.length; i += 1) {
    const rule = UNSAFE_CONTENT_PATTERNS[i];
    if (rule.pattern.test(content)) {
      issues.push({
        id: `sec_content_${sourceLabel}_${i}`,
        severity: 'error',
        category: 'security',
        message: `${rule.reason} (Detected in ${sourceLabel})`,
        path: sourceLabel,
      });
    }
  }
  return issues;
}
