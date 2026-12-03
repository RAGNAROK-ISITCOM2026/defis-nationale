import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TIMELINE_EVENTS, yearText, type TimelineEvent } from '../data/timelineEvents';
import { useProgress } from '../state/progress';
import { acousticCeiling, brushedMetal, marbleFloor, plasterWall, walnutPanel } from './museumTextures';

type Props = { paused?: boolean };
type Exhibit = TimelineEvent & { position: THREE.Vector3 };
type Toast = { key: number; points: number; title: string };

const HALF_PI = Math.PI / 2;
/**
 * Wall-mounted placement for each exhibit, in TIMELINE_EVENTS order: [x, z, rotationY].
 * Gallery 1 (z > -5.2) holds 2006–2014, gallery 2 (-5.2 … -13.5) holds 2016–2026,
 * gallery 3 is the imagined futures wing.
 */
const PLACEMENTS: [number, number, number][] = [
    [-12, 8, HALF_PI], [-12, 3, HALF_PI], [-12, -2, HALF_PI], [-8.8, -4.92, 0], [8.8, -4.92, 0], [12, -2, -HALF_PI], [12, 3, -HALF_PI], [12, 8, -HALF_PI],
    [-8.8, -5.48, Math.PI], [-12, -7.6, HALF_PI], [-12, -11.1, HALF_PI], [-8.8, -13.22, 0], [8.8, -13.22, 0], [12, -11.1, -HALF_PI], [12, -7.6, -HALF_PI], [8.8, -5.48, Math.PI],
    [-12, -20, HALF_PI], [12, -20, -HALF_PI], [-7, -30.05, 0],
];

const ACCENT = (e: TimelineEvent) => (e.kind === 'imagined' ? '#62e3ff' : '#ffb347');

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 99) {
    const words = text.split(' '); let line = '', lines = 0;
    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && line) {
            if (++lines >= maxLines) { ctx.fillText(`${line}…`, x, y); return y; }
            ctx.fillText(line, x, y); y += lineHeight; line = word;
        } else line = next;
    }
    ctx.fillText(line, x, y);
    return y;
}

/** A printed museum placard: matte board, big year, serif title, body copy and a source line. */
function makePlacardTexture(event: TimelineEvent, anisotropy: number) {
    const W = 1280, H = 800;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const accent = ACCENT(event);
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1b1530'); bg.addColorStop(1, '#0f0c1d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Paper fibre grain so the print does not look like a flat screen.
    const img = ctx.getImageData(0, 0, W, H);
    for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 9; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    ctx.putImageData(img, 0, 0);
    // Left year column.
    ctx.fillStyle = '#ffffff08'; ctx.fillRect(0, 0, 330, H);
    ctx.fillStyle = accent; ctx.fillRect(330, 70, 3, H - 140);
    ctx.fillStyle = accent; ctx.font = '600 22px "DM Mono", monospace'; ctx.fillText(event.kind === 'imagined' ? 'IMAGINED' : 'DOCUMENTED', 60, 110);
    ctx.fillStyle = '#fff3df'; ctx.font = `700 ${event.yearLabel ? 74 : 104}px Georgia, serif`; ctx.fillText(yearText(event), 52, 250);
    ctx.fillStyle = '#a99bd0'; ctx.font = '20px "DM Mono", monospace'; wrap(ctx, event.category, 60, 320, 230, 30);
    ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(165, 560, 70, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(165, 560, 70, -Math.PI / 2, -Math.PI / 2 + ((event.year - 2006) / 40) * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a99bd0'; ctx.font = '18px "DM Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('2006 → 2046', 165, 566); ctx.textAlign = 'left';
    // Right content column.
    ctx.fillStyle = '#fff3df'; ctx.font = '700 54px Georgia, serif';
    let y = wrap(ctx, event.title, 390, 150, 830, 64, 3);
    ctx.fillStyle = accent; ctx.font = 'italic 32px Georgia, serif';
    y = wrap(ctx, event.description, 390, y + 70, 830, 44, 2);
    ctx.fillStyle = '#cfc5ea'; ctx.font = '27px "DM Sans", Arial, sans-serif';
    wrap(ctx, event.detail, 390, y + 66, 830, 40, 6);
    ctx.fillStyle = '#ffffff18'; ctx.fillRect(390, H - 92, 830, 1);
    ctx.fillStyle = '#a99bd0'; ctx.font = '20px "DM Mono", monospace';
    ctx.fillText(event.source ? `SOURCE · ${new URL(event.source).hostname.replace('www.', '')}` : 'A FUTURE CHAPTER · IMAGINED BY THE 2046 CURATORS', 390, H - 52);
    ctx.fillStyle = accent; ctx.textAlign = 'right'; ctx.fillText('PRESS F TO INSPECT', 1220, H - 52); ctx.textAlign = 'left';
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = anisotropy;
    return texture;
}

type Floater = { mesh: THREE.Object3D; baseY: number; spin: number; phase: number };

function buildGallery(scene: THREE.Scene, anisotropy: number) {
    const floor = marbleFloor([25 / 2.4, 43 / 2.4], anisotropy);
    const floorMat = new THREE.MeshPhysicalMaterial({ ...floor, roughness: 1, metalness: 0, bumpScale: 1.5, clearcoat: 0.7, clearcoatRoughness: 0.12 });
    const wallLong = new THREE.MeshStandardMaterial({ ...plasterWall([10, 1.2], anisotropy), roughness: 0.92, bumpScale: 0.6 });
    const wallShort = new THREE.MeshStandardMaterial({ ...plasterWall([6, 1.2], anisotropy), roughness: 0.92, bumpScale: 0.6 });
    const wallDivider = new THREE.MeshStandardMaterial({ ...plasterWall([2, 1.2], anisotropy, '#2f2747'), roughness: 0.92, bumpScale: 0.6 });
    const walnut = new THREE.MeshStandardMaterial({ ...walnutPanel([1, 1], anisotropy), roughness: 0.55, bumpScale: 0.4 });
    const ceilingMat = new THREE.MeshStandardMaterial({ ...acousticCeiling([12, 20], anisotropy), roughness: 0.95 });
    const steel = new THREE.MeshStandardMaterial({ ...brushedMetal([1, 1], anisotropy), color: 0x6d687e, metalness: 0.9, roughness: 0.45 });
    const darkSteel = new THREE.MeshStandardMaterial({ ...brushedMetal([2, 1], anisotropy), color: 0x2e2a3c, metalness: 0.9, roughness: 0.4 });
    const neonOrange = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(2.2) });
    const neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x62e3ff).multiplyScalar(2) });
    const neonViolet = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb98cff).multiplyScalar(1.6) });
    const floorOrange = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(0.9) });
    const floorCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x62e3ff).multiplyScalar(0.7) });
    const ceilingGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(1.1) });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xdbeeff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.14, clearcoat: 1, depthWrite: false });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
    const floaters: Floater[] = [];

    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.set(x, y, z); scene.add(mesh); return mesh;
    };
    const contactShadow = (x: number, z: number, r: number) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), shadowMat); m.rotation.x = -HALF_PI; m.position.set(x, 0.006, z); scene.add(m);
    };

    box(0, -0.18, -9, 25, 0.36, 43, floorMat); box(0, 4.8, -9, 25, 0.32, 43, ceilingMat);
    box(-12.6, 2.3, -9, 0.45, 4.6, 43, wallLong); box(12.6, 2.3, -9, 0.45, 4.6, 43, wallLong);
    box(0, 2.3, 12.4, 25, 4.6, 0.45, wallShort); box(0, 2.3, -30.5, 25, 4.6, 0.45, wallShort);

    // Walnut wainscot panels with a steel reveal between each one.
    for (let z = 10; z >= -28; z -= 3.2) {
        for (const side of [-1, 1]) {
            box(12.33 * side, 2.4, z, 0.1, 3.4, 3.0, walnut);
            box(12.3 * side, 2.4, z - 1.55, 0.12, 3.4, 0.06, darkSteel);
        }
    }
    box(-12.33, 0.12, -9, 0.05, 0.05, 42.5, neonOrange); box(12.33, 0.12, -9, 0.05, 0.05, 42.5, neonOrange);
    box(-12.33, 4.4, -9, 0.05, 0.04, 42.5, neonViolet); box(12.33, 4.4, -9, 0.05, 0.04, 42.5, neonViolet);
    // Skirting boards ground the walls.
    box(-12.3, 0.08, -9, 0.08, 0.16, 42.8, darkSteel); box(12.3, 0.08, -9, 0.08, 0.16, 42.8, darkSteel);

    for (const z of [-13.5, -5.2]) {
        box(-8.8, 2.3, z, 7.6, 4.6, 0.35, wallDivider); box(8.8, 2.3, z, 7.6, 4.6, 0.35, wallDivider);
        box(0, 4.45, z, 10, 0.08, 0.4, neonCyan);
        for (const x of [-5, 5]) { box(x, 2.2, z, 0.35, 4.4, 0.42, darkSteel); box(x, 2.2, z, 0.08, 4.4, 0.5, neonCyan); }
    }
    for (const z of [11, 5.1, -1.5, -8.4, -15.8, -22.5, -29]) box(0, 0.012, z, 24, 0.02, 0.04, floorOrange);
    box(0, 0.014, -9, 0.04, 0.02, 41, floorCyan);

    // Coffered ceiling.
    for (let z = 10; z >= -29; z -= 2.75) box(0, 4.55, z, 25, 0.35, 0.18, darkSteel);
    for (const x of [-6, 6]) box(x, 4.55, -9, 0.18, 0.35, 43, darkSteel);
    for (let z = 8; z >= -27; z -= 5.5) {
        const light = new THREE.PointLight(0xffd9a8, 9, 13, 2); light.position.set(0, 4.0, z); scene.add(light);
        box(0, 4.6, z, 2.6, 0.05, 0.5, ceilingGlow);
    }

    // Display islands with floating artifacts.
    const shapes = [
        () => new THREE.IcosahedronGeometry(0.34, 0), () => new THREE.TorusKnotGeometry(0.22, 0.07, 128, 16),
        () => new THREE.OctahedronGeometry(0.36, 0), () => new THREE.DodecahedronGeometry(0.32, 0), () => new THREE.TorusGeometry(0.26, 0.08, 24, 64),
    ];
    [7, -2, -10, -19, -27].forEach((z, i) => {
        for (const side of [-1, 1]) {
            const x = 4.5 * side;
            contactShadow(x, z, 1.35);
            box(x, 0.45, z, 1.9, 0.9, 1.4, steel);
            box(x, 0.06, z, 2.0, 0.12, 1.5, darkSteel);
            box(x, 0.91, z, 1.94, 0.03, 1.44, side < 0 ? neonOrange : neonCyan);
            box(x, 1.45, z, 1.6, 1.05, 1.15, glass);
            const color = side < 0 ? 0xffb347 : 0x62e3ff;
            const geo = side < 0 ? shapes[i % shapes.length]() : new THREE.SphereGeometry(0.3, 48, 32);
            const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: side < 0 ? 0.45 : 1.2, metalness: side < 0 ? 1 : 0.1, roughness: side < 0 ? 0.15 : 0.25 });
            const artifact = new THREE.Mesh(geo, mat); artifact.position.set(x, 1.5, z); scene.add(artifact);
            floaters.push({ mesh: artifact, baseY: 1.5, spin: side < 0 ? 0.7 : 0.3, phase: i * 1.3 + side });
        }
    });

    const portal = new THREE.Group(); portal.position.set(0, 2.15, -28.6); scene.add(portal);
    const rings = [new THREE.Mesh(new THREE.TorusGeometry(2, 0.07, 16, 96), neonCyan), new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.045, 16, 96), neonOrange), new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.03, 16, 96), neonViolet)];
    rings.forEach(r => portal.add(r));
    portal.add(new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ color: 0x3a1f7a, transparent: true, opacity: 0.55 })));
    const portalLight = new THREE.PointLight(0x62e3ff, 12, 9, 2); portalLight.position.set(0, 2.15, -27.5); scene.add(portalLight);
    floaters.push({ mesh: rings[0], baseY: 0, spin: 0.25, phase: 0 }, { mesh: rings[1], baseY: 0, spin: -0.4, phase: 0 }, { mesh: rings[2], baseY: 0, spin: 0.7, phase: 0 });

    const dustCount = 600;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) { dustPos[i * 3] = (Math.random() - 0.5) * 24; dustPos[i * 3 + 1] = Math.random() * 4.4; dustPos[i * 3 + 2] = -30 + Math.random() * 42; }
    const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9a8, size: 0.03, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(dust);

    return { box, floaters, dust, steel };
}

export function MuseumExperience({ paused = false }: Props) {
    const progress = useProgress();
    const { traveller, destination, journal, discovered, score, discover, addToJournal } = progress;
    const mountRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ x: 0, z: 10, heading: 0 });
    const [nearby, setNearby] = useState<string | null>(null);
    const [selected, setSelected] = useState<TimelineEvent | null>(null);
    const [webglError, setWebglError] = useState(false);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const keys = useRef(new Set<string>());
    const exhibitsRef = useRef<Exhibit[]>([]);
    const pausedRef = useRef(paused); pausedRef.current = paused;

    // Opening an exhibit discovers it; the first time, points fly up as a toast.
    const openExhibit = useCallback((exhibit: TimelineEvent) => {
        setSelected(exhibit);
        const gained = discover(exhibit.id);
        if (gained > 0) {
            const key = Date.now();
            setToasts(t => [...t, { key, points: gained, title: exhibit.title }]);
            window.setTimeout(() => setToasts(t => t.filter(x => x.key !== key)), 2600);
        }
    }, [discover]);

    const interact = useCallback(() => {
        if (selected) { setSelected(null); return; }
        const match = exhibitsRef.current.map(item => ({ item, distance: Math.hypot(item.position.x - position.x, item.position.z - position.z) })).filter(item => item.distance < 4).sort((a, b) => a.distance - b.distance)[0];
        if (match) openExhibit(match.item);
    }, [position, selected, openExhibit]);

    useEffect(() => {
        const host = mountRef.current; if (!host) return;
        let renderer: THREE.WebGLRenderer;
        try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
        catch { setWebglError(true); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); renderer.setSize(host.clientWidth, host.clientHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; host.appendChild(renderer.domElement);
        const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07061a); scene.fog = new THREE.FogExp2(0x0b0820, 0.028);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture; scene.environmentIntensity = 0.18;
        const camera = new THREE.PerspectiveCamera(70, host.clientWidth / host.clientHeight, 0.1, 90); camera.position.set(0, 1.68, 10); camera.rotation.order = 'YXZ';
        scene.add(new THREE.HemisphereLight(0xc9bcff, 0x1a0f2a, 0.7));
        const { floaters, dust, steel } = buildGallery(scene, anisotropy);
        const composer = new EffectComposer(renderer);
        composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        composer.setSize(host.clientWidth, host.clientHeight);
        composer.addPass(new RenderPass(scene, camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(host.clientWidth, host.clientHeight), 0.6, 0.45, 0.9);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let dragging = false, lastX = 0, lastY = 0, pitch = 0, bobTime = 0;
        const canvas = renderer.domElement;
        const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
        const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            camera.rotation.y += (e.clientX - lastX) * 0.004;
            pitch = Math.max(-0.6, Math.min(0.6, pitch + (e.clientY - lastY) * 0.003));
            lastX = e.clientX; lastY = e.clientY;
        };
        const onUp = () => { dragging = false; canvas.style.cursor = 'grab'; };
        canvas.style.cursor = 'grab'; canvas.style.touchAction = 'none';
        canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);

        const exhibits: Exhibit[] = TIMELINE_EVENTS.map((event, i) => ({ ...event, position: new THREE.Vector3(PLACEMENTS[i][0], 0, PLACEMENTS[i][1]) }));
        exhibitsRef.current = exhibits;
        const poolCanvas = document.createElement('canvas'); poolCanvas.width = poolCanvas.height = 256;
        const pctx = poolCanvas.getContext('2d')!;
        const pg = pctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        pg.addColorStop(0, 'rgba(255,214,160,0.28)'); pg.addColorStop(0.45, 'rgba(255,190,130,0.1)'); pg.addColorStop(1, 'rgba(255,170,110,0)');
        pctx.fillStyle = pg; pctx.fillRect(0, 0, 256, 256);
        const poolTex = new THREE.CanvasTexture(poolCanvas); poolTex.colorSpace = THREE.SRGBColorSpace;
        const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        exhibits.forEach((exhibit, i) => {
            const [x, z, rot] = PLACEMENTS[i];
            const normal = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
            const display = new THREE.Group(); display.position.set(x, 2.25, z); display.rotation.y = rot; scene.add(display);
            const placard = makePlacardTexture(exhibit, anisotropy);
            // Self-lit print: readable without a real spotlight, which keeps the scene fast.
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.625), new THREE.MeshStandardMaterial({ map: placard, emissiveMap: placard, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.85, metalness: 0, color: 0xcccccc }));
            panel.position.z = 0.03; display.add(panel);
            const frame = new THREE.Mesh(new THREE.BoxGeometry(2.76, 1.78, 0.08), steel); frame.position.z = -0.02; display.add(frame);
            const accent = new THREE.Color(ACCENT(exhibit));
            const edge = new THREE.Mesh(new THREE.BoxGeometry(2.84, 1.86, 0.02), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.8) })); edge.position.z = -0.08; display.add(edge);
            // Small brass-like plaque light above the frame.
            const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12), steel); lamp.rotation.z = HALF_PI; lamp.position.set(0, 1.05, 0.18); display.add(lamp);
            const lampGlow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.015, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(2) })); lampGlow.position.set(0, 1.03, 0.2); display.add(lampGlow);
            // Fake spotlight: a warm light wash on the wall and a pool on the floor (no per-pixel light cost).
            const wash = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.8), poolMat); wash.position.set(0, -0.2, -0.1); display.add(wash);
            const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), poolMat); pool.rotation.x = -HALF_PI;
            pool.position.set(x + normal.x * 1.0, 0.008, z + normal.z * 1.0); pool.rotation.z = rot; scene.add(pool);
        });

        const solid = [
            { x: -12.6, z: -9, w: 0.5, d: 43 }, { x: 12.6, z: -9, w: 0.5, d: 43 },
            { x: 0, z: 12.4, w: 25, d: 0.5 }, { x: 0, z: -30.5, w: 25, d: 0.5 },
            ...[-13.5, -5.2].flatMap(z => [{ x: -8.8, z, w: 7.6, d: 0.5 }, { x: 8.8, z, w: 7.6, d: 0.5 }]),
            ...[7, -2, -10, -19, -27].flatMap(z => [{ x: -4.5, z, w: 2, d: 1.5 }, { x: 4.5, z, w: 2, d: 1.5 }]),
        ];
        let frame = 0, lastMap = 0, last = 0, alive = true;
        const animate = (now: number) => {
            if (!alive) return;
            const dt = last ? Math.min(0.045, (now - last) / 1000) : 0; last = now;
            if (pausedRef.current) keys.current.clear();
            const held = keys.current;
            const turn = (held.has('ArrowLeft') || held.has('a') ? 1 : 0) - (held.has('ArrowRight') || held.has('d') ? 1 : 0);
            camera.rotation.y += turn * dt * 1.8;
            const forward = (held.has('ArrowUp') || held.has('w') ? 1 : 0) - (held.has('ArrowDown') || held.has('s') ? 1 : 0);
            const strafe = (held.has('q') ? 1 : 0) - (held.has('e') ? 1 : 0);
            const speed = held.has('Shift') ? 5.2 : 3.05;
            const dx = (-Math.sin(camera.rotation.y) * forward - Math.cos(camera.rotation.y) * strafe) * speed * dt;
            const dz = (-Math.cos(camera.rotation.y) * forward + Math.sin(camera.rotation.y) * strafe) * speed * dt;
            const canMove = (x: number, z: number) => x > -11.45 && x < 11.45 && z > -29.1 && z < 11.1 && !solid.some(w => Math.abs(x - w.x) < w.w / 2 + 0.33 && Math.abs(z - w.z) < w.d / 2 + 0.33);
            if (canMove(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
            if (canMove(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
            const walking = forward !== 0 || strafe !== 0;
            if (walking && !reducedMotion) bobTime += dt * (held.has('Shift') ? 13 : 9);
            const bob = walking && !reducedMotion ? Math.sin(bobTime) * 0.045 : 0;
            camera.position.y += (1.68 + bob - camera.position.y) * Math.min(1, dt * 12);
            camera.rotation.x += (-pitch - camera.rotation.x) * Math.min(1, dt * 14);
            if (!reducedMotion) {
                const t = now / 1000;
                for (const f of floaters) {
                    f.mesh.rotation.y += f.spin * dt;
                    if (f.baseY) { f.mesh.rotation.x += f.spin * 0.4 * dt; f.mesh.position.y = f.baseY + Math.sin(t * 1.4 + f.phase) * 0.08; }
                    else f.mesh.rotation.z += f.spin * dt;
                }
                dust.position.y = Math.sin(t * 0.3) * 0.08;
            }
            const closest = exhibits.map(e => ({ e, d: Math.hypot(camera.position.x - e.position.x, camera.position.z - e.position.z) })).sort((a, b) => a.d - b.d)[0];
            setNearby(closest && closest.d < 3.6 ? closest.e.id : null);
            if (!pausedRef.current) composer.render();
            if (now - lastMap > 120) { lastMap = now; setPosition({ x: camera.position.x, z: camera.position.z, heading: camera.rotation.y }); }
            frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
        const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight); composer.setSize(host.clientWidth, host.clientHeight); bloom.resolution.set(host.clientWidth, host.clientHeight); };
        const observer = new ResizeObserver(resize); observer.observe(host);
        return () => {
            alive = false; cancelAnimationFrame(frame); observer.disconnect();
            canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
            composer.dispose(); envTexture.dispose(); pmrem.dispose(); dust.geometry.dispose(); (dust.material as THREE.Material).dispose();
            renderer.dispose();
            const disposed = new Set<THREE.Material | THREE.Texture>();
            scene.traverse(obj => {
                if (!(obj instanceof THREE.Mesh)) return;
                obj.geometry.dispose();
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((mat: THREE.MeshStandardMaterial) => {
                    for (const tex of [mat.map, mat.roughnessMap, mat.bumpMap]) if (tex && !disposed.has(tex)) { disposed.add(tex); tex.dispose(); }
                    if (!disposed.has(mat)) { disposed.add(mat); mat.dispose(); }
                });
            });
            renderer.domElement.remove();
        };
    }, []);

    useEffect(() => {
        const down = (event: KeyboardEvent) => {
            if (pausedRef.current) return;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
            keys.current.add(event.key);
            if ((event.key === 'Enter' || event.key.toLowerCase() === 'f') && nearby && !selected) {
                const exhibit = exhibitsRef.current.find(item => item.id === nearby);
                if (exhibit) openExhibit(exhibit);
            }
            if (event.key === 'Escape') setSelected(null);
        };
        const up = (event: KeyboardEvent) => keys.current.delete(event.key);
        const blur = () => keys.current.clear();
        window.addEventListener('keydown', down, { passive: false }); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
    }, [nearby, selected, openExhibit]);

    const hold = (key: string, pressed: boolean) => { if (pressed) keys.current.add(key); else keys.current.delete(key); };
    const nearestExhibit = nearby ? TIMELINE_EVENTS.find(item => item.id === nearby) : null;
    const toMap = (x: number, z: number) => ({ left: `${Math.max(4, Math.min(96, ((x + 12.6) / 25.2) * 100))}%`, top: `${Math.max(3, Math.min(97, ((12.4 - z) / 42.9) * 100))}%` });
    const found = Object.keys(discovered).length;

    return <section className="museum-game" aria-label="Walkable history museum">
        <div className="museum-canvas" ref={mountRef} />
        {webglError && <div className="museum-fallback">This browser could not open the 3D museum. Try a browser with WebGL enabled.</div>}
        <div className="museum-hud">
            <div className="museum-brand"><span>◈</span><div>THE HUMAN ARCHIVE<small>VISITOR {traveller.toUpperCase() || 'UNKNOWN'} · {destination} EXPEDITION</small></div></div>
            <Link className="museum-score" to="/profile" aria-label={`Score ${score}. Open your profile`}>
                <span>SCORE</span><strong>{score.toLocaleString()}</strong>
                <small>{String(found).padStart(2, '0')} / {TIMELINE_EVENTS.length} DISCOVERED · PROFILE ↗</small>
            </Link>
        </div>
        <div className="score-toasts" aria-live="polite">
            {toasts.map(t => <div key={t.key} className="score-toast"><strong>+{t.points}</strong><span>DISCOVERED</span><small>{t.title}</small></div>)}
        </div>
        <aside className="museum-map" aria-label="Museum map">
            <div className="map-title"><span>GALLERY MAP</span><b>N ↑</b></div>
            <div className="map-floor">
                <div className="map-room map-past"><span>THE DIGITAL DAWN</span><small>2006 — 2014</small></div>
                <div className="map-room map-center"><span>THE INTELLIGENCE AGE</span><small>2016 — 2026</small></div>
                <div className="map-room map-future"><span>FUTURES WING</span><small>2030 — 2046</small></div>
                <i className="map-player" style={{ ...toMap(position.x, position.z), transform: `translate(-50%, -50%) rotate(${Math.PI + position.heading}rad)` }}><b>▲</b></i>
                {TIMELINE_EVENTS.map((event, index) => <i key={event.id} className={`map-exhibit${discovered[event.id] ? ' is-found' : ''}`} style={toMap(PLACEMENTS[index][0], PLACEMENTS[index][1])} />)}
            </div>
            <div className="map-legend"><i /> YOU <i className="legend-exhibit" /> EXHIBIT <i className="legend-found" /> FOUND</div>
        </aside>
        <div className="museum-hint"><span>↑ ↓</span> WALK <span>← →</span> TURN <span>DRAG</span> LOOK <span>F</span> INSPECT <b>{nearestExhibit ? `· ${yearText(nearestExhibit)} / ${nearestExhibit.title}` : '· EXPLORE THE GALLERIES'}</b></div>
        <div className="museum-pad" aria-label="Touch movement controls">{[['ArrowUp', '↑'], ['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']].map(([key, glyph]) => <button key={key} aria-label={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold(key, true); }} onPointerUp={() => hold(key, false)} onPointerCancel={() => hold(key, false)}>{glyph}</button>)}</div>
        {nearby && !selected && <button className="inspect-prompt" onClick={interact}>{discovered[nearby] ? 'VIEW EXHIBIT' : 'DISCOVER EXHIBIT · +100'} <b>↵</b></button>}
        {selected && <div className="exhibit-overlay" role="dialog" aria-modal="true" aria-labelledby="exhibit-title">
            <button className="exhibit-close" onClick={() => setSelected(null)} aria-label="Close exhibit">×</button>
            <div className="exhibit-meta">{yearText(selected)} <i>·</i> {selected.category} <i>·</i> {selected.kind === 'imagined' ? 'FUTURE MEMORY' : 'DOCUMENTED HISTORY'}</div>
            <h2 id="exhibit-title">{selected.title}</h2><p className="exhibit-summary">{selected.description}</p><p className="exhibit-detail">{selected.detail}</p>
            <div className="exhibit-actions">
                {selected.source ? <a href={selected.source} target="_blank" rel="noreferrer">READ THE SOURCE ↗</a> : <span>IMAGINED BY THE 2046 CURATORS</span>}
                <button disabled={journal.includes(selected.id)} onClick={() => addToJournal(selected.id)}>{journal.includes(selected.id) ? '✓ IN YOUR JOURNAL' : '＋ ADD TO JOURNAL · +25'}</button>
            </div>
            <small className="exhibit-help">ESC TO RETURN TO THE GALLERY</small>
        </div>}
    </section>;
}
