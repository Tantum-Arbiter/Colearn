import { createContext } from 'react';

export interface PageBuild {
  gradual: boolean;
  onWhole: (whole: boolean) => void;
}

export const PageBuildContext = createContext<PageBuild>({ gradual: false, onWhole: () => undefined });
