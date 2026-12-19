/* ── Look: drag to rearrange a mood board ───────────────────────────────
   LookDragGrid draws a board's tiles in her saved order and lets her move
   them. Mouse: press and drag. Phone: hold a tile for a moment, then drag
   (a quick swipe still scrolls the page). Keyboard: focus a tile and use the
   arrow keys. The order is saved in prefs.boards[place] (js/look-core.js
   orderBoard / moveTile), so it syncs like her other Look settings.

   Loads before the main app script: the top level only declares names.
   Every top-level name here starts with Look / look_. */

const look_HOLD_MS = 280;

// items: [{ key, label, node, span }]. fixed: nodes after the board (not draggable).
const LookDragGrid = ({ place, items, columns, tileH, gap = 10, span = k => 1, fixed = null }) => {
  const look = useLook();
  const keys = items.map(i => i.key);
  const order = window.nylaLookCore.orderBoard(place, keys, look.prefs.boards);
  const [drag, setDrag] = useState(null);       // { key, over } while a tile is moving
  const [focusKey, setFocusKey] = useState(null);
  const gridRef = useRef(null);
  const press = useRef(null);

  // The order on screen: while dragging, the tile sits where it would land.
  const shown = drag ? (() => { const l = order.filter(k => k !== drag.key); l.splice(drag.over, 0, drag.key); return l; })() : order;
  const byKey = Object.fromEntries(items.map(i => [i.key, i]));

  const save = (from, to) => {
    if (from === to) return;
    look.save({ ...look.prefs, boards: window.nylaLookCore.moveTile(look.prefs.boards, place, keys, from, to) });
  };

  useEffect(() => {
    if (!focusKey || !gridRef.current) return;
    const el = gridRef.current.querySelector(`[data-look-tile="${focusKey}"]`);
    if (el) el.focus();
  });

  // While a tile is moving on a phone, stop the page from scrolling under it.
  useEffect(() => {
    if (!drag) return;
    const stop = e => e.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [!!drag]);

  // Where the moving tile would land: before or after the tile under the
  // pointer, by which half of it the pointer is on. Positions are in the
  // board without the moving tile.
  const overIndex = (x, y, key) => {
    const el = document.elementFromPoint(x, y);
    const tile = el && el.closest && el.closest('[data-look-tile]');
    if (!tile || !gridRef.current || !gridRef.current.contains(tile)) return null;
    const k = tile.getAttribute('data-look-tile');
    if (k === key) return null;
    const rest = order.filter(o => o !== key);
    const r = tile.getBoundingClientRect();
    const i = rest.indexOf(k);
    return i < 0 ? null : i + (x > r.left + r.width / 2 ? 1 : 0);
  };

  const onPointerDown = (e, key) => {
    if (e.button > 0) return;
    const p = { key, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', active: false, over: order.indexOf(key), timer: null };
    press.current = p;
    const start = () => { p.active = true; setDrag({ key, over: p.over }); try { navigator.vibrate && navigator.vibrate(8); } catch (err) {} };
    const finish = commit => {
      clearTimeout(p.timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      if (p.active) { if (commit) save(order.indexOf(key), p.over); setDrag(null); }
      press.current = null;
    };
    const move = ev => {
      const far = Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 7;
      if (!p.active) {
        if (far && p.touch) finish(false);    // a swipe, not a hold: let the page scroll
        else if (far) start();
        return;
      }
      const i = overIndex(ev.clientX, ev.clientY, key);
      if (i != null && i !== p.over) { p.over = i; setDrag({ key, over: i }); }
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    if (p.touch) p.timer = setTimeout(start, look_HOLD_MS);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  const onKeyDown = (e, key) => {
    const i = order.indexOf(key);
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = Math.max(0, Math.min(order.length - 1, i + step));
    if (to !== i) { save(i, to); setFocusKey(key); }
  };

  return (
    <div ref={gridRef} role="list" aria-label="Mood board" style={{ display: 'grid', gridTemplateColumns: columns, gap }}>
      {shown.map((k, pos) => {
        const it = byKey[k];
        if (!it) return null;
        const moving = drag && drag.key === k;
        return (
          <div key={k} data-look-tile={k} tabIndex={0} role="listitem"
            aria-roledescription="movable tile" aria-label={`${it.label}, ${pos + 1} of ${shown.length}. Arrow keys move it.`}
            title="Drag to rearrange"
            className={'look-tile' + (moving ? ' look-tile-moving' : '')}
            onPointerDown={e => onPointerDown(e, k)} onKeyDown={e => onKeyDown(e, k)}
            onContextMenu={e => { if (press.current) e.preventDefault(); }}
            onBlur={() => setFocusKey(null)}
            style={{ gridColumn: `span ${span(k)}`, height: tileH, borderRadius: 18, overflow: 'hidden', position: 'relative' }}>
            {it.node}
          </div>
        );
      })}
      {fixed}
    </div>
  );
};
