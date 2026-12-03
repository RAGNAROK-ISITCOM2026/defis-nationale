import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { TIMELINE_EVENTS, type TimelineEvent } from '../data/timelineEvents';
import type { CrewCounts } from '../../journal/journalStore';

type Props = { traveller: string; destination: number; recovered: string[]; crew: CrewCounts; onRecover: (id: string) => void };
type Exhibit = TimelineEvent & { position: THREE.Vector3 };

const exhibitPositions: THREE.Vector3[] = [
    new THREE.Vector3(-7.5, 0, -8), new THREE.Vector3(-2.4, 0, -8), new THREE.Vector3(3.1, 0, -8), new THREE.Vector3(8.2, 0, -8),
    new THREE.Vector3(-8.5, 0, -1), new THREE.Vector3(-8.5, 0, 4), new THREE.Vector3(-3.1, 0, 8), new THREE.Vector3(2.3, 0, 8),
    new THREE.Vector3(8.5, 0, 4), new THREE.Vector3(8.5, 0, -1), new THREE.Vector3(-3, 0, -18), new THREE.Vector3(3, 0, -18),
    new THREE.Vector3(-5, 0, -24), new THREE.Vector3(5, 0, -24),
];

function makeLabelTexture(event: TimelineEvent) {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#111c20'; ctx.fillRect(0, 0, 640, 400);
    ctx.fillStyle = '#bba574'; ctx.font = 'bold 28px monospace'; ctx.fillText(`${event.year}  /  ${event.category}`, 36, 66);
    ctx.fillStyle = '#f4eee0'; ctx.font = 'bold 38px Georgia';
    const words = event.title.split(' '); let line = '', y = 145;
    for (const word of words) { const next = `${line}${word} `; if (ctx.measureText(next).width > 560) { ctx.fillText(line, 36, y); y += 50; line = `${word} `; } else line = next; }
    ctx.fillText(line, 36, y);
    ctx.fillStyle = '#8eaaa5'; ctx.font = '22px Arial';
    const desc = event.description.split(' '); line = ''; y += 65;
    for (const word of desc) { const next = `${line}${word} `; if (ctx.measureText(next).width > 555) { ctx.fillText(line, 36, y); y += 32; line = `${word} `; } else line = next; }
    ctx.fillText(line, 36, y);
    ctx.fillStyle = event.kind === 'imagined' ? '#e6c878' : '#78b9aa'; ctx.font = '18px monospace';
    ctx.fillText(event.kind === 'imagined' ? 'A FUTURE CHAPTER · IMAGINED' : 'DOCUMENTED HUMAN HISTORY', 36, 362);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

function buildGallery(scene: THREE.Scene) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x263438, roughness: 0.82 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x343a36, roughness: 0.32, metalness: 0.16 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xb59a68, metalness: 0.68, roughness: 0.3 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x76c8ba });
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.set(x, y, z); scene.add(mesh); return mesh;
    };
    box(0, -0.18, -9, 25, 0.36, 43, floorMat); box(0, 4.8, -9, 25, 0.32, 43, wallMat);
    box(-12.6, 2.3, -9, 0.45, 4.6, 43, wallMat); box(12.6, 2.3, -9, 0.45, 4.6, 43, wallMat);
    box(0, 2.3, 12.4, 25, 4.6, 0.45, wallMat); box(0, 2.3, -30.5, 25, 4.6, 0.45, wallMat);
    // Room dividers preserve broad, walkable openings into each themed gallery.
    for (const z of [-13.5, -5.2]) { box(-8.8, 2.3, z, 7.6, 4.6, 0.35, wallMat); box(8.8, 2.3, z, 7.6, 4.6, 0.35, wallMat); }
    // Brass inlay makes the room sequence legible underfoot.
    for (const z of [11, 5.1, -1.5, -8.4, -15.8, -22.5, -29]) box(0, 0.012, z, 24, 0.035, 0.055, trimMat);
    for (const x of [-11.5, 0, 11.5]) box(x, 0.014, -9, 0.055, 0.03, 41, trimMat);
    // Repeated ceiling lights and tiny emissive guide strips.
    for (let z = 8; z >= -27; z -= 5.5) {
        const light = new THREE.PointLight(0xd9c99f, 18, 13, 2); light.position.set(0, 4.1, z); scene.add(light);
        box(0, 4.57, z, 2.5, 0.08, 0.42, new THREE.MeshBasicMaterial({ color: 0xffe6b5 }));
    }
    // Display islands give the central aisle depth and scale.
    for (const z of [7, -2, -10, -19, -27]) {
        box(-4.5, 0.45, z, 1.9, 0.9, 1.4, trimMat); box(-4.5, 1.25, z, 1.65, 0.7, 1.18, new THREE.MeshPhysicalMaterial({ color: 0x6b9991, roughness: 0.16, metalness: 0.25, transmission: 0.22, transparent: true, opacity: 0.65 }));
        const artifact = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ color: 0xd7b771, emissive: 0x53411d, metalness: 0.78, roughness: 0.22 })); artifact.position.set(-4.5, 1.5, z); scene.add(artifact);
        box(4.5, 0.45, z, 1.9, 0.9, 1.4, trimMat); box(4.5, 1.25, z, 1.65, 0.7, 1.18, new THREE.MeshPhysicalMaterial({ color: 0x6b9991, roughness: 0.16, metalness: 0.25, transmission: 0.22, transparent: true, opacity: 0.65 }));
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), new THREE.MeshStandardMaterial({ color: 0x8ed8cb, emissive: 0x28685d, emissiveIntensity: 1.5, roughness: 0.18 })); orb.position.set(4.5, 1.48, z); scene.add(orb);
    }
    // Welcome marker / destination portal at the end of the future gallery.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2, 0.09, 12, 72), glowMat); ring.position.set(0, 2.15, -27); scene.add(ring);
    return { box };
}

export function MuseumExperience({ traveller, destination, recovered, crew, onRecover }: Props) {
    const mountRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ x: 0, z: 10, heading: 0 });
    const [nearby, setNearby] = useState<string | null>(null);
    const [selected, setSelected] = useState<TimelineEvent | null>(null);
    const [webglError, setWebglError] = useState(false);
    const keys = useRef(new Set<string>());
    const exhibitsRef = useRef<Exhibit[]>([]);
    const onRecoverRef = useRef(onRecover); onRecoverRef.current = onRecover;
    const recoveredRef = useRef(recovered); recoveredRef.current = recovered;

    const interact = useCallback(() => {
        if (selected) { setSelected(null); return; }
        const match = exhibitsRef.current.map(item => ({ item, distance: Math.hypot(item.position.x - position.x, item.position.z - position.z) })).filter(item => item.distance < 4).sort((a, b) => a.distance - b.distance)[0];
        if (match) setSelected(match.item);
    }, [position, selected]);

    useEffect(() => {
        const host = mountRef.current; if (!host) return;
        let renderer: THREE.WebGLRenderer;
        try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
        catch { setWebglError(true); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7)); renderer.setSize(host.clientWidth, host.clientHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; host.appendChild(renderer.domElement);
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x11191c); scene.fog = new THREE.Fog(0x11191c, 24, 48);
        const camera = new THREE.PerspectiveCamera(72, host.clientWidth / host.clientHeight, 0.1, 90); camera.position.set(0, 1.68, 10); camera.rotation.order = 'YXZ';
        scene.add(new THREE.HemisphereLight(0xd7e7df, 0x25211a, 2.1));
        const { box } = buildGallery(scene);
        const exhibits: Exhibit[] = TIMELINE_EVENTS.map((event, i) => ({ ...event, position: exhibitPositions[i].clone() })); exhibitsRef.current = exhibits;
        for (const exhibit of exhibits) {
            const x = exhibit.position.x, z = exhibit.position.z;
            const normalSide = Math.abs(x) > 7 ? (x < 0 ? 1 : -1) : (z < -15 ? 1 : -1);
            const onEndWall = z < -15 && Math.abs(x) < 7;
            const facing = onEndWall ? 0 : (x < -7 ? Math.PI / 2 : x > 7 ? -Math.PI / 2 : (z < -15 ? Math.PI : 0));
            const display = new THREE.Group(); display.position.set(x, 2.2, z); display.rotation.y = facing; scene.add(display);
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: makeLabelTexture(exhibit), side: THREE.DoubleSide })); display.add(panel);
            const frame = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.74, 0.1), new THREE.MeshStandardMaterial({ color: exhibit.kind === 'imagined' ? 0x83c7b5 : 0xb8a06d, metalness: 0.72, roughness: 0.3 })); frame.position.z = -0.07; display.add(frame); panel.position.z = 0.02;
            const marker = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: exhibit.kind === 'imagined' ? 0x8fe2cc : 0xe4bf75 })); marker.position.set(0, 1.04, 0.02); display.add(marker);
            const spot = new THREE.SpotLight(0xe9d9ad, 8, 9, Math.PI / 6, 0.6, 1); spot.position.set(x, 4.35, z + (normalSide * 1.5)); spot.target = panel; scene.add(spot, spot.target);
        }
        const solid = [
            { x: -12.6, z: -9, w: 0.5, d: 43 }, { x: 12.6, z: -9, w: 0.5, d: 43 },
            { x: 0, z: 12.4, w: 25, d: 0.5 }, { x: 0, z: -30.5, w: 25, d: 0.5 },
            ...[-13.5, -5.2].flatMap(z => [{ x: -8.8, z, w: 7.6, d: 0.5 }, { x: 8.8, z, w: 7.6, d: 0.5 }]),
        ];
        // Decorative columns beside each gallery opening.
        for (const z of [-13.5, -5.2]) for (const x of [-5, 5]) { box(x, 2.2, z, 0.35, 4.4, 0.42, new THREE.MeshStandardMaterial({ color: 0x98855f, metalness: 0.55, roughness: 0.4 })); }
        let frame = 0, lastMap = 0, alive = true;
        const animate = (now: number) => {
            if (!alive) return;
            const dt = Math.min(0.045, (now - (animate as unknown as { last?: number }).last!) / 1000 || 0); (animate as unknown as { last?: number }).last = now;
            const held = keys.current; const turn = (held.has('ArrowLeft') || held.has('a') ? 1 : 0) - (held.has('ArrowRight') || held.has('d') ? 1 : 0);
            camera.rotation.y += turn * dt * 1.8;
            const forward = (held.has('ArrowUp') || held.has('w') ? 1 : 0) - (held.has('ArrowDown') || held.has('s') ? 1 : 0);
            const strafe = (held.has('q') ? 1 : 0) - (held.has('e') ? 1 : 0);
            const speed = held.has('Shift') ? 5.2 : 3.05;
            const dx = (-Math.sin(camera.rotation.y) * forward - Math.cos(camera.rotation.y) * strafe) * speed * dt;
            const dz = (-Math.cos(camera.rotation.y) * forward + Math.sin(camera.rotation.y) * strafe) * speed * dt;
            const canMove = (x: number, z: number) => x > -11.45 && x < 11.45 && z > -29.1 && z < 11.1 && !solid.some(w => Math.abs(x - w.x) < w.w / 2 + 0.33 && Math.abs(z - w.z) < w.d / 2 + 0.33);
            if (canMove(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
            if (canMove(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
            const closest = exhibits.map(e => ({ e, d: Math.hypot(camera.position.x - e.position.x, camera.position.z - e.position.z) })).sort((a, b) => a.d - b.d)[0];
            if (closest?.d < 3.6) setNearby(closest.e.id); else setNearby(null);
            renderer.render(scene, camera);
            if (now - lastMap > 120) { lastMap = now; setPosition({ x: camera.position.x, z: camera.position.z, heading: camera.rotation.y }); }
            frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
        const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight); };
        const observer = new ResizeObserver(resize); observer.observe(host);
        return () => { alive = false; cancelAnimationFrame(frame); observer.disconnect(); renderer.dispose(); scene.traverse(obj => { if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); const mats = Array.isArray(obj.material) ? obj.material : [obj.material]; mats.forEach(mat => { if ('map' in mat && mat.map) mat.map.dispose(); mat.dispose(); }); } }); renderer.domElement.remove(); };
    }, []);

    useEffect(() => {
        const down = (event: KeyboardEvent) => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault(); keys.current.add(event.key); if ((event.key === 'Enter' || event.key.toLowerCase() === 'f') && nearby) { const exhibit = exhibitsRef.current.find(item => item.id === nearby); if (exhibit) setSelected(exhibit); } if (event.key === 'Escape') setSelected(null); };
        const up = (event: KeyboardEvent) => keys.current.delete(event.key);
        const blur = () => keys.current.clear();
        window.addEventListener('keydown', down, { passive: false }); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
    }, [nearby]);

    const hold = (key: string, pressed: boolean) => { if (pressed) keys.current.add(key); else keys.current.delete(key); };
    const nearestExhibit = nearby ? TIMELINE_EVENTS.find(item => item.id === nearby) : null;
    const crewTotal = Object.values(crew).reduce((sum, count) => sum + count, 0);
    const crewLabel = (id: string) => { const count = crew[id] ?? 0; return count === 1 ? '1 TRAVELLER' : `${count} TRAVELLERS`; };
    const mapX = Math.max(8, Math.min(92, ((position.x + 12) / 24) * 100)); const mapY = Math.max(7, Math.min(93, ((12 - position.z) / 42) * 100));

    return <section className="museum-game" aria-label="Walkable history museum">
        <div className="museum-canvas" ref={mountRef} />
        {webglError && <div className="museum-fallback">This browser could not open the 3D museum. Try a browser with WebGL enabled.</div>}
        <div className="museum-hud">
            <div className="museum-brand"><span>◈</span><div>THE HUMAN ARCHIVE<small>VISITOR {traveller.toUpperCase()} · {destination} EXPEDITION</small></div></div>
            <div className="museum-journal"><span>FIELD JOURNAL</span><strong>{String(recovered.length).padStart(2, '0')} <i>/</i> {TIMELINE_EVENTS.length}</strong><small>STORIES COLLECTED</small><small>CREW JOURNAL · {crewTotal} SHARED</small></div>
        </div>
        <aside className="museum-map" aria-label="Museum map">
            <div className="map-title"><span>GALLERY MAP</span><b>N ↑</b></div>
            <div className="map-floor"><div className="map-room map-past"><span>THE RECENT PAST</span><small>2006 — 2026</small></div><div className="map-room map-center"><span>HALL OF IDEAS</span><small>DISCOVERIES</small></div><div className="map-room map-future"><span>FUTURES WING</span><small>2030 — 2046</small></div><div className="map-corridor"/><i className="map-player" style={{ left: `${mapX}%`, top: `${mapY}%`, transform: `translate(-50%, -50%) rotate(${Math.PI + position.heading}rad)` }}><b>▲</b></i>{TIMELINE_EVENTS.map((event, index) => { const p = exhibitPositions[index]; return <i key={event.id} className={`map-exhibit${recovered.includes(event.id) ? ' is-found' : ''}`} style={{ left: `${((p.x + 12) / 24) * 100}%`, top: `${((12 - p.z) / 42) * 100}%` }} />; })}</div>
            <div className="map-legend"><i /> YOU <i className="legend-exhibit" /> EXHIBIT</div>
        </aside>
        <div className="museum-hint"><span>↑ ↓</span> WALK <span>← →</span> TURN <span>F</span> INSPECT <b>{nearestExhibit ? `· ${nearestExhibit.year} / ${nearestExhibit.title}` : '· EXPLORE THE GALLERIES'}</b></div>
        <div className="museum-pad" aria-label="Touch movement controls">{[['ArrowUp','↑'],['ArrowLeft','←'],['ArrowDown','↓'],['ArrowRight','→']].map(([key, glyph]) => <button key={key} aria-label={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold(key, true); }} onPointerUp={() => hold(key, false)} onPointerCancel={() => hold(key, false)}>{glyph}</button>)}</div>
        {nearby && !selected && <button className="inspect-prompt" onClick={interact}>INSPECT EXHIBIT <b>↵</b></button>}
        {selected && <div className="exhibit-overlay" role="dialog" aria-modal="true" aria-labelledby="exhibit-title">
            <button className="exhibit-close" onClick={() => setSelected(null)} aria-label="Close exhibit">×</button>
            <div className="exhibit-meta">{selected.year} <i>·</i> {selected.category} <i>·</i> {selected.kind === 'imagined' ? 'FUTURE MEMORY' : 'DOCUMENTED HISTORY'} <i>·</i> COLLECTED BY {crewLabel(selected.id)}</div>
            <h2 id="exhibit-title">{selected.title}</h2><p className="exhibit-summary">{selected.description}</p><p className="exhibit-detail">{selected.detail}</p>
            <div className="exhibit-actions">{selected.source ? <a href={selected.source} target="_blank" rel="noreferrer">READ THE HISTORICAL SOURCE ↗</a> : <span>IMAGINED BY THE 2046 CURATORS</span>}<button disabled={recovered.includes(selected.id)} onClick={() => onRecoverRef.current(selected.id)}>{recovered.includes(selected.id) ? '✓ IN YOUR JOURNAL' : '＋ ADD STORY TO JOURNAL'}</button></div>
            <small className="exhibit-help">ESC TO RETURN TO THE GALLERY</small>
        </div>}
    </section>;
}
