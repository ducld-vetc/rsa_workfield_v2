import React from 'react';

/** Bỏ qua rung tay nhỏ để chạm nút không bị tính là vuốt */
const DRAG_SLOP = 6;
/** Kéo quá tỉ lệ này của quãng còn lại thì mở hẳn */
const OPEN_RATIO = 0.28;
/** Vuốt nhanh lên (px/ms) thì mở dù chưa kéo xa */
const FLING_VELOCITY = 0.45;
const SNAP_MS = 260;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Bottom sheet vuốt lên để mở rộng: sheet cao dần theo ngón tay, vùng bản đồ thu lại.
 * Cập nhật thẳng style qua requestAnimationFrame, không re-render React mỗi khung hình.
 */
export function useExpandSheet(onExpanded: () => void) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<HTMLDivElement>(null);

  const drag = React.useRef<{
    startY: number;
    baseH: number;
    maxH: number;
    mapH: number;
    pull: number;
    active: boolean;
    lastY: number;
    lastT: number;
    velocity: number;
  } | null>(null);
  const frame = React.useRef<number | null>(null);
  const busy = React.useRef(false);

  const apply = React.useCallback((pull: number) => {
    const d = drag.current;
    const sheet = sheetRef.current;
    const map = mapRef.current;
    if (!d || !sheet) return;
    sheet.style.height = `${d.baseH + pull}px`;
    // Bản đồ giữ nguyên kích thước, chỉ trượt lên một nửa để tâm vẫn ở giữa vùng còn thấy
    if (map) {
      map.style.transform = `translate3d(0, ${-pull / 2}px, 0)`;
      map.style.opacity = String(1 - 0.35 * (pull / Math.max(1, d.maxH - d.baseH)));
    }
  }, []);

  const schedule = React.useCallback(
    (pull: number) => {
      if (frame.current != null) cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        apply(pull);
      });
    },
    [apply],
  );

  const setTransition = (on: boolean) => {
    const value = on ? `height ${SNAP_MS}ms ${EASE}` : 'none';
    if (sheetRef.current) sheetRef.current.style.transition = value;
    if (mapRef.current) {
      mapRef.current.style.transition = on ? `transform ${SNAP_MS}ms ${EASE}, opacity ${SNAP_MS}ms ${EASE}` : 'none';
    }
  };

  const reset = () => {
    const sheet = sheetRef.current;
    const map = mapRef.current;
    if (sheet) {
      sheet.style.height = '';
      sheet.style.transition = '';
    }
    if (map) {
      map.style.transform = '';
      map.style.opacity = '';
      map.style.transition = '';
      map.style.height = '';
    }
    drag.current = null;
  };

  const begin = (clientY: number) => {
    const container = containerRef.current;
    const sheet = sheetRef.current;
    if (!container || !sheet) return false;
    const mapH = mapRef.current?.parentElement?.clientHeight ?? 0;
    drag.current = {
      startY: clientY,
      baseH: sheet.offsetHeight,
      maxH: container.clientHeight,
      mapH,
      pull: 0,
      active: false,
      lastY: clientY,
      lastT: performance.now(),
      velocity: 0,
    };
    return true;
  };

  const lockMap = () => {
    const d = drag.current;
    const map = mapRef.current;
    if (d && map && d.mapH) map.style.height = `${d.mapH}px`;
  };

  /** Mở hẳn rồi gọi onExpanded */
  const expand = React.useCallback(() => {
    if (busy.current) return;
    if (!drag.current && !begin(0)) return;
    const d = drag.current!;
    busy.current = true;
    lockMap();
    setTransition(true);
    requestAnimationFrame(() => {
      apply(d.maxH - d.baseH);
      window.setTimeout(() => {
        busy.current = false;
        onExpanded();
      }, SNAP_MS);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apply, onExpanded]);

  const collapse = () => {
    setTransition(true);
    apply(0);
    window.setTimeout(reset, SNAP_MS);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busy.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    begin(e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || busy.current) return;
    const raw = d.startY - e.clientY;
    if (!d.active) {
      if (raw < DRAG_SLOP) return;
      d.active = true;
      lockMap();
      setTransition(false);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Con trỏ đã kết thúc; vẫn theo dõi bằng sự kiện trên sheet
      }
    }
    const room = d.maxH - d.baseH;
    let pull = Math.max(0, raw - DRAG_SLOP);
    // Quá mép trên thì kéo nặng tay dần
    if (pull > room) pull = room + (pull - room) * 0.2;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.velocity = (d.lastY - e.clientY) / dt;
    d.lastY = e.clientY;
    d.lastT = now;
    d.pull = pull;
    schedule(pull);
  };

  const onPointerEnd = () => {
    const d = drag.current;
    if (!d || busy.current) return;
    if (frame.current != null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    if (!d.active) {
      drag.current = null;
      return;
    }
    const room = d.maxH - d.baseH;
    if (d.pull >= room * OPEN_RATIO || d.velocity >= FLING_VELOCITY) expand();
    else collapse();
  };

  React.useEffect(
    () => () => {
      if (frame.current != null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return {
    containerRef,
    sheetRef,
    mapRef,
    expand,
    sheetHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
  };
}
