import React from "react";

/** Renders inline text supporting **bold** markers. */
export function RichInline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        const match = part.match(/^\*\*(.+)\*\*$/);
        if (match) return <strong key={index}>{match[1]}</strong>;
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </>
  );
}
