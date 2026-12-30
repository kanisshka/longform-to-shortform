"use client";

import { CloseIcon } from "@/components/icons";
import styles from "./ClipViewer.module.css";
import { useModal } from "./useModal";

/*
  One short on the whole screen: in the middle, as tall as fits, with black at the sides. `children` is the short itself (ClipTile
  draws it, with the same icons as on its card). It is a native <dialog>, so Escape closes it and the keyboard stays inside it;
  a click on the black closes it too.
*/
export default function ClipViewer({ label, onClose, children }) {
  const dialogRef = useModal();
  return (
    <dialog
      ref={dialogRef}
      className={styles.viewer}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()}
    >
      {children}
      <button type="button" className={styles.close} onClick={() => dialogRef.current.close()} aria-label="Close">
        <CloseIcon size={22} />
      </button>
    </dialog>
  );
}
