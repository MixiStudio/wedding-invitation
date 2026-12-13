import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { burgundy: "#3B0712", cream: "#F5EFE6", gold: "#C59F4E", ink: "#3B0C15" }, fontFamily: { script: ["var(--font-script)"], serif: ["var(--font-serif)"], sans: ["var(--font-sans)"] } } }, plugins: [] };
export default config;