"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, sans-serif", background: "#f4f5f8", color: "#0c1530" }}>
        <div style={{ minHeight: "calc(100vh / 0.9)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 460, width: "100%", background: "#fff", border: "1px solid #dfe2ea", borderTop: "3px solid #ff6922", padding: 32, textAlign: "center" }}>
            <h1 style={{ margin: 0, fontSize: 24 }}>Tattah Cloud hit an error</h1>
            <p style={{ marginTop: 10, fontSize: 14, color: "#5d657a", lineHeight: 1.6 }}>
              An unexpected error occurred while loading the app. Try again, and if it keeps happening email info@tattahtech.com.
            </p>
            <div style={{ marginTop: 20, display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={reset}
                style={{ padding: "10px 16px", border: "1px solid #ff6922", background: "#ff6922", color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14 }}
              >
                Try again
              </button>
              <a href="/" style={{ padding: "10px 16px", border: "1px solid #c9cedb", color: "#0c1530", textDecoration: "none", fontWeight: 700, fontSize: 14 }}>
                Home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
