/**
 * Real out-of-browser Floating Timer helper:
 * 1) Prefers Document Picture-in-Picture API (interactive always-on-top mini window in Chrome/Edge)
 * 2) Falls back to Canvas Video Picture-in-Picture so the ticking countdown floats above ALL apps/windows
 */

export interface FloatingPiPState {
  timeText: string;
  phaseLabel: string;
  taskTitle: string;
  progress: number; // 0..1
  isRunning: boolean;
  accentColor: string;
  isDark: boolean;
}

export interface FloatingPiPController {
  kind: 'document' | 'video';
  update: (state: FloatingPiPState) => void;
  close: () => void;
}

export async function openFloatingPomodoroWindow(
  initialState: FloatingPiPState,
  callbacks: {
    onToggleRun: () => void;
    onReset: () => void;
    onClose?: () => void;
  },
): Promise<FloatingPiPController | null> {
  const win = window as any;

  // 1) Interactive Document Picture-in-Picture (floats outside browser tab/window!)
  if (win.documentPictureInPicture?.requestWindow) {
    try {
      const pipWin: Window = await win.documentPictureInPicture.requestWindow({
        width: 290,
        height: 196,
      });

      const doc = pipWin.document;
      doc.title = 'Focus Timer';
      doc.body.style.margin = '0';
      doc.body.style.padding = '0';
      doc.body.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
      doc.body.style.overflow = 'hidden';

      doc.body.innerHTML = `
        <div id="pip-root" style="box-sizing:border-box;width:100vw;height:100vh;padding:16px 18px;display:flex;flex-direction:column;justify-content:space-between;background:#161518;color:#f8f6f2;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span id="pip-phase" style="font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#e4939e;"></span>
            <span id="pip-task" style="font-size:11px;font-weight:600;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:165px;"></span>
          </div>
          <div style="display:flex;align-items:center;justify-content:center;gap:14px;">
            <div id="pip-time" style="font-size:46px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-0.02em;line-height:1;"></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="height:4px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;">
              <div id="pip-bar" style="height:100%;width:0%;border-radius:999px;transition:width 0.35s ease;"></div>
            </div>
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
              <button id="pip-toggle" style="border:none;border-radius:999px;padding:7px 22px;font-size:12px;font-weight:700;color:#fff;cursor:pointer;letter-spacing:0.06em;text-transform:uppercase;"></button>
              <button id="pip-reset" style="border:1px solid rgba(255,255,255,0.18);background:transparent;border-radius:999px;padding:6px 14px;font-size:11px;font-weight:600;color:inherit;cursor:pointer;opacity:0.85;">Reset</button>
            </div>
          </div>
        </div>
      `;

      const rootEl = doc.getElementById('pip-root')!;
      const phaseEl = doc.getElementById('pip-phase')!;
      const taskEl = doc.getElementById('pip-task')!;
      const timeEl = doc.getElementById('pip-time')!;
      const barEl = doc.getElementById('pip-bar')!;
      const toggleBtn = doc.getElementById('pip-toggle')!;
      const resetBtn = doc.getElementById('pip-reset')!;

      toggleBtn.addEventListener('click', () => callbacks.onToggleRun());
      resetBtn.addEventListener('click', () => callbacks.onReset());
      pipWin.addEventListener('pagehide', () => callbacks.onClose?.());

      const update = (st: FloatingPiPState) => {
        if (pipWin.closed) return;
        rootEl.style.background = st.isDark ? '#151418' : '#fdfbf8';
        rootEl.style.color = st.isDark ? '#f5f2ed' : '#25211e';
        phaseEl.style.color = st.accentColor;
        phaseEl.textContent = st.phaseLabel;
        taskEl.textContent = st.taskTitle;
        timeEl.textContent = st.timeText;
        barEl.style.background = st.accentColor;
        barEl.style.width = `${Math.round(Math.max(0, Math.min(1, st.progress)) * 100)}%`;
        toggleBtn.style.background = st.accentColor;
        toggleBtn.textContent = st.isRunning ? 'Pause' : 'Start';
        resetBtn.style.borderColor = st.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
      };

      update(initialState);
      return {
        kind: 'document',
        update,
        close: () => {
          try {
            if (!pipWin.closed) pipWin.close();
          } catch {}
        },
      };
    } catch {
      // Fallback below if blocked
    }
  }

  // 2) Fallback: Canvas Video Picture-in-Picture (works on Safari/Firefox/Desktop browsers)
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof (canvas as any).captureStream !== 'function') {
    return null;
  }

  const draw = (st: FloatingPiPState) => {
    ctx.fillStyle = st.isDark ? '#161418' : '#faf6f2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle top accent bar
    ctx.fillStyle = 'rgba(128,128,128,0.2)';
    ctx.fillRect(0, 0, canvas.width, 8);
    ctx.fillStyle = st.accentColor;
    ctx.fillRect(0, 0, canvas.width * Math.max(0, Math.min(1, st.progress)), 8);

    // Phase label
    ctx.fillStyle = st.accentColor;
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.phaseLabel.toUpperCase(), canvas.width / 2, 74);

    // Giant digits
    ctx.fillStyle = st.isDark ? '#f8f5f0' : '#241f1c';
    ctx.font = 'bold 104px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.timeText, canvas.width / 2, 176);

    // Task title
    ctx.fillStyle = st.isDark ? 'rgba(248,245,240,0.7)' : 'rgba(36,31,28,0.68)';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    const label = st.taskTitle.length > 34 ? `${st.taskTitle.slice(0, 32)}…` : st.taskTitle;
    ctx.fillText(label, canvas.width / 2, 228);
  };

  draw(initialState);

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = (canvas as any).captureStream(4);
  video.style.position = 'fixed';
  video.style.width = '1px';
  video.style.height = '1px';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  document.body.appendChild(video);

  try {
    await video.play();
    await (video as any).requestPictureInPicture();
    video.addEventListener('leavepictureinpicture', () => {
      callbacks.onClose?.();
      try {
        video.remove();
      } catch {}
    });

    return {
      kind: 'video',
      update: draw,
      close: () => {
        try {
          if (document.pictureInPictureElement === video) {
            document.exitPictureInPicture().catch(() => {});
          }
          video.remove();
        } catch {}
      },
    };
  } catch {
    video.remove();
    return null;
  }
}
