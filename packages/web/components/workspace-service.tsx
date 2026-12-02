'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
type Config = {
  languages: { name: string; extensions: string[] }[];
  defaultExcludes: string[];
  limits: { maxFilesPerBatch: number; maxBytesPerBatch: number; maxFileBytes: number };
  rules: string[];
};
const Service = createContext<{ config: Config | null; configError: boolean; retry: () => void } | null>(
  null,
);
export function useWorkspaceService() {
  const service = useContext(Service);
  if (!service) throw new Error('Workspace service provider is missing');
  return service;
}
export function WorkspaceServiceProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [configError, setConfigError] = useState(false);
  const [configRetry, setConfigRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/code-count/config', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('configuration failed');
        setConfig((await response.json()) as Config);
      })
      .catch((failure) => {
        if (failure.name !== 'AbortError') setConfigError(true);
      });
    return () => controller.abort();
  }, [configRetry]);
  function retry() {
    setConfigError(false);
    setConfigRetry((value) => value + 1);
  }
  return <Service.Provider value={{ config, configError, retry }}>{children}</Service.Provider>;
}
