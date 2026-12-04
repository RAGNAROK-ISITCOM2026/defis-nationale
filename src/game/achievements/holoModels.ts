import * as THREE from 'three';
import { onLangChange } from '../../i18n/i18n';

/**
 * Free-standing holograms of human achievements (a phone, an atom, a sky taxi…)
 * that float above projector pedestals in the middle of each gallery.
 * Everything is additive lines + faint fills: no lights, cheap to render.
 */
export type HoloKind = 'phone' | 'coin' | 'atom' | 'dna' | 'neural' | 'mirror' | 'skytaxi' | 'robot';

export type HoloModel = { group: THREE.Group; update: (t: number) => void; dispose: () => void };

type Parts = { root: THREE.Group; spinners: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] };

function holoKit(color: THREE.ColorRepresentation) {
    const c = new THREE.Color(color);
    const fill = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const solid = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const line = new THREE.LineBasicMaterial({ color: c.clone().multiplyScalar(1.8), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    /** A translucent shape with glowing edges. */
    const shape = (geo: THREE.BufferGeometry, edges = true) => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(geo, fill));
        if (edges) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), line));
        return g;
    };
    const dot = (r: number) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), solid);
    const lineBetween = (pts: THREE.Vector3[]) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), line);
    return { fill, solid, line, shape, dot, lineBetween };
}

type Kit = ReturnType<typeof holoKit>;

/** A small, locally drawn image plate gives each 3D hologram a distinct illustrated reference. */
function hologramArtwork(kind: HoloKind, caption: string, year: string, color: string) {
    const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 460;
    const c = canvas.getContext('2d')!;
    const bg = c.createLinearGradient(0, 0, 384, 460); bg.addColorStop(0, '#1a1240'); bg.addColorStop(1, '#080d21');
    c.fillStyle = bg; c.fillRect(0, 0, 384, 460);
    const glow = c.createRadialGradient(192, 174, 12, 192, 174, 170); glow.addColorStop(0, `${color}55`); glow.addColorStop(1, `${color}00`); c.fillStyle = glow; c.fillRect(0, 0, 384, 360);
    c.strokeStyle = `${color}55`; c.lineWidth = 1;
    for (let x = 24; x < 384; x += 24) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x, 356); c.stroke(); }
    for (let y = 26; y < 356; y += 24) { c.beginPath(); c.moveTo(18, y); c.lineTo(366, y); c.stroke(); }
    c.strokeStyle = color; c.fillStyle = `${color}22`; c.lineWidth = 5; c.shadowColor = color; c.shadowBlur = 18; c.lineJoin = 'round';
    const circle = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke(); };
    c.save(); c.translate(192, 176);
    switch (kind) {
        case 'phone': c.beginPath(); c.roundRect(-57, -106, 114, 212, 18); c.fill(); c.stroke(); c.strokeRect(-42, -78, 84, 145); circle(0, 87, 7); c.fillStyle = color; [-1, 0, 1].forEach((x, i) => circle(x * 22, -42 + Math.floor(i / 3) * 22, 5)); break;
        case 'coin': circle(0, 0, 92); circle(0, 0, 76); c.font = 'bold 116px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText('₿', 0, 7); break;
        case 'atom': circle(0, 0, 12); [0, 60, 120].forEach(a => { c.save(); c.rotate(a * Math.PI / 180); c.beginPath(); c.ellipse(0, 0, 108, 42, 0, 0, Math.PI * 2); c.stroke(); circle(108, 0, 7); c.restore(); }); break;
        case 'dna': for (let y = -112; y <= 112; y += 5) { const a = y * 0.035; const x1 = Math.sin(a) * 62, x2 = -x1; c.beginPath(); c.arc(x1, y, 2.8, 0, Math.PI * 2); c.arc(x2, y, 2.8, 0, Math.PI * 2); c.fill(); if (y % 20 === 0) { c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); } } break;
        case 'neural': { const layers = [-2, -1, 0, 1, 2]; layers.forEach((row, i) => [-1, 0, 1].forEach(col => { const x = -96 + i * 48, y = (row * 32) + col * 5; if (i < 4) [-1, 0, 1].forEach(n => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 48, y + n * 25); c.stroke(); }); circle(x, y, 6); })); break; }
        case 'mirror': { c.translate(0, 24); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 32; c.beginPath(); c.moveTo(x, 72); c.lineTo(0, -75); c.stroke(); c.beginPath(); c.moveTo(x - 18, 85); c.lineTo(x + 18, 85); c.stroke(); } c.beginPath(); c.moveTo(-73, -78); c.lineTo(73, -78); c.lineTo(0, -108); c.closePath(); c.fill(); c.stroke(); break; }
        case 'skytaxi': c.beginPath(); c.roundRect(-72, -22, 144, 54, 24); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, -24, 39, 25, 0, Math.PI, 0); c.fill(); c.stroke(); [-80, 80].forEach(x => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -62); c.stroke(); c.beginPath(); c.ellipse(x, -65, 44, 6, 0, 0, Math.PI * 2); c.stroke(); }); break;
        case 'robot': c.strokeRect(-56, -107, 112, 82); c.beginPath(); c.moveTo(-35, -67); c.lineTo(-10, -67); c.moveTo(10, -67); c.lineTo(35, -67); c.stroke(); c.strokeRect(-68, -8, 136, 104); c.beginPath(); c.moveTo(-45, 96); c.lineTo(-45, 123); c.moveTo(45, 96); c.lineTo(45, 123); c.moveTo(0, -107); c.lineTo(0, -131); circle(0, -137, 7); c.stroke(); break;
    }
    c.restore(); c.shadowBlur = 0;
    c.fillStyle = '#f0e8ff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = '700 23px Orbitron, monospace'; c.fillText(year, 24, 393);
    c.fillStyle = color; c.font = '600 13px "DM Mono", monospace'; c.fillText(caption.slice(0, 27), 24, 421);
    c.strokeStyle = `${color}bb`; c.lineWidth = 2; c.strokeRect(8, 8, 368, 444);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    return texture;
}

const MODELS: Record<HoloKind, (k: Kit) => Parts> = {
    phone: k => {
        const root = new THREE.Group();
        root.add(k.shape(new THREE.BoxGeometry(0.46, 0.92, 0.05)));
        const screen = k.shape(new THREE.PlaneGeometry(0.38, 0.7), false); screen.position.z = 0.03; root.add(screen);
        const icons: THREE.Vector3[] = [];
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
            const x = -0.11 + c * 0.11, y = 0.26 - r * 0.12;
            icons.push(new THREE.Vector3(x - 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y + 0.035, 0.035), new THREE.Vector3(x + 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y - 0.035, 0.035));
        }
        root.add(k.lineBetween(icons));
        const button = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.035, 20), k.solid); button.position.set(0, -0.4, 0.03); root.add(button);
        root.rotation.x = -0.15;
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.6 }] };
    },
    coin: k => {
        const root = new THREE.Group();
        const coin = k.shape(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 40)); coin.rotation.x = Math.PI / 2; root.add(coin);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.008, 6, 48), k.solid); root.add(inner);
        // A stylised "B" made of two stacked arcs and a stem.
        const glyph = new THREE.Group();
        for (const y of [0.07, -0.07]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 24, Math.PI), k.solid); arc.rotation.z = -Math.PI / 2; arc.position.set(0.0, y, 0.04); glyph.add(arc); }
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.3, 0.01), k.solid); stem.position.set(-0.04, 0, 0.04); glyph.add(stem);
        root.add(glyph);
        // Blocks of the chain orbit the coin.
        const chain = new THREE.Group(); root.add(chain);
        for (let i = 0; i < 5; i++) { const b = k.shape(new THREE.BoxGeometry(0.1, 0.1, 0.1)); const a = (i / 5) * Math.PI * 2; b.position.set(Math.cos(a) * 0.62, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.62); chain.add(b); }
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.9 }, { obj: chain, axis: 'y', speed: -0.5 }] };
    },
    atom: k => {
        const root = new THREE.Group();
        root.add(k.dot(0.1));
        const orbits: THREE.Object3D[] = [];
        [0, Math.PI / 3, -Math.PI / 3].forEach(tilt => {
            const orbit = new THREE.Group(); orbit.rotation.z = tilt; orbit.rotation.x = 1.2; root.add(orbit);
            orbit.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.006, 6, 80), k.solid));
            const e = k.dot(0.035); e.position.x = 0.45; orbit.add(e);
            orbits.push(orbit);
        });
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.35 }, ...orbits.map((o, i) => ({ obj: o, axis: 'y' as const, speed: 1.6 + i * 0.4 }))] };
    },
    dna: k => {
        const root = new THREE.Group();
        const a: THREE.Vector3[] = [], b: THREE.Vector3[] = [], rungs: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
            const t = i * 0.42, y = -0.6 + i * 0.05;
            const p = new THREE.Vector3(Math.cos(t) * 0.22, y, Math.sin(t) * 0.22), q = new THREE.Vector3(-p.x, y, -p.z);
            if (i > 0) { a.push(a.length ? a[a.length - 1].clone() : p, p); b.push(b.length ? b[b.length - 1].clone() : q, q); }
            else { a.push(p, p); b.push(q, q); }
            if (i % 2 === 0) { rungs.push(p, q); const s = k.dot(0.022); s.position.copy(p); root.add(s); const s2 = k.dot(0.022); s2.position.copy(q); root.add(s2); }
        }
        root.add(k.lineBetween(a), k.lineBetween(b), k.lineBetween(rungs));
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.7 }] };
    },
    neural: k => {
        const root = new THREE.Group();
        const layers = [3, 5, 5, 2].map((n, li) => Array.from({ length: n }, (_, i) => new THREE.Vector3(-0.5 + li * 0.33, (i - (n - 1) / 2) * 0.18, 0)));
        const links: THREE.Vector3[] = [];
        layers.forEach((layer, li) => { layer.forEach(p => { const d = k.dot(0.03); d.position.copy(p); root.add(d); if (layers[li + 1]) layers[li + 1].forEach(q => links.push(p, q)); }); });
        root.add(k.lineBetween(links));
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.5 }] };
    },
    mirror: k => {
        const root = new THREE.Group();
        const hex = new THREE.CylinderGeometry(0.095, 0.095, 0.015, 6); hex.rotateX(Math.PI / 2); hex.rotateZ(Math.PI / 6);
        const w = 0.19;
        for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
            const s = -q - r; if (Math.abs(s) > 2 || (q === 0 && r === 0)) continue;
            const seg = k.shape(hex); seg.position.set(w * (q + r / 2), w * 0.866 * r, 0); root.add(seg);
        }
        // Secondary mirror on three struts.
        const tip = new THREE.Vector3(0, 0, 0.55);
        root.add(k.lineBetween([new THREE.Vector3(0, 0.45, 0), tip, new THREE.Vector3(-0.4, -0.25, 0), tip, new THREE.Vector3(0.4, -0.25, 0), tip]));
        const sec = k.dot(0.04); sec.position.copy(tip); root.add(sec);
        root.rotation.x = -0.25;
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.4 }] };
    },
    skytaxi: k => {
        const root = new THREE.Group();
        const body = k.shape(new THREE.CapsuleGeometry(0.16, 0.5, 6, 16)); body.rotation.z = Math.PI / 2; root.add(body);
        const canopy = k.shape(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)); canopy.position.set(0.12, 0.08, 0); root.add(canopy);
        const tail = k.shape(new THREE.BoxGeometry(0.04, 0.18, 0.12)); tail.position.set(-0.4, 0.14, 0); root.add(tail);
        const rotors: THREE.Object3D[] = [];
        for (const [x, z] of [[0.32, 0.36], [0.32, -0.36], [-0.3, 0.36], [-0.3, -0.36]]) {
            root.add(k.lineBetween([new THREE.Vector3(x * 0.4, 0.02, z * 0.3), new THREE.Vector3(x, 0.1, z)]));
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.006, 6, 40), k.solid); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.1, z); root.add(ring);
            const blade = new THREE.Group(); blade.position.set(x, 0.1, z);
            blade.add(k.lineBetween([new THREE.Vector3(-0.13, 0, 0), new THREE.Vector3(0.13, 0, 0), new THREE.Vector3(0, 0, -0.13), new THREE.Vector3(0, 0, 0.13)]));
            root.add(blade); rotors.push(blade);
        }
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.45 }, ...rotors.map(r => ({ obj: r, axis: 'y' as const, speed: 14 }))] };
    },
    robot: k => {
        const root = new THREE.Group();
        const part = (w: number, h: number, d: number, x: number, y: number) => { const p = k.shape(new THREE.BoxGeometry(w, h, d)); p.position.set(x, y, 0); root.add(p); return p; };
        part(0.26, 0.2, 0.22, 0, 0.5);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.01), k.solid); visor.position.set(0, 0.52, 0.115); root.add(visor);
        part(0.42, 0.46, 0.24, 0, 0.12);
        const armL = part(0.09, 0.42, 0.09, -0.28, 0.1), armR = part(0.09, 0.42, 0.09, 0.28, 0.1);
        part(0.12, 0.42, 0.12, -0.1, -0.38); part(0.12, 0.42, 0.12, 0.1, -0.38);
        const antenna = k.dot(0.025); antenna.position.set(0, 0.66, 0); root.add(antenna);
        root.add(k.lineBetween([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, 0.66, 0)]));
        root.scale.setScalar(0.95);
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.5 }, { obj: armL, axis: 'x', speed: 0 }, { obj: armR, axis: 'x', speed: 0 }] };
    },
};

function labelSprite(text: string, sub: string, color: string) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.font = '600 44px Orbitron, "DM Mono", monospace'; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.fillText(text, 256, 56);
    ctx.font = '26px "DM Mono", monospace'; ctx.fillStyle = '#d8fbff'; ctx.shadowBlur = 6;
    ctx.fillText(sub, 256, 102);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.set(1.5, 0.375, 1);
    return sprite;
}

/** A projector pedestal with a floating hologram of `kind` and a caption. */
export function buildHoloModel(kind: HoloKind, caption: () => string, year: string, color: string, projectorMat: THREE.Material): HoloModel {
    const group = new THREE.Group();
    const k = holoKit(color);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 40), projectorMat); base.position.y = 0.25; group.add(base);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), k.solid); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.505; group.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 6, 64), k.solid); ring.rotation.x = Math.PI / 2; ring.position.y = 0.51; group.add(ring);
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.4, 1.3, 32, 1, true), beamMat); beam.position.y = 1.16; group.add(beam);

    const { root, spinners } = MODELS[kind](k);
    const holder = new THREE.Group(); holder.position.y = 1.55; holder.add(root); group.add(holder);
    const label = labelSprite(year, caption(), color); label.position.y = 2.45; group.add(label);

    const art = hologramArtwork(kind, caption(), year, color);
    const artPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.08), new THREE.MeshBasicMaterial({ map: art, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    artPanel.position.set(-0.88, 1.6, 0.08); group.add(artPanel);
    const artFrame = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    artFrame.position.set(-0.88, 1.6, 0.04); group.add(artFrame);

    const count = 40;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2, r = 0.2 + Math.random() * 0.5; pts[i * 3] = Math.cos(a) * r; pts[i * 3 + 1] = 0.55 + Math.random() * 1.6; pts[i * 3 + 2] = Math.sin(a) * r; }
    const particles = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color, size: 0.025, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(particles);

    // Redraw the caption textures when the visitor switches between French and English.
    const stopLang = onLangChange(() => {
        const next = labelSprite(year, caption(), color);
        label.material.map?.dispose(); label.material.map = next.material.map; label.material.needsUpdate = true; next.material.dispose();
        artPanel.material.map?.dispose(); artPanel.material.map = hologramArtwork(kind, caption(), year, color); artPanel.material.needsUpdate = true;
    });

    const phase = Math.random() * 10;
    return {
        group,
        update: t => {
            holder.position.y = 1.55 + Math.sin(t * 1.2 + phase) * 0.06;
            for (const s of spinners) {
                if (s.speed) s.obj.rotation[s.axis] = t * s.speed + phase;
                else s.obj.rotation.x = Math.sin(t * 2 + phase) * 0.5 * (s.obj.position.x < 0 ? 1 : -1);
            }
            ring.rotation.z = t * 0.8;
            particles.rotation.y = t * 0.3;
            // Holographic flicker.
            const f = 0.85 + 0.15 * Math.sin(t * 23 + phase) * Math.sin(t * 7.3);
            k.line.opacity = 0.75 * f + 0.15; k.fill.opacity = 0.14 * f; beamMat.opacity = 0.08 + 0.03 * f;
        },
        dispose: () => {
            group.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Points) o.geometry.dispose(); });
            [k.fill, k.solid, k.line, beamMat, (particles.material as THREE.Material), label.material, artPanel.material, artFrame.material].forEach(m => m.dispose());
            stopLang(); label.material.map?.dispose(); artPanel.material.map?.dispose();
        },
    };
}
