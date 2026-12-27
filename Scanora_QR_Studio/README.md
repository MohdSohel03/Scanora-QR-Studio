# Scanora — QR Studio

A browser-based QR Generator, QR Scanner, and QR Clone & Restore tool.

## Run
1. Extract the ZIP.
2. Open the folder in VS Code.
3. Run `index.html` with Live Server (recommended).
4. Internet access is needed for the QR libraries, fonts, and social-logo SVGs.

## Features
- Classic QR generation with hard-edged square modules and square finder patterns.
- Optional social media or custom center logo.
- QR image scanning.
- Recovery attempts using original, inverted, contrast-enhanced, thresholded, and enlarged images.
- Rebuild decoded data as a clean QR code.
- Download PNG at 1200 × 1200 pixels.

## Important: QR density depends on content
The QR code's module pattern and density are determined by its encoded data. A short URL creates a smaller, simpler QR; a long URL or message creates a denser QR. This app cannot make a long payload look exactly like a short-payload reference without changing the encoded content. If you need a less dense QR, use a shorter URL (for example, a URL redirect/short link you control).

## Logo and scanning
The center logo is placed over a small white knockout area so modules do not show through the transparent logo. This improves clarity, but logos can still reduce scan reliability. Test every exported QR with multiple phones before printing.

## Recovery limitation
The recovery feature can only recreate QR data if enough of the original code remains visible to decode. It cannot reconstruct information that is fully missing or severely damaged.

All QR image decoding is performed locally in the browser. Inspect decoded content before opening links.


## QR Clone & Restore icon and responsive update
Replaced the sparkle symbols in the restore navigation, upload prompt, and empty restored-output state with a custom QR/recovery icon treatment. Added responsive safeguards for tablet and mobile widths without changing the existing desktop layout, card order, spacing system, or overall visual design.
