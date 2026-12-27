"use strict";

/* Scanora — classic QR Generator, Scanner and Clone & Restore.
   QR images are processed locally in the browser. */

const QR_SIZE = 1200;
const MAX_FILE_SIZE = 12 * 1024 * 1024;
const LOGO_FRACTION = 0.16;

const $ = (id) => document.getElementById(id);
const tabs = document.querySelectorAll(".nav-tab");
const panels = document.querySelectorAll(".tool-panel");

let logoDataUrl = null;
let currentQrText = "";
let currentQrCanvas = null;
let restoredQrText = "";
let restoredQrCanvas = null;
let activeGeneration = 0;

const socialIcons = {
  instagram: ["Instagram", "https://cdn.simpleicons.org/instagram/E4405F"],
  facebook: ["Facebook", "https://cdn.simpleicons.org/facebook/1877F2"],
  whatsapp: ["WhatsApp", "https://cdn.simpleicons.org/whatsapp/25D366"],
  tiktok: ["TikTok", "https://cdn.simpleicons.org/tiktok/000000"],
  youtube: ["YouTube", "https://cdn.simpleicons.org/youtube/FF0000"],
  linkedin: ["LinkedIn", "https://cdn.simpleicons.org/linkedin/0A66C2"],
  twitter: ["X", "https://cdn.simpleicons.org/x/000000"],
  telegram: ["Telegram", "https://cdn.simpleicons.org/telegram/26A5E4"]
};

function setTab(name) {
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
  panels.forEach((panel) => panel.classList.toggle("active", panel.id === `panel-${name}`));
  const labels = {
    generator: ["CREATE", "QR Generator"],
    scanner: ["SCAN", "QR Scanner"],
    restore: ["RESTORE", "QR Clone & Restore"]
  };
  $("pageEyebrow").textContent = labels[name][0];
  $("pageTitle").textContent = labels[name][1];
}
tabs.forEach((tab) => tab.addEventListener("click", () => setTab(tab.dataset.tab)));

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image."));
    img.src = src;
  });
}

function checkImageFile(file, max = MAX_FILE_SIZE) {
  if (!file) throw new Error("Please choose an image.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Please use a PNG, JPG or WebP image.");
  }
  if (file.size > max) throw new Error(`Image must be smaller than ${Math.round(max / 1024 / 1024)} MB.`);
}

function setLogoPreview(dataUrl, name) {
  logoDataUrl = dataUrl;
  $("logoThumb").src = dataUrl;
  $("logoLabel").textContent = name;
  $("logoSelected").hidden = false;
}

async function loadSocialLogo(key) {
  const [name, url] = socialIcons[key];
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${name} logo.`);
  const svg = await response.text();
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await loadImage(dataUrl);
  return { name, dataUrl };
}

$("logoSelect").addEventListener("change", async () => {
  const value = $("logoSelect").value;
  logoDataUrl = null;
  $("logoSelected").hidden = true;
  $("customLogoWrap").hidden = value !== "custom";

  if (value === "none" || value === "custom") {
    if (currentQrText) generateQr();
    return;
  }
  try {
    const { name, dataUrl } = await loadSocialLogo(value);
    setLogoPreview(dataUrl, name);
    if (currentQrText) generateQr();
  } catch (error) {
    $("logoSelect").value = "none";
    $("generatorStatus").textContent = `${error.message} Check your internet connection.`;
  }
});

$("logoFile").addEventListener("change", async () => {
  const file = $("logoFile").files[0];
  if (!file) return;
  try {
    checkImageFile(file, 5 * 1024 * 1024);
    const dataUrl = await fileToDataUrl(file);
    await loadImage(dataUrl);
    setLogoPreview(dataUrl, file.name);
    if (currentQrText) generateQr();
  } catch (error) {
    $("generatorStatus").textContent = error.message;
    $("logoFile").value = "";
  }
});

$("clearLogo").addEventListener("click", () => {
  logoDataUrl = null;
  $("logoFile").value = "";
  $("logoSelect").value = "none";
  $("logoSelected").hidden = true;
  $("customLogoWrap").hidden = true;
  if (currentQrText) generateQr();
});

/*
 * Draws a true classic QR: hard square modules, square finder patterns,
 * no gradients, no rounded dots and no decorative styling.
 * QR density/version is selected automatically from the encoded data length.
 */
async function createClassicQrCanvas(value, logoUrl = null, errorLevel = "H") {
  if (typeof qrcode !== "function") {
    throw new Error("QR generator library did not load. Check your internet connection and refresh.");
  }

  const qr = qrcode(0, errorLevel);
  qr.addData(value, "Byte");
  qr.make();

  const count = qr.getModuleCount();
  const quietZone = 4;
  const totalModules = count + quietZone * 2;
  const scale = Math.floor(QR_SIZE / totalModules);
  const actualSize = scale * totalModules;
  const offset = Math.floor((QR_SIZE - actualSize) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = QR_SIZE;
  canvas.height = QR_SIZE;
  const ctx = canvas.getContext("2d", { alpha: false });

  // White paper background and pure black square QR modules.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, QR_SIZE, QR_SIZE);
  ctx.fillStyle = "#000000";

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) {
        const x = offset + (col + quietZone) * scale;
        const y = offset + (row + quietZone) * scale;
        ctx.fillRect(x, y, scale, scale);
      }
    }
  }

  if (logoUrl) {
    const logo = await loadImage(logoUrl);
    const logoSize = Math.floor(actualSize * LOGO_FRACTION);
    const x = Math.floor((QR_SIZE - logoSize) / 2);
    const y = Math.floor((QR_SIZE - logoSize) / 2);

    // Knock out only the small center area. The logo itself stays transparent,
    // so there is no visible card or image background around the brand mark.
    const clearPadding = Math.max(5, Math.round(scale * 0.7));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - clearPadding, y - clearPadding,
                 logoSize + clearPadding * 2, logoSize + clearPadding * 2);

    const inset = Math.round(logoSize * 0.07);
    ctx.drawImage(logo, x + inset, y + inset,
                  logoSize - inset * 2, logoSize - inset * 2);
  }

  return canvas;
}

async function generateQr() {
  const value = $("qrText").value.trim();
  if (!value) {
    $("generatorStatus").textContent = "Enter a URL or text before generating.";
    $("qrText").focus();
    return;
  }

  const requestId = ++activeGeneration;
  currentQrText = value;
  $("generatorStatus").textContent = "Generating a clean square QR code…";
  $("generateBtn").disabled = true;

  try {
    const canvas = await createClassicQrCanvas(value, logoDataUrl, "H");
    if (requestId !== activeGeneration) return;

    currentQrCanvas = canvas;
    $("qrOutput").replaceChildren(canvas);
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    canvas.style.display = "block";

    const qr = qrcode(0, "H");
    qr.addData(value, "Byte");
    qr.make();
    $("generatorStatus").textContent =
      `Generated with ${qr.getModuleCount()} × ${qr.getModuleCount()} modules. Scan-test before printing.`;
    $("downloadQrBtn").disabled = false;
  } catch (error) {
    console.error(error);
    $("generatorStatus").textContent = error.message || "Could not generate this QR. Try shorter content.";
    $("downloadQrBtn").disabled = true;
  } finally {
    $("generateBtn").disabled = false;
  }
}

$("generateBtn").addEventListener("click", generateQr);
$("qrText").addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") generateQr();
});

function downloadCanvas(canvas, filename) {
  if (!canvas) throw new Error("Generate a QR code first.");
  canvas.toBlob((blob) => {
    if (!blob) {
      $("generatorStatus").textContent = "PNG export failed. Please try again.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, "image/png");
}

$("downloadQrBtn").addEventListener("click", () => {
  try {
    downloadCanvas(currentQrCanvas, "scanora-qr-code.png");
  } catch (error) {
    $("generatorStatus").textContent = error.message;
  }
});

// ---------- QR IMAGE DECODING / ENHANCEMENT ----------
function cloneImageData(source) {
  return new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
}

function invertImageData(source) {
  const out = cloneImageData(source);
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = 255 - out.data[i];
    out.data[i + 1] = 255 - out.data[i + 1];
    out.data[i + 2] = 255 - out.data[i + 2];
  }
  return out;
}

function contrastImageData(source, factor) {
  const out = cloneImageData(source);
  for (let i = 0; i < out.data.length; i += 4) {
    const gray = 0.299 * source.data[i] + 0.587 * source.data[i + 1] + 0.114 * source.data[i + 2];
    const value = Math.max(0, Math.min(255, (gray - 128) * factor + 128));
    out.data[i] = out.data[i + 1] = out.data[i + 2] = value;
  }
  return out;
}

function thresholdImageData(source, threshold) {
  const out = cloneImageData(source);
  for (let i = 0; i < out.data.length; i += 4) {
    const gray = 0.299 * source.data[i] + 0.587 * source.data[i + 1] + 0.114 * source.data[i + 2];
    const value = gray < threshold ? 0 : 255;
    out.data[i] = out.data[i + 1] = out.data[i + 2] = value;
  }
  return out;
}

async function decodeImageFile(file, statusElement) {
  checkImageFile(file);
  if (typeof jsQR === "undefined") throw new Error("QR decoder library did not load. Refresh and try again.");

  statusElement.textContent = "Loading image…";
  statusElement.className = "message";

  const dataUrl = await fileToDataUrl(file);
  const img = await loadImage(dataUrl);
  const maxDimension = 2200;
  const factor = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * factor));
  const height = Math.max(1, Math.round(img.naturalHeight * factor));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, width, height);
  const original = ctx.getImageData(0, 0, width, height);

  const attempts = [
    { name: "original image", data: original },
    { name: "inverted image", data: invertImageData(original) },
    { name: "contrast-enhanced image", data: contrastImageData(original, 1.6) },
    { name: "strong black-and-white threshold", data: thresholdImageData(original, 150) },
    { name: "soft black-and-white threshold", data: thresholdImageData(original, 185) }
  ];

  for (let i = 0; i < attempts.length; i++) {
    statusElement.textContent = `Trying ${attempts[i].name} (${i + 1}/${attempts.length})…`;
    const result = jsQR(attempts[i].data.data, width, height, { inversionAttempts: "attemptBoth" });
    if (result && result.data) {
      statusElement.textContent = `QR data recovered from ${attempts[i].name}.`;
      statusElement.className = "message success";
      return { data: result.data, method: attempts[i].name };
    }
  }

  const enlarged = document.createElement("canvas");
  enlarged.width = width * 2;
  enlarged.height = height * 2;
  const ectx = enlarged.getContext("2d", { willReadFrequently: true });
  ectx.imageSmoothingEnabled = false;
  ectx.drawImage(canvas, 0, 0, enlarged.width, enlarged.height);
  const pixels = ectx.getImageData(0, 0, enlarged.width, enlarged.height);
  const result = jsQR(pixels.data, enlarged.width, enlarged.height, { inversionAttempts: "attemptBoth" });

  if (result && result.data) {
    statusElement.textContent = "QR data recovered after enlarging the source image.";
    statusElement.className = "message success";
    return { data: result.data, method: "enlarged image" };
  }

  throw new Error("Could not decode this image. Try a sharper, larger, front-facing image with the full QR code visible.");
}

// ---------- SCANNER ----------
$("scanFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const result = await decodeImageFile(file, $("scanStatus"));
    $("decodedText").value = result.data;
    $("scanResult").hidden = true;
    $("scanDecoded").hidden = false;
    $("scanStatus").textContent = "QR code decoded. Review the content before opening any link.";
    $("scanStatus").className = "message success";
  } catch (error) {
    $("scanStatus").textContent = error.message;
    $("scanStatus").className = "message error";
  } finally {
    event.target.value = "";
  }
});

$("copyDecoded").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("decodedText").value);
    $("scanStatus").textContent = "Decoded content copied to clipboard.";
    $("scanStatus").className = "message success";
  } catch {
    $("decodedText").select();
    document.execCommand("copy");
  }
});

$("sendToGenerator").addEventListener("click", () => {
  $("qrText").value = $("decodedText").value;
  setTab("generator");
  generateQr();
});

// ---------- CLONE & RESTORE ----------
$("restoreFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const status = $("restoreStatus");
  $("downloadRestoredBtn").disabled = true;
  $("restoreToGenerator").disabled = true;
  $("restoreOutput").innerHTML =
    '<div class="result-empty"><span>◌</span><b>Analyzing image…</b><p>Trying original and enhanced versions.</p></div>';

  try {
    const result = await decodeImageFile(file, status);
    restoredQrText = result.data;
    restoredQrCanvas = await createClassicQrCanvas(restoredQrText, null, "H");

    const wrap = document.createElement("div");
    wrap.className = "qr-output";
    wrap.style.width = "min(100%, 320px)";
    restoredQrCanvas.style.width = "100%";
    restoredQrCanvas.style.height = "auto";
    restoredQrCanvas.style.display = "block";
    wrap.appendChild(restoredQrCanvas);
    $("restoreOutput").replaceChildren(wrap);

    status.textContent = `Recovered using ${result.method}. Recreated as a clean, square QR code.`;
    status.className = "message success";
    $("downloadRestoredBtn").disabled = false;
    $("restoreToGenerator").disabled = false;
  } catch (error) {
    status.textContent = error.message;
    status.className = "message error";
    $("restoreOutput").innerHTML =
      '<div class="result-empty"><span>!</span><b>Could not restore this QR</b><p>More of the original QR pattern needs to remain visible.</p></div>';
  } finally {
    event.target.value = "";
  }
});

$("downloadRestoredBtn").addEventListener("click", () => {
  try {
    downloadCanvas(restoredQrCanvas, "scanora-restored-qr.png");
  } catch (error) {
    $("restoreStatus").textContent = error.message;
    $("restoreStatus").className = "message error";
  }
});

$("restoreToGenerator").addEventListener("click", () => {
  if (!restoredQrText) return;
  $("qrText").value = restoredQrText;
  setTab("generator");
  generateQr();
});

// ---------- DRAG AND DROP ----------
function enableDropZone(zoneId, inputId) {
  const zone = $(zoneId);
  const input = $(inputId);

  ["dragenter", "dragover"].forEach((type) => zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.add("dragover");
  }));
  ["dragleave", "drop"].forEach((type) => zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.remove("dragover");
  }));
  zone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
enableDropZone("scanDrop", "scanFile");
enableDropZone("restoreDrop", "restoreFile");
