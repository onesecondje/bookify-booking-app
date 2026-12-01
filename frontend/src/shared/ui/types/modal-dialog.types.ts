import type { ReactNode } from 'react';

export interface ModalDialogProps {
  title: string;
  triggerLabel?: string;
  children: ReactNode;
}
