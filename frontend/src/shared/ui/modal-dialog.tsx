'use client';

import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { useState } from 'react';
import type { ModalDialogProps } from './types/modal-dialog.types';

export function ModalDialog({ title, triggerLabel = title, children }: ModalDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        label={triggerLabel}
        aria-label={title}
        onClick={() => setIsOpen(true)}
      />
      <Dialog isOpen={isOpen} onOpenChange={setIsOpen} purpose="form" width={560} maxHeight="90dvh">
        <DialogHeader title={title} onOpenChange={setIsOpen} />
        <div className="mt-4">{children}</div>
      </Dialog>
    </>
  );
}
