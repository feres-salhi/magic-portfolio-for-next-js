"use client";

import { useState } from "react";

export function CopyEmail({ email }: { email: string }) {
  const [status, setStatus] = useState("");
  return (
    <>
      <button
        type="button"
        className="copy"
        onClick={() =>
          navigator.clipboard.writeText(email).then(
            () => setStatus("Copied."),
            () => setStatus("Copy failed. The address is written above."),
          )
        }
      >
        Copy address
      </button>
      <span role="status" className="status">
        {status}
      </span>
    </>
  );
}
