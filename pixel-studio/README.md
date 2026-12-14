# Pixel Studio

Pixel Studio is a browser-based pixel art editor built with React, TypeScript, Tailwind CSS, and HTML Canvas.

## Run locally

With Node.js 22 installed, run:

```powershell
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` for a production build in `dist/` or `npm run preview` to serve that build locally.

## Projects

Projects and the custom palette are stored in the browser at the editor's URL. Export a PNG to keep a portable copy. Imported PNGs create separate projects. Images are centered and fit into the smallest supported square, or scaled down to fit 128 × 128. Resizing a canvas centers the existing pixels and crops anything outside the new bounds. Undo restores both the previous dimensions and artwork.

Click Help in the editor to see available shortcuts.
