import React, { useEffect, useRef, useState } from "react";
import { CreateModal } from "../Catalogues/catalogueStyle";

/* Asks for the name of something new (a note, a folder, a prompt).
   The app's own window instead of the browser's prompt(), which the
   desktop app (Electron) doesn't have: there it throws instead of asking.
   Enter makes it, Esc or cancel closes it. */
function NameModal({ title, saveLabel = "Create", onConfirm, onClose }) {
  const [name, setName] = useState("");
  const input = useRef(null);
  const trimmed = name.trim();

  useEffect(() => {
    input.current?.focus();
  }, []);

  const confirm = () => {
    if (trimmed) onConfirm(trimmed);
  };

  return (
    <CreateModal open title={title} onClose={onClose} onSave={confirm} saveDisabled={!trimmed} saveLabel={saveLabel} width="max-w-md">
      <input
        ref={input}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            confirm();
          }
        }}
        placeholder="Name"
        className="w-full rounded-none border-0 border-b border-solid border-ink bg-transparent px-0 font-body text-base text-ink outline-none placeholder:italic placeholder:text-ink-faint focus:ring-0"
      />
    </CreateModal>
  );
}

export default NameModal;
