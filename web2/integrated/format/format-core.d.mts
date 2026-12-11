export function separateRules(css: string): string;
export function formatCode(code: string, language: 'html' | 'css'): Promise<{ ok: true; code: string } | { ok: false; error: string }>;
