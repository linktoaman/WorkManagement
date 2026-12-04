import { useEffect, useId, useRef } from 'react';

export default function Dialog({ open, title, onClose, initialFocusRef, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const pendingCleanupCloses = useRef(0);

  useEffect(() => {
    if (!open) return undefined;

    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    dialog.showModal();
    const preferredFocus = initialFocusRef?.current;
    const target = dialog.contains(preferredFocus) ? preferredFocus : closeRef.current;
    target.focus();

    return () => {
      if (dialog.open) {
        pendingCleanupCloses.current += 1;
        dialog.close();
      }
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, initialFocusRef]);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  function handleClose(event) {
    if (event.target !== event.currentTarget) return;
    if (pendingCleanupCloses.current > 0) {
      pendingCleanupCloses.current -= 1;
      return;
    }
    if (open && !event.currentTarget.open) onClose();
  }

  return (
    <dialog
      className="dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button className="button" type="button" ref={closeRef} onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  );
}
