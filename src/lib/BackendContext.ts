import * as React from 'react';
import type { BackendInfo } from './backend';
import type { Backend } from './backend/store';

export const BackendContext = React.createContext<BackendInfo | null>(null);

export function useBackendInfo(): BackendInfo {
  const info = React.useContext(BackendContext);
  if (!info) throw new Error('BackendContext is not ready');
  return info;
}

export function useBackend(): Backend {
  return useBackendInfo().backend;
}
