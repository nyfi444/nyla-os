/* Second Brain > Space: the vault as a solar system.

   The scene lives in space/ (three.js, its own page) and is shown here in a
   same-origin frame, so its full-screen canvas, bloom and key shortcuts never
   collide with the app. The frame reads notes through window.Vault, the
   folder already linked on the Second Brain page; nothing is copied, stored
   or synced. SecondBrainPanel only shows this once the vault is linked and
   allowed, so the frame can count on that.

   Loads before the main app script: top level must not touch app globals.
   The only top-level name is SecondBrainSpace. */

const SecondBrainSpace = () => {
  const wrap = useRef(null);
  const frame = useRef(null);
  const [h, setH] = useState(640);

  // Fill the window below wherever the page puts the frame.
  useEffect(() => {
    const fit = () => {
      if (!wrap.current) return;
      // The app zooms #root on big screens; measured pixels are zoomed, CSS height is not.
      const r = wrap.current.getBoundingClientRect();
      const zoom = wrap.current.offsetHeight ? r.height / wrap.current.offsetHeight : 1;
      setH(Math.max(480, Math.round((window.innerHeight - r.top - 18) / zoom)));
    };
    fit();
    window.addEventListener('resize', fit);
    const t = setTimeout(fit, 300);
    return () => { window.removeEventListener('resize', fit); clearTimeout(t); };
  }, []);

  const full = () => { const f = frame.current; if (f && f.requestFullscreen) f.requestFullscreen(); };

  return (
    <div ref={wrap} style={{ position:'relative', height:h, borderRadius:18, overflow:'hidden', background:'#02030a', boxShadow:'0 18px 50px rgba(20,10,40,.28)' }}>
      <iframe ref={frame} src="space/index.html" title="Your vault as a solar system" allow="fullscreen"
        style={{ position:'absolute', inset:0, width:'100%', height:'100%', border:0, display:'block' }} />
      <button onClick={full} title="Full screen"
        style={{ position:'absolute', right:14, bottom:14, padding:'7px 12px', borderRadius:999, border:'1px solid rgba(255,255,255,.12)',
          background:'rgba(14,14,32,.55)', color:'rgba(230,230,255,.8)', fontSize:12, cursor:'pointer', backdropFilter:'blur(12px)' }}>⤢ Full screen</button>
    </div>
  );
};
