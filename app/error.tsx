"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ minHeight: "100vh", background: "black", color: "white", padding: 20, fontFamily: "monospace" }}>
      <h2 style={{ color: "#D4AF37" }}>SIM WORTH CRASH</h2>
      <p style={{ color: "#ff6666", wordBreak: "break-word" }}>{error?.message || "Unknown error"}</p>
      <p style={{ color: "#888", fontSize: 12, wordBreak: "break-word" }}>{error?.stack || ""}</p>
      <button onClick={() => reset()} style={{ background: "#D4AF37", color: "black", fontWeight: 900, padding: "12px 20px", borderRadius: 12, border: "none", marginTop: 16 }}>
        TRY AGAIN
      </button>
    </div>
  );
}
