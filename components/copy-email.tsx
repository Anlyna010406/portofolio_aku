"use client";

import { useState } from "react";
import { EMAIL } from "@/lib/site";

export function CopyEmail() {
  const [status, setStatus] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setStatus("Alamat email tersalin.");
    } catch {
      setStatus(`Belum bisa menyalin otomatis. Salin manual: ${EMAIL}`);
    }
  };

  return (
    <div className="copy-email">
      <button type="button" className="button button-light" onClick={copy}>
        Salin alamat email
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
