declare module 'fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: string): string;
}

declare module 'path' {
  export function join(...parts: string[]): string;
}

declare const __dirname: string;
