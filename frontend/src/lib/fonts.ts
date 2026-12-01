import localFont from "next/font/local";

// Inter and Source Serif 4 are bundled from PSF's existing licensed assets.
export const serif = localFont({
  src: "../../public/brand/fonts/source-serif-4-latin-variable-8e38e3fbd74d.woff2",
  weight: "200 900",
  variable: "--font-psf-serif",
  display: "swap",
  preload: false,
});
export const sans = localFont({
  src: "../../public/brand/fonts/inter-latin-variable-c940764593d0.woff2",
  weight: "100 900",
  variable: "--font-psf-sans",
  display: "swap",
  preload: false,
});
export const fontVariables = `${serif.variable} ${sans.variable}`;
