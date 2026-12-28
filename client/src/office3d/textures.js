import * as THREE from 'three';

// Procedural oak wood plank floor texture (seamless tiled, richer warmth & bevel seams)
export function createOakFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c49d72';
  ctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;
  const tones = ['#c8a176', '#be9569', '#cfa97f', '#b58b5e', '#cca478', '#c2996d'];

  for (let r = 0; r < plankRows; r++) {
    const y = r * plankH;
    const offset = (r % 2) * 128 + ((r * 37) % 64);
    for (let x = -256; x < 768; x += 256) {
      const tone = tones[(r * 3 + Math.abs(Math.floor(x / 256))) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x + offset, y, 255, plankH - 1.5);

      // Subtle glossy plank highlight strip
      const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
      grad.addColorStop(0, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + offset, y, 255, plankH - 1.5);

      // Wood grain fibers
      ctx.strokeStyle = 'rgba(78, 48, 22, 0.13)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 11; g++) {
        const gy = y + 4 + ((g * 6 + r * 3) % (plankH - 8));
        ctx.beginPath();
        ctx.moveTo(x + offset, gy);
        ctx.bezierCurveTo(
          x + offset + 85,
          gy + (g % 2 === 0 ? 1 : -1) * 2.8,
          x + offset + 170,
          gy - (g % 2 === 0 ? 1 : -1) * 2.2,
          x + offset + 255,
          gy
        );
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(62, 36, 16, 0.32)';
      ctx.fillRect(x + offset + 254, y, 2, plankH);
    }
    ctx.fillStyle = 'rgba(62, 36, 16, 0.28)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Architectural vertical walnut wood slat wall panel texture
export function createWoodSlatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Acoustic dark felt backing
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 512);

  const slatW = 24;
  const gap = 8;
  for (let x = 0; x < 512; x += slatW + gap) {
    const shade = 92 + ((x * 7) % 20);
    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, `rgb(${shade - 22}, ${Math.floor((shade - 22) * 0.68)}, ${Math.floor((shade - 22) * 0.44)})`);
    grad.addColorStop(0.5, `rgb(${shade + 14}, ${Math.floor((shade + 14) * 0.7)}, ${Math.floor((shade + 14) * 0.45)})`);
    grad.addColorStop(1, `rgb(${shade - 28}, ${Math.floor((shade - 28) * 0.66)}, ${Math.floor((shade - 28) * 0.4)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft daylight / golden sunset / night skyline view outside panoramic windows
export function createCityWindowTexture(skyMode = 'day') {
  const mode = typeof skyMode === 'boolean' ? (skyMode ? 'night' : 'day') : skyMode;
  const isDark = mode === 'night';
  const isSunset = mode === 'sunset';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  if (isDark) {
    sky.addColorStop(0, '#020617');
    sky.addColorStop(0.65, '#0f172a');
    sky.addColorStop(1, '#1e3a5f');
  } else if (isSunset) {
    sky.addColorStop(0, '#312e81');
    sky.addColorStop(0.45, '#ea580c');
    sky.addColorStop(0.8, '#fb923c');
    sky.addColorStop(1, '#fef08a');
  } else {
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#f0f9ff');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 384);

  // Soft sun/moon glow
  const gx = isDark ? 400 : isSunset ? 256 : 120;
  const gy = isDark ? 72 : isSunset ? 210 : 85;
  const glow = ctx.createRadialGradient(gx, gy, 8, gx, gy, 120);
  glow.addColorStop(0, isDark ? 'rgba(226,232,240,0.85)' : isSunset ? 'rgba(254,240,138,0.95)' : 'rgba(255,251,235,0.95)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 320);

  // Distant modern glass office skyline silhouettes
  const buildings = [
    [10, 190, 58, 194],
    [62, 140, 72, 244],
    [130, 210, 54, 174],
    [180, 120, 68, 264],
    [244, 175, 62, 209],
    [300, 95, 76, 289],
    [372, 160, 66, 224],
    [432, 130, 74, 254],
  ];
  buildings.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = isDark ? '#0f172a' : isSunset ? '#3b2434' : idx % 2 === 0 ? '#7fa8c9' : '#6492b8';
    ctx.fillRect(x, y, w, h);
    for (let wy = y + 12; wy < 370; wy += 16) {
      for (let wx = x + 8; wx < x + w - 10; wx += 12) {
        if ((wx * 7 + wy * 3 + idx) % 5 === 0) {
          ctx.fillStyle = isDark
            ? 'rgba(251, 191, 36, 0.78)'
            : isSunset
            ? 'rgba(253, 224, 71, 0.65)'
            : 'rgba(255, 255, 255, 0.48)';
          ctx.fillRect(wx, wy, 5, 8);
        }
      }
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Custom styled SOFT·TECH illuminated wall logo plaque
export function createLogoPlaqueTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 1024, 320);
  grad.addColorStop(0, '#090e1a');
  grad.addColorStop(0.5, '#131f38');
  grad.addColorStop(1, '#090e1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 320);

  // Subtle brushed metal lines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = -320; i < 1200; i += 44) {
    ctx.fillRect(i, 0, 14, 320);
  }

  // Luminous border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 988, 284);

  // Wordmark
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 118px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('SOFT', 325, 138);

  ctx.beginPath();
  ctx.arc(512, 138, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 28;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('TECH', 704, 138);

  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('VIRTUAL  3D  SOFTWARE  STUDIO', 512, 238);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Desk brass/dark nameplate
export function createNameplateTexture(name = 'MANISH MAURYA', role = 'ENGINEERING MANAGER') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 38px Inter, system-ui, sans-serif';
  ctx.fillText(name.toUpperCase(), 256, 56);
  ctx.fillStyle = '#d4af37';
  ctx.font = '600 20px Inter, system-ui, sans-serif';
  ctx.fillText(role.toUpperCase(), 256, 94);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dynamic LIVE monitor screen texture per employee supporting:
// - Role-based WORKING modes: 'code' | 'terminal' | 'design' | 'dashboard'
// - 'STUCK' (red error stacktrace / compiler failure)
// - 'DONE' (green BUILD PASSED celebration screen)
// - Idle away modes: animated screensaver or lock screen!
export function createLiveMonitorTexture(member = {}, secondary = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const draw = (m = member, tick = 0, simState = 'IDLE_DESK', roleMode = 'code') => {
    const name = m.name || 'Developer';
    const first = name.split(' ')[0];
    const role = m.role || 'Engineer';
    const isWorking = simState === 'WORKING' || m.status === 'working';
    const isStuck = simState === 'STUCK';
    const isDone = simState === 'DONE';
    const isAway = ['CHAI', 'CHAT_GROUP', 'LOUNGE', 'POOL', 'WALK', 'LUNCH'].includes(simState);
    const activity =
      m.activity ||
      (isStuck
        ? 'TypeError: Cannot read properties of undefined'
        : isDone
        ? 'All checks passed · Build deployed'
        : isWorking
        ? 'Executing AI task...'
        : isAway
        ? `Away (${simState.replace('_', ' ')})`
        : 'Ready for prompt');

    // ---------------- AWAY: Animated Screensaver / Lock Screen ----------------
    if (isAway) {
      const grad = ctx.createLinearGradient(0, 0, 768, 480);
      if (tick % 2 === 0 || (m.deskIndex ?? 0) % 2 === 0) {
        grad.addColorStop(0, '#040814');
        grad.addColorStop(0.5, '#0b1e3d');
        grad.addColorStop(1, '#040814');
      } else {
        grad.addColorStop(0, '#090d16');
        grad.addColorStop(1, '#1e1b4b');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 768, 480);

      if ((m.deskIndex ?? 0) % 2 === 0) {
        // Floating glowing screensaver orbs
        const ox1 = 220 + Math.sin(tick * 0.4) * 140;
        const oy1 = 210 + Math.cos(tick * 0.35) * 90;
        const ox2 = 520 + Math.cos(tick * 0.3) * 130;
        const oy2 = 250 + Math.sin(tick * 0.45) * 90;
        const g1 = ctx.createRadialGradient(ox1, oy1, 10, ox1, oy1, 140);
        g1.addColorStop(0, 'rgba(56,189,248,0.55)');
        g1.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, 768, 480);
        const g2 = ctx.createRadialGradient(ox2, oy2, 10, ox2, oy2, 150);
        g2.addColorStop(0, 'rgba(99,102,241,0.5)');
        g2.addColorStop(1, 'rgba(99,102,241,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, 768, 480);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '800 52px "Plus Jakarta Sans", Inter, sans-serif';
        ctx.fillText('SOFT·TECH', 384, 225);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.fillText(`SCREENSAVER · ${simState === 'LUNCH' ? 'LUNCH BREAK' : simState}`, 384, 270);
      } else {
        // Clean OS Lock Screen with live time
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 112px Inter, sans-serif';
        ctx.fillText(`${hh}:${mm}`, 384, 210);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 22px Inter, sans-serif';
        ctx.fillText(`🔒 Locked · ${first} (${simState === 'LUNCH' ? 'At Lunch' : simState.toLowerCase()})`, 384, 272);
        ctx.fillStyle = '#38bdf8';
        ctx.font = '500 15px "JetBrains Mono", monospace';
        ctx.fillText('Move mouse or assign task to unlock', 384, 330);
      }
      tex.needsUpdate = true;
      return;
    }

    // ---------------- DONE: Green BUILD PASSED Screen ----------------
    if (isDone) {
      ctx.fillStyle = '#031910';
      ctx.fillRect(0, 0, 768, 480);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, 744, 456);

      ctx.beginPath();
      ctx.arc(384, 156, 62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16,185,129,0.22)';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#34d399';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#34d399';
      ctx.font = '800 64px Inter, sans-serif';
      ctx.fillText('✓', 384, 178);

      ctx.fillStyle = '#ecfdf5';
      ctx.font = '800 46px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText('BUILD PASSED', 384, 286);

      ctx.fillStyle = '#6ee7b7';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(`${first} · 0 errors · Ready to ship`, 384, 336);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText('✓ Compile   ✓ Lint   ✓ Tests   ✓ Preview', 384, 392);
      tex.needsUpdate = true;
      return;
    }

    // ---------------- STUCK: Red Error Stacktrace Screen ----------------
    if (isStuck) {
      ctx.fillStyle = '#1c0508';
      ctx.fillRect(0, 0, 768, 480);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(0, 0, 768, 48);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecaca';
      ctx.font = '800 20px "JetBrains Mono", monospace';
      ctx.fillText(`✕ BUILD FAILED — ${first} (DEBUGGING)`, 24, 31);

      ctx.fillStyle = '#f87171';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText('ERROR: Unhandled Exception / Compile Failed', 28, 102);
      const errLines = [
        '  at OfficeScene.jsx:142:18',
        '  at executeAgentStep (agentService.js:88:11)',
        '  TypeError: Cannot read properties of undefined',
        '',
        '  > Expected object, received null',
        '  > 3 test suite(s) failed, 12 passed',
        '  > Checking stacktrace & asking colleague...',
      ];
      ctx.font = '500 16px "JetBrains Mono", monospace';
      errLines.forEach((ln, idx) => {
        ctx.fillStyle = idx === 2 ? '#fca5a5' : idx >= 4 ? '#fde68a' : '#ef4444';
        ctx.fillText(ln, 28, 152 + idx * 34);
      });
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(28, 412, 712, 42);
      ctx.fillStyle = '#fee2e2';
      ctx.font = '600 15px Inter, sans-serif';
      ctx.fillText('Status: Stuck — analyzing error cause...', 44, 439);
      tex.needsUpdate = true;
      return;
    }

    // ---------------- WORKING / AT DESK: Chrome Frame ----------------
    ctx.fillStyle = '#0a0f1d';
    ctx.fillRect(0, 0, 768, 480);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 768, 38);
    ['#ef4444', '#f59e0b', '#10b981'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(20 + i * 20, 19, 6, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${first} · ${role} [${roleMode.toUpperCase()}]`, 92, 24);

    ctx.fillStyle = isWorking ? 'rgba(245,158,11,0.22)' : 'rgba(16,185,129,0.2)';
    ctx.fillRect(615, 7, 138, 24);
    ctx.fillStyle = isWorking ? '#fbbf24' : '#34d399';
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isWorking ? '● WORKING' : '● READY', 684, 23);

    // Role-based Primary Screen OR Secondary Status/Terminal
    if (!secondary && roleMode === 'design') {
      // UI DESIGN MOCKUP (Frontend / Mobile Engineers)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 38, 768, 442);
      // Tool rail
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 38, 60, 442);
      // Artboard canvas
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(108, 78, 430, 344);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(108, 78, 430, 56);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.fillText('UI Design System · Draft', 128, 113);
      // Cards inside artboard
      [0, 1, 2].forEach((c) => {
        ctx.fillStyle = c === tick % 3 ? '#dbeafe' : '#e2e8f0';
        ctx.fillRect(128 + c * 132, 158, 118, 92);
        ctx.fillStyle = c === 0 ? '#3b82f6' : c === 1 ? '#10b981' : '#8b5cf6';
        ctx.fillRect(138 + c * 132, 170, 42, 10);
      });
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(128, 274, 386, 122);
      // Color palette inspector
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(572, 68, 172, 368);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText('COLORS', 590, 96);
      ['#2563eb', '#38bdf8', '#10b981', '#f59e0b', '#ec4899'].forEach((sw, i) => {
        ctx.fillStyle = sw;
        ctx.fillRect(590, 114 + i * 44, 30, 30);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 12px "JetBrains Mono", monospace';
        ctx.fillText(sw, 632, 134 + i * 44);
      });
    } else if (secondary || roleMode === 'terminal') {
      // SCROLLING TERMINAL & LIVE LOGS (DevOps / QA & Secondary monitors)
      ctx.fillStyle = '#050810';
      ctx.fillRect(0, 38, 768, 442);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 16px Inter, sans-serif';
      ctx.fillText(secondary ? `LIVE TASK — ${activity.slice(0, 44)}` : 'TERMINAL & CI PIPELINE', 26, 76);

      const scrollOff = isWorking ? tick % 6 : 0;
      const logs = [
        ['#38bdf8', '$ npm run build && npm test'],
        ['#94a3b8', '> vite v6.4 building client modules...'],
        ['#34d399', '✓ 2199 modules transformed (18.2s)'],
        ['#fbbf24', '▸ running unit checks & lint...'],
        ['#34d399', '✓ git status clean · origin synced'],
        ['#60a5fa', `▸ agent: ${activity.slice(0, 44)}`],
        ['#34d399', '✓ websocket heartbeat active (60 FPS)'],
        ['#c084fc', '> watching workspace D:\\Projects'],
      ];
      ctx.font = '500 15px "JetBrains Mono", monospace';
      for (let i = 0; i < 8; i++) {
        const ln = logs[(i + scrollOff) % logs.length];
        ctx.fillStyle = ln[0];
        ctx.fillText(ln[1], 28, 122 + i * 36);
      }
      if (isWorking) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(28, 424, 712, 16);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(28, 424, Math.min(712, 140 + ((tick * 58) % 560)), 16);
      }
    } else if (roleMode === 'dashboard') {
      // MANAGER DASHBOARD
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 38, 768, 442);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.fillText('Soft-Tech Engineering Overview', 28, 78);
      [
        ['6 Projects', 'Git Synced', '#3b82f6'],
        ['6 Active', 'AI Team', '#10b981'],
        ['0 Errors', 'CI Status', '#f59e0b'],
      ].map(([v, l, c], i) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(28 + i * 240, 102, 220, 96);
        ctx.fillStyle = c;
        ctx.fillRect(28 + i * 240, 102, 220, 6);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 28px Inter, sans-serif';
        ctx.fillText(v, 46 + i * 240, 148);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px Inter, sans-serif';
        ctx.fillText(l, 46 + i * 240, 178);
      });
      // Mini bar chart
      for (let b = 0; b < 9; b++) {
        const bh = 45 + ((b * 37 + tick * 12) % 130);
        ctx.fillStyle = b % 2 === 0 ? '#3b82f6' : '#38bdf8';
        ctx.fillRect(42 + b * 74, 412 - bh, 46, bh);
      }
    } else {
      // SCROLLING CODE EDITOR (Backend / AI)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 38, 162, 442);
      const files = ['agentService.js', 'projectService.js', 'behaviorFSM.js', 'wsHub.js', 'server.js'];
      ctx.textAlign = 'left';
      files.forEach((fn, i) => {
        if (i === (isWorking ? tick % files.length : 0)) {
          ctx.fillStyle = 'rgba(59,130,246,0.22)';
          ctx.fillRect(0, 56 + i * 32, 162, 28);
          ctx.fillStyle = '#60a5fa';
        } else {
          ctx.fillStyle = '#94a3b8';
        }
        ctx.font = '500 13px "JetBrains Mono", monospace';
        ctx.fillText(`  ${fn}`, 8, 75 + i * 32);
      });

      const scroll = isWorking ? tick % 4 : 0;
      const codeLines = [
        ['#c084fc', 'import ', '#f8fafc', '{ runFSM } ', '#c084fc', 'from ', '#34d399', '"./behaviorFSM.js"'],
        ['#94a3b8', '// Owner: ' + name],
        ['#60a5fa', 'export async function ', '#fbbf24', 'solveTask', '#f8fafc', '(prompt) {'],
        ['#f8fafc', '  const ', '#38bdf8', 'plan ', '#f8fafc', '= await analyze(prompt);'],
        ['#f8fafc', '  const ', '#38bdf8', 'res ', '#f8fafc', '= await applyChanges(plan);'],
        ['#f8fafc', '  if (', '#34d399', 'res.ok', '#f8fafc', ') return ', '#34d399', '"BUILD PASSED"', '#f8fafc', ';'],
        ['#f8fafc', '  throw new Error(', '#f87171', '"check logs"', '#f8fafc', ');'],
        ['#f8fafc', '}'],
      ];
      ctx.font = '500 15px "JetBrains Mono", monospace';
      for (let row = 0; row < 8; row++) {
        const segs = codeLines[(row + scroll) % codeLines.length];
        ctx.fillStyle = '#475569';
        ctx.fillText(String(row + 1 + scroll).padStart(2, ' '), 182, 92 + row * 34);
        let x = 216;
        for (let i = 0; i < segs.length; i += 2) {
          ctx.fillStyle = segs[i];
          const txt = segs[i + 1];
          ctx.fillText(txt, x, 92 + row * 34);
          x += ctx.measureText(txt).width;
        }
      }
      ctx.fillStyle = '#050810';
      ctx.fillRect(162, 412, 606, 68);
      ctx.fillStyle = isWorking ? '#fbbf24' : '#34d399';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(isWorking ? `▸ ${activity.slice(0, 52)}` : '▸ Ready · Waiting for task_', 184, 450);
    }

    tex.needsUpdate = true;
  };

  draw(member, 0, 'IDLE_DESK', 'code');
  tex.userData = { draw };
  return tex;
}

// Static fallback IDE screen texture
export function createCodeScreenTexture(variant = 0) {
  return createLiveMonitorTexture(
    {
      name: variant === 0 ? 'Manish Maurya' : 'Soft-Tech Studio',
      role: 'Engineer',
      status: 'online',
      mode: 'sit',
      activity: 'Ready — Soft-Tech IDE',
      skill: 'React, Three.js, Node.js',
    },
    variant % 2 === 1
  );
}

// Framed minimalist artwork canvases
export function createArtworkTexture(index = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (index === 0) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(128, 128, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(46, 178, 164, 96);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(176, 86, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 1) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(128, 110);
    ctx.lineTo(256, 320);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(40, 320);
    ctx.lineTo(190, 155);
    ctx.lineTo(256, 250);
    ctx.lineTo(256, 320);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#eef2ff';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(36, 48, 86, 224);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(134, 48, 86, 108);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(177, 222, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Live wall clock face texture
export function createClockFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r1 = isHour ? 92 : 104;
    const r2 = 114;
    ctx.strokeStyle = isHour ? '#0f172a' : '#94a3b8';
    ctx.lineWidth = isHour ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(angle) * r1, 128 + Math.sin(angle) * r1);
    ctx.lineTo(128 + Math.cos(angle) * r2, 128 + Math.sin(angle) * r2);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12', 128, 60);
  ctx.fillText('6', 128, 210);
  ctx.fillText('3', 198, 134);
  ctx.fillText('9', 58, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Woven soft lounge rug texture
export function createRugTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 224, 224);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 196, 196);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
