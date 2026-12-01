'use client';

import { useId, useRef } from 'react';
import styles from './modal-dialog.module.css';
import type { ModalDialogProps } from './types/modal-dialog.types';

export function ModalDialog({ title, children }: ModalDialogProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={trigger} type="button" onClick={() => dialog.current?.showModal()}>
        {title}
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={titleId}
        onClose={() => trigger.current?.focus()}
      >
        <header className={styles.header}>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </header>
        {children}
      </dialog>
    </>
  );
}
