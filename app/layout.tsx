import type { ReactNode } from "react";
import "../src/styles.css";

// MathJax is stored locally in the project (public/mathjax,
// copied from the mathjax npm package at build time), never CDN.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>Math</title>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.MathJax = { output: { scale: 0.88, linebreaks: { automatic: true } }, chtml: { linebreaks: { automatic: true } }, tex: { inlineMath: [["\\\\(", "\\\\)"]] } };`,
          }}
        />
        <script async src="mathjax/tex-chtml.js" />
      </head>
      <body>{children}</body>
    </html>
  );
}
