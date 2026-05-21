import type { Language } from '../types/events';

const PISTON_URL = process.env.PISTON_URL || 'http://localhost:2000';

const LANG_MAP: Record<Language, { language: string; version: string; filename: string }> = {
    javascript: { language: 'javascript', version: '20.11.1', filename: 'main.js' },
    typescript: { language: 'typescript', version: '5.0.3', filename: 'main.ts' },
    python: { language: 'python', version: '3.10.0', filename: 'main.py' },
    go: { language: 'go', version: '1.16.2', filename: 'main.go' },
    java: { language: 'java', version: '15.0.2', filename: 'Main.java' },
    cpp: { language: 'c++', version: '10.2.0', filename: 'main.cpp' },
    rust: { language: 'rust', version: '1.68.2', filename: 'main.rs' },
    ruby: { language: 'ruby', version: '3.0.1', filename: 'main.rb' },
    php: { language: 'php', version: '8.2.3', filename: 'main.php' },
};

const TIMEOUT_MS = 8000;

export async function runCode(code: string, language: Language) {
    const config = LANG_MAP[language];
    if (!config) throw new Error(`Unsupported language: ${language}`);

    const start = Date.now();

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS + 2000);

        const response = await fetch(`${PISTON_URL}/api/v2/execute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                language: config.language,
                version: config.version,
                files: [{ name: config.filename, content: code }],
                run_timeout: TIMEOUT_MS,
                compile_timeout: 10000,
                run_memory_limit: 128_000_000,    // 128 MB
                compile_memory_limit: 256_000_000, // 256 MB
            }),
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const text = await response.text();
            throw new Error(`Piston returned ${response.status}: ${text}`);
        }

        const data = await response.json();

        const stdout = data.run?.stdout || '';
        const stderr = data.run?.stderr || data.compile?.stderr || '';
        const exitCode = data.run?.code ?? -1;

        return {
            stdout: stdout.slice(0, 10_000),
            stderr: stderr.slice(0, 10_000),
            exitCode,
            durationMs: Date.now() - start,
        };
    } catch (err: any) {
        return {
            stdout: '',
            stderr: err.name === 'AbortError'
                ? 'Execution timeout — code took too long to run.'
                : `Execution error: ${err.message}`,
            exitCode: -1,
            durationMs: Date.now() - start,
        };
    }
}