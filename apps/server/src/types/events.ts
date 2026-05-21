// packages/shared/events.ts
export type Role = 'candidate' | 'recruiter';

export type Language =
    | 'javascript'
    | 'typescript'
    | 'python'
    | 'go'
    | 'java'
    | 'cpp'
    | 'rust'
    | 'ruby'
    | 'php';

export interface RoomRules {
    durationMinutes: number;
    disableCopyPaste: boolean;
    trackTabSwitches: boolean;
}

export interface RoomConfig {
    language: Language;
    rules: RoomRules;
    createdAt: number;
}

export interface CheatEvent {
    type: 'blur' | 'focus' | 'copy' | 'paste';
    timestamp: number;
    payload?: { contentPreview?: string };
}

export interface ExecutionResult {
    stdout: string;
    stderr: string;
    exitCode: number;
    durationMs: number;
}

export interface ClientToServerEvents {
    'room:create': (data: { config: Omit<RoomConfig, 'createdAt'> }, callback: (data: { roomId: string }) => void) => void;
    'room:join': (data: { roomId: string; role: Role }, callback: (data: { config: RoomConfig | null }) => void) => void;
    'code:change': (data: { roomId: string; code: string; version: number }) => void;
    'code:run': (data: { roomId: string; code: string }) => void;
    'cheat:event': (data: { roomId: string; event: CheatEvent }) => void;
}

export interface ServerToClientEvents {
    'code:sync': (data: { code: string; version: number }) => void;
    'execution:result': (data: ExecutionResult) => void;
    'cheat:log': (data: CheatEvent & { role: Role }) => void;
    'room:peer-joined': (data: { role: Role }) => void;
}

export const LANGUAGE_META: Record<Language, {
    label: string;
    icon: string;
    defaultCode: string;
}> = {
    javascript: {
        label: 'JavaScript',
        icon: '🟨',
        defaultCode: '// Bienvenue sur Codex\nconsole.log("Hello, world!");\n',
    },
    typescript: {
        label: 'TypeScript',
        icon: '🔷',
        defaultCode: '// Bienvenue sur Codex\nconst greet = (name: string): string => `Hello, ${name}!`;\nconsole.log(greet("world"));\n',
    },
    python: {
        label: 'Python',
        icon: '🐍',
        defaultCode: '# Bienvenue sur Codex\nprint("Hello, world!")\n',
    },
    go: {
        label: 'Go',
        icon: '🔵',
        defaultCode: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello, world!")\n}\n',
    },
    java: {
        label: 'Java',
        icon: '☕',
        defaultCode: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, world!");\n    }\n}\n',
    },
    cpp: {
        label: 'C++',
        icon: '⚙️',
        defaultCode: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, world!" << std::endl;\n    return 0;\n}\n',
    },
    rust: {
        label: 'Rust',
        icon: '🦀',
        defaultCode: 'fn main() {\n    println!("Hello, world!");\n}\n',
    },
    ruby: {
        label: 'Ruby',
        icon: '💎',
        defaultCode: '# Bienvenue sur Codex\nputs "Hello, world!"\n',
    },
    php: {
        label: 'PHP',
        icon: '🐘',
        defaultCode: '<?php\necho "Hello, world!\\n";\n',
    },
};