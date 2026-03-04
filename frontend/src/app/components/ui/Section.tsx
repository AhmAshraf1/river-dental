import { ReactNode, CSSProperties } from "react";

interface SectionProps {
  children: ReactNode;
  className?: string;
  id?: string;
  bg?: "white" | "gray" | "green" | "dark";
  style?: CSSProperties;
}

const bgMap: Record<string, CSSProperties> = {
  white: { background: "#ffffff" },
  gray:  { background: "#F9FAFB" },
  green: { background: "#F0FDF4" },
  dark:  { background: "#0F172A", color: "white" },
};

export function Section({ children, className, id, bg = "white", style }: SectionProps) {
  return (
    <section id={id} className={className} style={{ padding: "96px 24px", ...bgMap[bg], ...style }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>{children}</div>
    </section>
  );
}
