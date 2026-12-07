const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });

  const assetsDir = path.join(__dirname, 'assets');
  if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

  const result = await win.webContents.executeJavaScript(`
    (() => {
      // 1. Generate 256x256 App Icon
      const cApp = document.createElement('canvas');
      cApp.width = 256;
      cApp.height = 256;
      const ctx = cApp.getContext('2d');

      // Rounded background tile
      const r = 48;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(256 - r, 0);
      ctx.quadraticCurveTo(256, 0, 256, r);
      ctx.lineTo(256, 256 - r);
      ctx.quadraticCurveTo(256, 256, 256 - r, 256);
      ctx.lineTo(r, 256);
      ctx.quadraticCurveTo(0, 256, 0, 256 - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();

      // Slate gradient background
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#2a3449');
      grad.addColorStop(1, '#151b27');
      ctx.fillStyle = grad;
      ctx.fill();

      // Border highlight
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3d4c6b';
      ctx.stroke();

      // Inner keyboard key shape
      const kx = 36, ky = 36, kw = 184, kh = 184, kr = 28;
      ctx.beginPath();
      ctx.moveTo(kx + kr, ky);
      ctx.lineTo(kx + kw - kr, ky);
      ctx.quadraticCurveTo(kx + kw, ky, kx + kw, ky + kr);
      ctx.lineTo(kx + kw, ky + kh - kr);
      ctx.quadraticCurveTo(kx + kw, ky + kh, kx + kw - kr, ky + kh);
      ctx.lineTo(kx + kr, ky + kh);
      ctx.quadraticCurveTo(kx, ky + kh, kx, ky + kh - kr);
      ctx.lineTo(kx, ky + kr);
      ctx.quadraticCurveTo(kx, ky, kx + kr, ky);
      ctx.closePath();
      ctx.fillStyle = '#222a3a';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f0b84a';
      ctx.stroke();

      // Bold 'T' monogram with cursor/flow arrow
      ctx.fillStyle = '#f0b84a';
      ctx.font = 'bold 106px system-ui, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('T', 128, 122);

      // Caret / typing dot bar below T
      ctx.fillStyle = '#e4e8f1';
      ctx.fillRect(80, 178, 96, 10);

      const appData = cApp.toDataURL('image/png').split(',')[1];

      // 2. Generate 32x32 Tray Icon (High contrast, crisp for Windows taskbar)
      const cTray = document.createElement('canvas');
      cTray.width = 32;
      cTray.height = 32;
      const tCtx = cTray.getContext('2d');

      // Keycap outline
      tCtx.fillStyle = '#f0b84a';
      tCtx.beginPath();
      tCtx.roundRect ? tCtx.roundRect(3, 3, 26, 26, 6) : tCtx.rect(3, 3, 26, 26);
      tCtx.fill();

      // Dark 'T' inside
      tCtx.fillStyle = '#1b2230';
      tCtx.font = 'bold 18px "Segoe UI", sans-serif';
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';
      tCtx.fillText('T', 16, 15);

      // Tiny cursor dot
      tCtx.fillStyle = '#1b2230';
      tCtx.fillRect(10, 23, 12, 2.5);

      const trayData = cTray.toDataURL('image/png').split(',')[1];

      return { appData, trayData };
    })()
  `);

  fs.writeFileSync(path.join(assetsDir, 'icon.png'), Buffer.from(result.appData, 'base64'));
  fs.writeFileSync(path.join(assetsDir, 'tray.png'), Buffer.from(result.trayData, 'base64'));
  console.log('Icons generated successfully.');
  app.exit(0);
});
