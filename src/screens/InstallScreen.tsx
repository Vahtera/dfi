import React from "react";

interface InstallScreenProps {
  lines: string[];
}

export function InstallScreen({ lines }: InstallScreenProps) {
  return (
    <box style={{ flexDirection: "column", height: "100%", padding: 1 }}>
      <text fg="cyan">
        <b>Installing...</b>
      </text>
      <text fg="gray">
        Press Ctrl+C to cancel.
      </text>
      <box
        style={{
          flexDirection: "column",
          flexGrow: 1,
          border: true,
          borderColor: "gray",
          marginTop: 1,
          shouldFill: true,
        }}>
        <scrollbox style={{ shouldFill: true }}>
          {lines.map((line, i) => (
            <text key={i} fg="white">
              {line}
            </text>
          ))}
          {lines.length === 0 && <text fg="gray">(no output yet)</text>}
        </scrollbox>
      </box>
    </box>
  );
}
