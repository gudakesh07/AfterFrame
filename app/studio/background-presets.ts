export const SOLID_SWATCHES = [
  { name: "Slate", hex: "#dce4ed" },
  { name: "Sage", hex: "#cad8cc" },
  { name: "Peach", hex: "#efd7c0" },
  { name: "Cream", hex: "#f3eadb" },
  { name: "Ivory", hex: "#faf7f2" },
  { name: "Muted rose", hex: "#e8d2d5" },
  { name: "Charcoal", hex: "#252c36" },
] as const;

export const GRADIENT_PRESETS = [
  { name: "Soft Slate", a: "#e4ebf2", b: "#cfd9e5", angle: 135 },
  { name: "Warm Peach", a: "#f6e5d5", b: "#e6c3a8", angle: 135 },
  { name: "Forest Mist", a: "#dce6dc", b: "#b9cbbd", angle: 145 },
  { name: "Sunset Dusk", a: "#3e4866", b: "#c88a78", angle: 150 },
  { name: "Charcoal", a: "#2e343d", b: "#1c2026", angle: 135 },
] as const;

export const CURATED_ARTWORK = [
  { id: "horizon", name: "Horizon", src: "/images/horizon.webp", previewSrc: "/images/horizon-preview.webp" },
  { id: "forest", name: "Golden Forest", src: "/images/forest-4k.webp", previewSrc: "/images/forest-preview.webp" },
  { id: "sunset", name: "Warm Sunset", src: "/images/hero-sunset.webp", previewSrc: "/images/hero-sunset.webp" },
] as const;
