/**
 * Plantilla imprimible del gafete.
 *
 * Vive fuera de la modal para que el HTML de impresión no ensucie el
 * componente de React. La tarjeta usa la misma identidad visual del sistema:
 * negro, morado, rosa, degradados y tipografía Inter/Segoe UI.
 */

export type BadgePrintStatus = 'pending' | 'active' | 'lost';

export type BadgePrintData = {
  lang: 'es' | 'en';
  title: string;
  name: string;
  position: string | null;
  department: string | null;
  employeeNumber: string | null;
  employeeCode: string | null;
  status: BadgePrintStatus;
  statusLabel: string;
  subtitle: string;
  credentialLabel: string;
  validNote: string;
  footer: string;
  numberLabel: string;
  codeLabel: string;
  qrUrl: string;
  qrAlt: string;
  generatedDate: string;
  logoUrl: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBadgePrintHtml(data: BadgePrintData): string {
  const safeName = escapeHtml(data.name);
  const safePosition = escapeHtml(data.position ?? '');
  const safeDepartment = escapeHtml(data.department ?? '');
  const safeNumber = escapeHtml(data.employeeNumber ?? '—');
  const safeCode = escapeHtml(data.employeeCode ?? '—');

  return `<!doctype html>
<html lang="${escapeHtml(data.lang)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.title)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html,
    body {
      margin: 0;
      min-height: 100%;
    }

    body {
      background:
        radial-gradient(circle at 16% 8%, rgba(138, 43, 226, 0.12), transparent 35%),
        radial-gradient(circle at 88% 92%, rgba(227, 36, 147, 0.09), transparent 34%),
        #f6f3fa;
      color: #17121e;
      font-family: 'Segoe UI', Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .sheet {
      min-height: 100vh;
      padding: 8mm 0;
      display: grid;
      place-items: center;
    }

    .badge {
      position: relative;
      width: 96mm;
      min-height: 139mm;
      display: flex;
      overflow: hidden;
      border: 2px solid transparent;
      border-radius: 9mm;
      background:
        linear-gradient(152deg, #0d0d13 0%, #121019 48%, #08080c 100%) padding-box,
        linear-gradient(135deg, #321e4e 0%, #6828ad 26%, #8a2be2 50%, #e32493 76%, #fb7682 100%) border-box;
      box-shadow: 0 22px 58px rgba(47, 15, 75, 0.28);
      color: #ffffff;
    }

    .badge::before {
      content: '';
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 14% 0%, rgba(138, 43, 226, 0.42), transparent 40%),
        radial-gradient(circle at 100% 100%, rgba(227, 36, 147, 0.28), transparent 42%),
        radial-gradient(circle at 88% 8%, rgba(251, 118, 130, 0.1), transparent 25%);
      pointer-events: none;
    }

    .badge::after {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        118deg,
        rgba(255, 255, 255, 0.026) 0,
        rgba(255, 255, 255, 0.026) 1px,
        transparent 1px,
        transparent 16px
      );
      opacity: 0.7;
      pointer-events: none;
    }

    .accent {
      position: absolute;
      z-index: 3;
      top: 0;
      left: 0;
      right: 0;
      height: 1.35mm;
      background: linear-gradient(90deg, #6828ad, #8a2be2 38%, #e32493 72%, #fb7682);
    }

    .orbit {
      position: absolute;
      z-index: 0;
      border-radius: 50%;
      border: 1px solid rgba(138, 43, 226, 0.18);
      pointer-events: none;
    }

    .orbit-a {
      width: 58mm;
      height: 58mm;
      right: -31mm;
      top: 23%;
    }

    .orbit-b {
      width: 76mm;
      height: 76mm;
      left: -47mm;
      bottom: -27mm;
      border-color: rgba(227, 36, 147, 0.15);
    }

    .orbit-c {
      width: 37mm;
      height: 37mm;
      right: -18mm;
      bottom: 12%;
      border-color: rgba(251, 118, 130, 0.12);
    }

    .watermark {
      position: absolute;
      right: -17mm;
      bottom: 31mm;
      z-index: 0;
      transform: rotate(-24deg);
      font-size: 21mm;
      font-weight: 900;
      letter-spacing: 0.05em;
      color: rgba(255, 255, 255, 0.026);
      pointer-events: none;
    }

    .content {
      position: relative;
      z-index: 2;
      width: 100%;
      display: flex;
      flex-direction: column;
      padding: 7mm 7mm 5.5mm;
    }

    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 5mm;
    }

    .brandRow {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 2.6mm;
    }

    .logo {
      width: 10mm;
      height: 10mm;
      flex: none;
      object-fit: contain;
      border-radius: 2.6mm;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: #050505;
    }

    .brand {
      font-size: 4.7mm;
      font-weight: 900;
      letter-spacing: 0.15em;
      line-height: 1;
      background: linear-gradient(90deg, #9b57ef, #e32493 70%, #fb7682);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      -webkit-text-fill-color: transparent;
    }

    .tagline {
      margin-top: 1.2mm;
      font-size: 1.8mm;
      font-weight: 700;
      letter-spacing: 0.17em;
      text-transform: uppercase;
      color: #8e839d;
      white-space: nowrap;
    }

    .status {
      display: inline-flex;
      align-items: center;
      gap: 1.3mm;
      flex: none;
      padding: 1.2mm 2.2mm;
      border-radius: 999px;
      border: 1px solid rgba(255, 184, 101, 0.24);
      background: rgba(255, 184, 101, 0.1);
      color: #ffb865;
      font-size: 1.65mm;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .status[data-status='active'] {
      border-color: rgba(61, 220, 151, 0.26);
      background: rgba(61, 220, 151, 0.1);
      color: #3ddc97;
    }

    .status[data-status='lost'] {
      border-color: rgba(255, 92, 122, 0.26);
      background: rgba(255, 92, 122, 0.1);
      color: #ff5c7a;
    }

    .statusDot {
      width: 1.55mm;
      height: 1.55mm;
      border-radius: 50%;
      background: currentColor;
      box-shadow: 0 0 0 1mm rgba(255, 255, 255, 0.035);
    }

    .main {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 6mm;
    }

    .qrShell {
      width: 64mm;
      height: 64mm;
      padding: 1.1mm;
      border-radius: 6mm;
      background: linear-gradient(135deg, #8a2be2 0%, #e32493 58%, #fb7682 100%);
      box-shadow:
        0 5mm 12mm rgba(0, 0, 0, 0.38),
        0 0 0 1px rgba(255, 255, 255, 0.08);
    }

    .qrFrame {
      width: 100%;
      height: 100%;
      padding: 3.7mm;
      border-radius: 5mm;
      background: #ffffff;
    }

    .qrFrame img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      border-radius: 1mm;
    }

    .credentialLabel {
      margin-top: 5mm;
      text-align: center;
      font-size: 1.8mm;
      font-weight: 800;
      letter-spacing: 0.19em;
      text-transform: uppercase;
      color: #b7a6cb;
    }

    .name {
      margin: 1.5mm 0 0;
      max-width: 82mm;
      text-align: center;
      font-size: 5.4mm;
      font-weight: 800;
      line-height: 1.12;
      letter-spacing: -0.025em;
      color: #ffffff;
    }

    .role {
      margin-top: 1.8mm;
      max-width: 80mm;
      text-align: center;
      font-size: 2.8mm;
      font-weight: 650;
      line-height: 1.35;
      color: #ddd1e9;
    }

    .department {
      margin-top: 1mm;
      text-align: center;
      font-size: 2mm;
      font-weight: 700;
      letter-spacing: 0.11em;
      text-transform: uppercase;
      color: #8f839d;
    }

    .metaGrid {
      width: 100%;
      margin-top: 4.2mm;
      display: grid;
      grid-template-columns: 1fr 1.25fr;
      gap: 2mm;
    }

    .metaCard {
      min-width: 0;
      padding: 2.5mm 2.7mm;
      border-radius: 3.3mm;
      border: 1px solid rgba(255, 255, 255, 0.075);
      background:
        linear-gradient(145deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.018));
    }

    .metaLabel {
      display: block;
      font-size: 1.6mm;
      font-weight: 750;
      letter-spacing: 0.13em;
      text-transform: uppercase;
      color: #8f839d;
    }

    .metaValue {
      display: block;
      margin-top: 1mm;
      font-size: 2.6mm;
      font-weight: 750;
      color: #ffffff;
      overflow-wrap: anywhere;
    }

    .metaCode {
      font-family: 'Courier New', monospace;
      font-size: 1.95mm;
      letter-spacing: 0.01em;
      line-height: 1.35;
      color: #c7a9e9;
      word-break: break-all;
    }

    .footer {
      margin-top: 4.5mm;
    }

    .footerRule {
      height: 0.7mm;
      border-radius: 999px;
      background: linear-gradient(90deg, #6828ad, #8a2be2 42%, #e32493 76%, transparent);
    }

    .footerRow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 3mm;
      margin-top: 2.4mm;
      font-size: 1.6mm;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #83778f;
    }

    .footerRow span:last-child {
      text-align: right;
      white-space: nowrap;
    }

    .footerBrand {
      margin-top: 2mm;
      font-size: 1.5mm;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #5e5569;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <article class="badge">
      <div class="accent"></div>
      <span class="orbit orbit-a"></span>
      <span class="orbit orbit-b"></span>
      <span class="orbit orbit-c"></span>
      <span class="watermark">CHANGING</span>

      <div class="content">
        <header class="head">
          <div class="brandRow">
            <img class="logo" src="${escapeHtml(data.logoUrl)}" alt="" />
            <div>
              <div class="brand">CHANGING</div>
              <div class="tagline">${escapeHtml(data.subtitle)}</div>
            </div>
          </div>

          <div class="status" data-status="${escapeHtml(data.status)}">
            <span class="statusDot"></span>
            ${escapeHtml(data.statusLabel)}
          </div>
        </header>

        <main class="main">
          <div class="qrShell">
            <div class="qrFrame">
              <img src="${escapeHtml(data.qrUrl)}" alt="${escapeHtml(data.qrAlt)}" />
            </div>
          </div>

          <div class="credentialLabel">${escapeHtml(data.credentialLabel)}</div>
          <h1 class="name">${safeName}</h1>
          <div class="role">${safePosition}</div>
          <div class="department">${safeDepartment}</div>

          <div class="metaGrid">
            <div class="metaCard">
              <span class="metaLabel">${escapeHtml(data.numberLabel)}</span>
              <strong class="metaValue">${safeNumber}</strong>
            </div>
            <div class="metaCard">
              <span class="metaLabel">${escapeHtml(data.codeLabel)}</span>
              <strong class="metaValue metaCode">${safeCode}</strong>
            </div>
          </div>
        </main>

        <footer class="footer">
          <div class="footerRule"></div>
          <div class="footerRow">
            <span>${escapeHtml(data.validNote)}</span>
            <span>${escapeHtml(data.generatedDate)}</span>
          </div>
          <div class="footerBrand">${escapeHtml(data.footer)}</div>
        </footer>
      </div>
    </article>
  </div>

  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 350);
    });
  </script>
</body>
</html>`;
}
