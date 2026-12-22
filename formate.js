/* QuickSTL – 3MF und OBJ lesen (ohne Bibliothek), STEP über occt-import-js (erst beim ersten Öffnen geladen).
   QSFormate.lesen(name, buffer, melden) → Promise<[{ name, pos: Float32Array }]>, je Dreieck 9 Werte in mm, eine Liste je Teil. */
(function () {
  const MAX = 700 * 1048576; // entpackt; schützt vor absichtlich aufgeblähten Archiven
  const UNIT = { micron: .001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
  const err = t => Object.assign(new Error(t), { text: t });

  /* ZIP: Inhaltsverzeichnis am Dateiende lesen, einzelne Dateien bei Bedarf entpacken */
  function zip(buf) {
    const dv = new DataView(buf), dec = new TextDecoder(), files = new Map();
    let e = buf.byteLength - 22; const stop = Math.max(0, e - 65535);
    while (e >= stop && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < stop) throw err('Datei ist keine gültige 3MF');
    let o = dv.getUint32(e + 16, true);
    for (let i = dv.getUint16(e + 10, true); i > 0; i--) {
      if (dv.getUint32(o, true) !== 0x02014b50) break;
      const n = dv.getUint16(o + 28, true), name = dec.decode(new Uint8Array(buf, o + 46, n));
      files.set(name.replace(/^\//, '').toLowerCase(), { method: dv.getUint16(o + 10, true), size: dv.getUint32(o + 20, true), at: dv.getUint32(o + 42, true) });
      o += 46 + n + dv.getUint16(o + 30, true) + dv.getUint16(o + 32, true);
    }
    let sum = 0;
    return {
      names: [...files.keys()],
      async text(name) {
        const f = files.get(name.replace(/^\//, '').toLowerCase()); if (!f) return null;
        const start = f.at + 30 + dv.getUint16(f.at + 26, true) + dv.getUint16(f.at + 28, true), raw = new Uint8Array(buf, start, f.size);
        if (f.method === 0) return dec.decode(raw);
        if (f.method !== 8) throw err('3MF ist mit einem unbekannten Verfahren gepackt');
        if (!window.DecompressionStream) throw err('Dieser Browser kann keine 3MF entpacken, bitte aktualisieren');
        const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), d = new TextDecoder(); let out = '';
        for (;;) {
          const { done, value } = await rd.read(); if (done) return out + d.decode();
          if ((sum += value.length) > MAX) { rd.cancel(); throw err('3MF ist zu groß für die Anzeige'); }
          out += d.decode(value, { stream: true });
        }
      }
    };
  }

  const attrs = s => { const o = {}; for (const m of s.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1].replace(/^.*:/, '')] = m[2] ?? m[3]; return o; };
  const unesc = s => s.replace(/&(lt|gt|quot|apos|amp);/g, (m, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[k]));
  const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const matrix = s => { const m = s ? s.trim().split(/\s+/).map(Number) : ONE; return m.length === 12 && m.every(isFinite) ? m : ONE; };
  // 3MF rechnet Zeilenvektor × Matrix (4 Zeilen, 3 Spalten): erst a, dann b
  function mul(a, b) {
    const r = [];
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) r.push(a[i * 3] * b[k] + a[i * 3 + 1] * b[3 + k] + a[i * 3 + 2] * b[6 + k] + (i === 3 ? b[9 + k] : 0));
    return r;
  }

  function parseModel(xml) {
    const objects = new Map(), items = []; let cur = null, unit = 1;
    const re = /<(?:\w+:)?(model|object|vertex|triangle|component|item)\b([^>]*)>/g; let m;
    while ((m = re.exec(xml))) {
      const a = attrs(m[2]);
      if (m[1] === 'model') unit = UNIT[a.unit] || 1;
      else if (m[1] === 'object') objects.set(a.id, cur = { name: a.name ? unesc(a.name) : '', v: [], t: [], parts: [], type: a.type });
      else if (m[1] === 'item') items.push(a);
      else if (!cur) continue;
      else if (m[1] === 'vertex') cur.v.push(+a.x, +a.y, +a.z);
      else if (m[1] === 'triangle') cur.t.push(+a.v1, +a.v2, +a.v3);
      else cur.parts.push(a);
    }
    return { objects, items, unit };
  }

  async function read3mf(buf) {
    const z = zip(buf), models = new Map();
    const model = async p => { if (!models.has(p)) { const t = await z.text(p); models.set(p, t && parseModel(t)); } return models.get(p); };
    const rels = await z.text('_rels/.rels') || '', rel = [...rels.matchAll(/<Relationship\b([^>]*)>/g)].map(m => attrs(m[1])).find(a => /3dmodel$/.test(a.Type || ''));
    const root = rel ? rel.Target : z.names.find(n => /^3d\/[^/]+\.model$/.test(n)), main = root && await model(root);
    if (!main) throw err('Datei ist keine gültige 3MF');
    async function collect(path, id, mx, out, depth) {
      const md = await model(path), o = md && md.objects.get(id); if (!o || depth > 8 || o.type === 'support') return;
      const flip = mx[0] * (mx[4] * mx[8] - mx[5] * mx[7]) - mx[1] * (mx[3] * mx[8] - mx[5] * mx[6]) + mx[2] * (mx[3] * mx[7] - mx[4] * mx[6]) < 0;
      const n = o.v.length / 3;
      for (let i = 0; i < o.t.length; i += 3) {
        const t = flip ? [o.t[i], o.t[i + 2], o.t[i + 1]] : [o.t[i], o.t[i + 1], o.t[i + 2]];
        if (!t.every(k => k >= 0 && k < n)) continue;
        for (const k of t) {
          const x = o.v[k * 3], y = o.v[k * 3 + 1], w = o.v[k * 3 + 2];
          for (let c = 0; c < 3; c++) out.push((x * mx[c] + y * mx[3 + c] + w * mx[6 + c] + mx[9 + c]) * main.unit);
        }
      }
      for (const p of o.parts) await collect(p.path || path, p.objectid, mul(matrix(p.transform), mx), out, depth + 1);
    }
    const list = main.items.length ? main.items : [...main.objects.keys()].map(id => ({ objectid: id }));
    // Namen legt Bambu Studio / OrcaSlicer in einer eigenen Datei ab
    const names = new Map(), cfg = await z.text('Metadata/model_settings.config') || '';
    for (const m of cfg.matchAll(/<object\s+id="(\d+)"[^>]*>\s*<metadata\s+key="name"\s+value="([^"]*)"/g)) names.set(m[1], unesc(m[2]));
    const res = [];
    for (const it of list) {
      if (it.printable === '0') continue;
      const out = []; await collect(it.path || root, it.objectid, matrix(it.transform), out, 0);
      const o = main.objects.get(it.objectid);
      if (out.length) res.push({ name: names.get(it.objectid) || (o && o.name) || 'Teil ' + (res.length + 1), pos: Float32Array.from(out) });
    }
    return res;
  }

  function readObj(buf) {
    const v = [], out = [];
    for (const line of new TextDecoder().decode(buf).split('\n')) {
      const w = line.trim().split(/\s+/);
      if (w[0] === 'v') v.push([+w[1], +w[2], +w[3]]);
      else if (w[0] === 'f') {
        const p = w.slice(1).map(s => { const i = parseInt(s, 10); return v[i < 0 ? v.length + i : i - 1]; });
        if (p.length > 2 && p.every(q => q && q.every(isFinite))) for (let i = 2; i < p.length; i++) out.push(...p[0], ...p[i - 1], ...p[i]);
      }
    }
    return out.length ? [{ name: '', pos: Float32Array.from(out) }] : [];
  }

  /* STEP: Flächen beschreibt die Datei mathematisch, das Vernetzen übernimmt OpenCASCADE (WebAssembly) in einem Worker */
  const OCCT = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/occt-import-js'; // Adresse auch in sw.js
  const SRI = { '.js': 'sha384-Z8pO9JEhFZF+mvDKxMuLvPT85VP7nly8CqYjBatl0bMeW9OsaKCes4gEUPL4nihc', '.wasm': 'sha384-6BbVZ7iPDgcRszsoavxGz4TaYCwC2EkeYCy1aR9XFwqMZYXDQP+0vZSTP6Yw35iD' };

  // Läuft im Worker (als Text übergeben): keine Zugriffe nach außen
  function worker() {
    self.onmessage = async e => {
      try {
        const occt = await self.occtimportjs({ wasmBinary: e.data.wasm });
        // Abweichung höchstens 0,05 % der Teilegröße und rund 11° je Abschnitt: glatte Rundungen bei handlicher Größe
        const r = occt.ReadStepFile(new Uint8Array(e.data.buf), { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: .0005, angularDeflection: .2 });
        const list = [];
        (function walk(node, name) {
          if (!node) return;
          name = node.name || name;
          for (const i of node.meshes || []) {
            const m = r.meshes[i], p = m.attributes.position.array, ix = m.index.array, pos = new Float32Array(ix.length * 3);
            for (let k = 0; k < ix.length; k++) for (let c = 0; c < 3; c++) pos[k * 3 + c] = p[ix[k] * 3 + c];
            if (pos.length) list.push({ name: m.name || name, pos });
          }
          for (const n of node.children || []) walk(n, name);
        })(r.success && r.root, '');
        self.postMessage({ ok: r.success, list }, list.map(x => x.pos.buffer));
      } catch (x) { self.postMessage({ ok: false }); }
    };
  }

  let lib = null;
  function loadLib() {
    const get = x => fetch(OCCT + x, { integrity: SRI[x] }).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
    return lib = lib || Promise.all([get('.js'), get('.wasm')])
      .then(([js, wasm]) => ({ url: URL.createObjectURL(new Blob([js, '\n;(' + worker + ')();'], { type: 'text/javascript' })), wasm }))
      .catch(() => { lib = null; throw err('STEP braucht beim ersten Mal Internet'); });
  }

  let running = null; // nur eine STEP-Datei gleichzeitig: eine neue bricht die alte ab
  async function readStep(buf, melden) {
    if (!new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(1024, buf.byteLength))).includes('ISO-10303-21')) throw err('Datei ist keine gültige STEP');
    if (!lib) melden('STEP-Modul wird geladen (einmalig, rund 3 MB) …');
    const { url, wasm } = await loadLib();
    melden('Wird berechnet …');
    if (running) running();
    const w = new Worker(url);
    try {
      const r = await new Promise((ok, no) => {
        running = () => no(err('Abgebrochen'));
        w.onmessage = e => ok(e.data); w.onerror = e => { e.preventDefault(); ok({ ok: false }); };
        w.postMessage({ buf, wasm }, [buf]);
      });
      if (!r.ok) throw err('STEP konnte nicht gelesen werden');
      if (!r.list.length) throw err('STEP enthält keine Körper');
      // Manche Programme tragen statt eines Namens nur sich selbst ein
      return r.list.map((x, i) => ({ name: !x.name || /^(Open CASCADE|=>\[)/i.test(x.name) ? 'Teil ' + (i + 1) : x.name, pos: x.pos }));
    } finally { w.terminate(); }
  }

  window.QSFormate = {
    lesen: async (name, buf, melden = () => {}) => /\.3mf$/i.test(name) ? read3mf(buf) : /\.ste?p$/i.test(name) ? readStep(buf, melden) : readObj(buf)
  };
})();
