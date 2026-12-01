'use client';

import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import type { AppLayoutProps } from './types/layout.types';

export function AppTheme({ children }: AppLayoutProps) {
  return <Theme theme={neutralTheme}>{children}</Theme>;
}
