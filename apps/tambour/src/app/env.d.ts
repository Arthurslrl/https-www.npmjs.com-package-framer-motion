declare const __APERCU__: boolean;
interface Window {
  claude?: {
    use(nom: 'sample'): Promise<{ json(demande: string | object): Promise<unknown>; (demande: string): Promise<string> } | null>;
    use(nom: 'downloads'): Promise<{ save(f: { filename: string; data: Blob | string }): Promise<unknown> } | null>;
    hot?: { data: Record<string, unknown>; dispose(f: (d: Record<string, unknown>) => void): void };
  };
}
