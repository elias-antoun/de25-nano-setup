const { test, expect } = require('@playwright/test');

const FIGURES = {
  'board.jpg': [1363, 927],
  'status-leds.jpg': [797, 598],
  'installer.png': [1492, 1013],
  'msel.jpg': [748, 831],
  'connect.jpg': [1600, 582],
  'device-manager.jpg': [966, 543],
  'system-builder.png': [791, 558],
  'prog-1-window.png': [1073, 799],
  'prog-2-hardware-setup.jpg': [1203, 877],
  'prog-3-auto-detect.jpg': [1204, 873],
  'prog-4-detected.jpg': [1019, 951],
  'prog-5-select-sof.jpg': [1517, 876],
  'prog-6-start.jpg': [1165, 876],
  'prog-7-done.jpg': [1268, 953],
  'sd-card.jpg': [593, 791],
  'serial-ports.jpg': [828, 732],
  'putty.png': [676, 655],
  'linux-login.jpg': [1086, 621],
  'logo-terasic.png': [134, 48],
  'logo-altera.png': [165, 68],
};

for (const [file, size] of Object.entries(FIGURES)) {
  test(`img/${file} is a ${size[0]}x${size[1]} image`, async ({ page }) => {
    await page.goto('/');
    const got = await page.evaluate((src) => new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve([im.naturalWidth, im.naturalHeight]);
      im.onerror = () => reject(new Error('failed to load ' + src));
      im.src = src;
    }), 'img/' + file);
    expect(got).toEqual(size);
  });
}
