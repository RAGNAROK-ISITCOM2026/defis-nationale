import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TIMELINE_EVENTS, yearText, type TimelineEvent } from '../data/timelineEvents';
import { useProgress } from '../state/progress';
import { acousticCeiling, brushedMetal, marbleFloor, plasterWall, walnutPanel } from './museumTextures';
import { AchievementCard } from '../achievements/AchievementCard';
import { buildAchievementDisplay, createDisplayKit, displayAnchor, type AchievementDisplay } from '../achievements/displays';
import { buildHoloModel, type HoloKind } from '../achievements/holoModels';
import { buildNpcs, type Npc } from '../achievements/npcs';
import { rollChallenge, type Challenge, type HuntChallenge } from '../achievements/challenges';
import { ChallengeCard } from '../achievements/ChallengeCard';
import { Finale } from '../achievements/Finale';
import { eraOf, rarityOf } from '../achievements/eras';
import { createAmbience, isSoundOn, playApproach, setSoundOn, resumeMusic, setMusic, sfx, type Ambience } from '../achievements/sound';
import { isMilestone } from '../achievements/milestones';
import { t as strings, useT } from '../../i18n/i18n';
import { useLocalize } from '../../i18n/content';
import { buildSpinStatue, SPIN_STATUE } from '../spin/spinStatue';

type Props = { paused?: boolean };
type Exhibit = TimelineEvent & { position: THREE.Vector3 };
type Selection = { event: TimelineEvent; mode: 'unlock' | 'view'; gained: number };


const HALF_PI = Math.PI / 2;
const FINALE_ID = 'another-dimension';
/**
 * Wall-mounted placement for each exhibit, in TIMELINE_EVENTS order: [x, z, rotationY].
 * Gallery 1 (z > -5.2) holds 2006–2014, gallery 2 (-5.2 … -13.5) holds 2016–2024,
 * gallery 3 is the futures wing (2026–2046): both divider faces, the side walls,
 * two free-standing island holograms, the back wall, and 2046 floating in front of the portal.
 */
const PLACEMENTS: [number, number, number][] = [
    [-12, 8, HALF_PI], [-12, 3, HALF_PI], [-12, -2, HALF_PI], [-8.8, -4.92, 0], [8.8, -4.92, 0], [12, -2, -HALF_PI], [12, 3, -HALF_PI], [12, 8, -HALF_PI],
    [-8.8, -5.48, Math.PI], [-12, -7.6, HALF_PI], [-12, -11.1, HALF_PI], [-8.8, -13.22, 0], [8.8, -13.22, 0], [12, -11.1, -HALF_PI], [12, -7.6, -HALF_PI], [8.8, -5.48, Math.PI],
    // Futures wing, walking order: left divider, left wall, islands, right divider, right wall, back wall, portal.
    [-6.6, -13.78, Math.PI], [-9.3, -13.78, Math.PI],
    [-12, -17, HALF_PI], [-12, -19.6, HALF_PI], [-12, -22.2, HALF_PI], [-12, -24.8, HALF_PI], [-12, -27.4, HALF_PI],
    [-5.6, -19, HALF_PI], [5.6, -19, -HALF_PI],
    [6.6, -13.78, Math.PI], [9.3, -13.78, Math.PI],
    [12, -17, -HALF_PI], [12, -19.6, -HALF_PI], [12, -22.2, -HALF_PI], [12, -24.8, -HALF_PI], [12, -27.4, -HALF_PI],
    [7, -30.05, 0], [3.5, -30.05, 0], [-3.5, -30.05, 0],
    [0, -27.9, 0],
];
/** Where each display really stands (holograms float in front of their wall). */
const ANCHORS = TIMELINE_EVENTS.map((event, i) => displayAnchor(event, PLACEMENTS[i]));

/** Hologram pedestals in the middle of the galleries, replacing the old display boxes. */
const ISLANDS: { x: number; z: number; kind: HoloKind; year: string; caption: string; color: string }[] = [
    { x: -4.5, z: 7, kind: 'phone', year: '2007', caption: 'THE SMARTPHONE', color: '#ffb347' },
    { x: 4.5, z: 7, kind: 'coin', year: '2008', caption: 'THE BLOCKCHAIN', color: '#ffcf5a' },
    { x: -4.5, z: -2, kind: 'atom', year: '2012', caption: 'THE HIGGS FIELD', color: '#b98cff' },
    { x: 4.5, z: -2, kind: 'dna', year: '2012', caption: 'EDITING LIFE', color: '#7dffb0' },
    { x: -4.5, z: -10, kind: 'neural', year: '2017', caption: 'ATTENTION', color: '#8fd8ff' },
    { x: 4.5, z: -10, kind: 'mirror', year: '2021', caption: 'THE GOLDEN EYE', color: '#ffd27a' },
    { x: -4.5, z: -27, kind: 'skytaxi', year: '2027', caption: 'THE SKY TAXI', color: '#62e3ff' },
    { x: 4.5, z: -27, kind: 'robot', year: '2037', caption: 'THE MACHINE ARMY', color: '#ff6a8a' },
];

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
    const neonOrange = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(1.15) });
    const neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x62e3ff).multiplyScalar(1.15) });
    const neonViolet = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb98cff).multiplyScalar(1.1) });
    const floorOrange = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(0.55) });
    const floorCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x62e3ff).multiplyScalar(0.42) });
    const ceilingGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(0.75) });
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
        const light = new THREE.PointLight(0xffd9a8, 4.2, 13, 2); light.position.set(0, 4.0, z); scene.add(light);
        box(0, 4.6, z, 2.6, 0.05, 0.5, ceilingGlow);
    }

    // Hologram pedestals: each projects a 3D model of a milestone.
    const pedestal = new THREE.MeshStandardMaterial({ color: 0x1b1830, roughness: 0.3, metalness: 0.9 });
    const holos = ISLANDS.map(island => {
        contactShadow(island.x, island.z, 1.0);
        const model = buildHoloModel(island.kind, () => strings().museum.holo[island.kind] ?? island.caption, island.year, island.color, pedestal);
        model.group.position.set(island.x, 0, island.z); scene.add(model.group);
        return model;
    });

    const portal = new THREE.Group(); portal.position.set(0, 2.15, -28.6); scene.add(portal);
    const rings = [new THREE.Mesh(new THREE.TorusGeometry(2, 0.07, 16, 96), neonCyan), new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.045, 16, 96), neonOrange), new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.03, 16, 96), neonViolet)];
    rings.forEach(r => portal.add(r));
    portal.add(new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ color: 0x3a1f7a, transparent: true, opacity: 0.55 })));
    const portalLight = new THREE.PointLight(0x62e3ff, 4.5, 9, 2); portalLight.position.set(0, 2.15, -27.5); scene.add(portalLight);
    floaters.push({ mesh: rings[0], baseY: 0, spin: 0.25, phase: 0 }, { mesh: rings[1], baseY: 0, spin: -0.4, phase: 0 }, { mesh: rings[2], baseY: 0, spin: 0.7, phase: 0 });
    const portalCore = portal.children[3] as THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;

    const dustCount = 600;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) { dustPos[i * 3] = (Math.random() - 0.5) * 24; dustPos[i * 3 + 1] = Math.random() * 4.4; dustPos[i * 3 + 2] = -30 + Math.random() * 42; }
    const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9a8, size: 0.025, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(dust);

    return { box, floaters, dust, steel, holos, portalCore, portalLight };
}

export function MuseumExperience({ paused = false }: Props) {
    const progress = useProgress();
    const s = useT();
    const localize = useLocalize();
    const { traveller, journal, discovered, score, discover, addToJournal, challenges, recordChallenge, startedAt } = progress;
    const mountRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ x: 0, z: 10, heading: 0 });
    const [nearby, setNearby] = useState<string | null>(null);
    const [selected, setSelected] = useState<Selection | null>(null);
    const [revealing, setRevealing] = useState<string | null>(null);
    const [webglError, setWebglError] = useState(false);
    const [soundOn, setSoundState] = useState(isSoundOn);
    const [challenge, setChallenge] = useState<Challenge | null>(null);
    const [hunt, setHunt] = useState<{ challenge: HuntChallenge; endsAt: number } | null>(null);
    const [now, setNow] = useState(Date.now());
    const [finale, setFinale] = useState(false);
    const [talker, setTalker] = useState<{ npc: Npc; line: string } | null>(null);
    const [nearSpin, setNearSpin] = useState(false);
    const navigate = useNavigate();
    const openSpin = useCallback(() => { if (!pausedRef.current) navigate('/spin'); }, [navigate]);
    const openSpinRef = useRef(openSpin); openSpinRef.current = openSpin;
    const keys = useRef(new Set<string>());
    const exhibitsRef = useRef<Exhibit[]>([]);
    const displaysRef = useRef(new Map<string, AchievementDisplay>());
    const discoveredRef = useRef(discovered); discoveredRef.current = discovered;
    const huntRef = useRef(hunt); huntRef.current = hunt;
    const revealTimer = useRef(0);
    const pausedRef = useRef(paused); pausedRef.current = paused;
    const overlayOpen = Boolean(selected || challenge || finale);
    const ambienceRef = useRef<Ambience | null>(null);
    const soundOnRef = useRef(soundOn); soundOnRef.current = soundOn;

    // The soundscape can only start after the visitor interacts with the page (browser autoplay rules).
    useEffect(() => {
        const start = () => {
            if (!ambienceRef.current) ambienceRef.current = createAmbience();
            ambienceRef.current?.setActive(!pausedRef.current && soundOnRef.current);
        };
        window.addEventListener('pointerdown', start); window.addEventListener('keydown', start);
        return () => { window.removeEventListener('pointerdown', start); window.removeEventListener('keydown', start); ambienceRef.current?.dispose(); ambienceRef.current = null; };
    }, []);
    useEffect(() => { ambienceRef.current?.setActive(!paused && soundOn); }, [paused, soundOn]);
    // Murmurs when someone talks (the approach ping is played from the render loop).
    const talkerId = talker?.npc.id;
    useEffect(() => { if (talkerId && !pausedRef.current) sfx.talk(); }, [talkerId]);
    useEffect(() => { if (challenge) sfx.challenge(); }, [challenge]);

    useEffect(() => () => window.clearTimeout(revealTimer.current), []);

    useEffect(() => {
        // The soundtrack plays at full volume while exploring and dips under pages and cards.
        setMusic(!soundOn ? 'off' : paused || overlayOpen ? 'ducked' : 'full');
    }, [paused, soundOn, overlayOpen]);

    // A running hunt ticks once a second and fails when time is up.
    useEffect(() => {
        if (!hunt) return;
        let lastTick = -1;
        const timer = window.setInterval(() => {
            const t = Date.now(); setNow(t);
            const left = Math.ceil((hunt.endsAt - t) / 1000);
            if (left !== lastTick && left > 0 && left <= 10) sfx.tick(left <= 5);
            lastTick = left;
            if (t >= hunt.endsAt) { sfx.wrong(); recordChallenge(hunt.challenge.id, false, hunt.challenge.points); setHunt(null); }
        }, 250);
        return () => window.clearInterval(timer);
    }, [hunt, recordChallenge]);

    // The first visit unlocks the achievement: the 3D display plays its era's reveal,
    // then the unlock card opens. Later visits open the card quietly.
    const openExhibit = useCallback((exhibit: TimelineEvent) => {
        if (revealing) return;
        const gained = discover(exhibit.id);
        if (gained <= 0) { setSelected({ event: exhibit, mode: 'view', gained: 0 }); return; }
        // Finding an exhibit of the hunted field wins the running hunt.
        const running = huntRef.current;
        if (running && exhibit.category === running.challenge.category && Date.now() < running.endsAt) {
            recordChallenge(running.challenge.id, true, running.challenge.points); setHunt(null); sfx.right();
        }
        displaysRef.current.get(exhibit.id)?.setRevealed(true, true);
        setRevealing(exhibit.id);
        const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(1100, eraOf(exhibit).revealSeconds * 650);
        revealTimer.current = window.setTimeout(() => {
            setRevealing(null);
            setSelected({ event: exhibit, mode: 'unlock', gained });
        }, delay);
    }, [discover, revealing, recordChallenge]);

    // Closing an unlock card may start a challenge; closing 2046 ends the chapter.
    const closeCard = useCallback(() => {
        const current = selected; setSelected(null);
        if (!current) return;
        if (current.event.id === FINALE_ID) { setFinale(true); return; }
        if (current.mode !== 'unlock' || huntRef.current) return;
        const next = rollChallenge(current.event, startedAt, discoveredRef.current, challenges);
        if (next) setChallenge(next);
    }, [selected, startedAt, challenges]);

    const toggleSound = () => setSoundState(on => { setSoundOn(!on); if (!on) { setMusic('full'); resumeMusic(); } else setMusic('off'); return !on; });

    const interact = useCallback(() => {
        if (selected) { closeCard(); return; }
        const match = exhibitsRef.current.map(item => ({ item, distance: Math.hypot(item.position.x - position.x, item.position.z - position.z) })).filter(item => item.distance < 4).sort((a, b) => a.distance - b.distance)[0];
        if (match) openExhibit(match.item);
    }, [position, selected, openExhibit, closeCard]);

    useEffect(() => {
        const host = mountRef.current; if (!host) return;
        let renderer: THREE.WebGLRenderer;
        try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
        catch { setWebglError(true); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); renderer.setSize(host.clientWidth, host.clientHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.78; host.appendChild(renderer.domElement);
        const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07061a); scene.fog = new THREE.FogExp2(0x0b0820, 0.028);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture; scene.environmentIntensity = 0.18;
        const camera = new THREE.PerspectiveCamera(70, host.clientWidth / host.clientHeight, 0.1, 90); camera.position.set(0, 1.68, 10); camera.rotation.order = 'YXZ';
        scene.add(new THREE.HemisphereLight(0xc9bcff, 0x1a0f2a, 0.7));
        const { floaters, dust, steel, holos, portalCore, portalLight } = buildGallery(scene, anisotropy);
        const crowd = buildNpcs(scene);
        // The Lucky Time Spin monument stands in the middle of the second gallery.
        const statue = buildSpinStatue(steel); scene.add(statue.group);
        const composer = new EffectComposer(renderer);
        composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        composer.setSize(host.clientWidth, host.clientHeight);
        composer.addPass(new RenderPass(scene, camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(host.clientWidth, host.clientHeight), 0.2, 0.32, 0.92);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0, pitch = 0, bobTime = 0, stepPhase = 0, lastMix = 0;
        const canvas = renderer.domElement;
        // A click (not a drag) on the monument opens the Lucky Time Spin.
        const raycaster = new THREE.Raycaster(); raycaster.far = 9;
        const pointsAtStatue = (e: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            raycaster.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
            return raycaster.intersectObject(statue.hit, false).length > 0;
        };
        const onDown = (e: PointerEvent) => { dragging = true; lastX = downX = e.clientX; lastY = downY = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
        const onMove = (e: PointerEvent) => {
            if (!dragging) { if (e.pointerType === 'mouse') canvas.style.cursor = pointsAtStatue(e) ? 'pointer' : 'grab'; return; }
            camera.rotation.y += (e.clientX - lastX) * 0.004;
            pitch = Math.max(-0.6, Math.min(0.6, pitch + (e.clientY - lastY) * 0.003));
            lastX = e.clientX; lastY = e.clientY;
        };
        const onUp = (e: PointerEvent) => {
            const wasClick = dragging && e.type === 'pointerup' && Math.hypot(e.clientX - downX, e.clientY - downY) < 6;
            dragging = false; canvas.style.cursor = 'grab';
            if (wasClick && pointsAtStatue(e)) openSpinRef.current();
        };
        canvas.style.cursor = 'grab'; canvas.style.touchAction = 'none';
        canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);

        const exhibits: Exhibit[] = TIMELINE_EVENTS.map((event, i) => ({ ...event, position: new THREE.Vector3(ANCHORS[i][0], 0, ANCHORS[i][1]) }));
        exhibitsRef.current = exhibits;
        // Each achievement is shown in the style of its era (see src/game/achievements).
        const kit = createDisplayKit(anisotropy, steel);
        const displays = new Map<string, AchievementDisplay>();
        exhibits.forEach((exhibit, i) => {
            const display = buildAchievementDisplay(exhibit, PLACEMENTS[i], kit);
            display.setRevealed(Boolean(discoveredRef.current[exhibit.id]), false);
            scene.add(display.group); displays.set(exhibit.id, display);
        });
        displaysRef.current = displays;
        // Hologram projectors stand on the floor, so the player walks around them.
        const projectorSolids = exhibits.filter(e => eraOf(e).id === 'future').map(e => {
            const d = displays.get(e.id)!.group.position; return { x: d.x, z: d.z, w: 1.3, d: 1.3 };
        });

        const solid = [
            ...projectorSolids,
            { x: -12.6, z: -9, w: 0.5, d: 43 }, { x: 12.6, z: -9, w: 0.5, d: 43 },
            { x: 0, z: 12.4, w: 25, d: 0.5 }, { x: 0, z: -30.5, w: 25, d: 0.5 },
            ...[-13.5, -5.2].flatMap(z => [{ x: -8.8, z, w: 7.6, d: 0.5 }, { x: 8.8, z, w: 7.6, d: 0.5 }]),
            ...ISLANDS.map(i => ({ x: i.x, z: i.z, w: 1.5, d: 1.5 })),
            { x: SPIN_STATUE.x, z: SPIN_STATUE.z, w: SPIN_STATUE.footprint, d: SPIN_STATUE.footprint },
        ];
        // Everything that hums: island holograms and future-era projectors.
        const holoSpots: [number, number][] = [[SPIN_STATUE.x, SPIN_STATUE.z], ...ISLANDS.map(i => [i.x, i.z] as [number, number]), ...projectorSolids.map(p => [p.x, p.z] as [number, number])];
        let frame = 0, lastMap = 0, last = 0, lastPing = '', alive = true;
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
            const canMove = (x: number, z: number) => x > -11.45 && x < 11.45 && z > -29.1 && z < 11.1 && !solid.some(w => Math.abs(x - w.x) < w.w / 2 + 0.33 && Math.abs(z - w.z) < w.d / 2 + 0.33)
                && !crowd.npcs.some(n => Math.hypot(x - n.position.x, z - n.position.z) < 0.6);
            const fromX = camera.position.x, fromZ = camera.position.z;
            if (canMove(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
            if (canMove(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
            const walking = forward !== 0 || strafe !== 0;
            // Footsteps on the marble, twice per stride (only while actually moving).
            if (walking && (fromX !== camera.position.x || fromZ !== camera.position.z)) {
                const running = held.has('Shift');
                const prev = Math.floor(stepPhase / Math.PI);
                stepPhase += dt * (running ? 13 : 9);
                if (Math.floor(stepPhase / Math.PI) !== prev) sfx.step(running);
            }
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
            const t = now / 1000;
            kit.time.value = t;
            displays.forEach(d => d.update(t, reducedMotion ? 1 : dt));
            holos.forEach(h => h.update(reducedMotion ? 0 : t));
            crowd.update(dt, t, camera.position);
            const statueDist = Math.hypot(camera.position.x - SPIN_STATUE.x, camera.position.z - SPIN_STATUE.z);
            statue.update(reducedMotion ? 0 : t, reducedMotion ? 0 : dt, Math.max(0, Math.min(1, 1 - (statueDist - 1.6) / 3)));
            setNearSpin(statueDist < SPIN_STATUE.reach);
            // Once 2046 is found the portal wakes up and the rift starts to pulse.
            const open = Boolean(discoveredRef.current[FINALE_ID]);
            if (open) {
                for (const f of floaters) if (!f.baseY) f.mesh.rotation.z += f.spin * dt * 3;
                portalCore.material.color.setHSL(0.72 + Math.sin(t * 0.7) * 0.08, 0.8, 0.35 + Math.sin(t * 2.1) * 0.08);
                portalCore.material.opacity = 0.75 + Math.sin(t * 3) * 0.15;
                portalLight.intensity = 6 + Math.sin(t * 2.4) * 1.2;
            }
            const speaker = crowd.npcs.map(n => ({ n, d: Math.hypot(camera.position.x - n.position.x, camera.position.z - n.position.z) })).sort((a, b) => a.d - b.d)[0];
            const talking = speaker && speaker.d < 2.2 ? speaker.n : null;
            setTalker(cur => (cur?.npc === talking ? cur : talking ? { npc: talking, line: talking.lines[Math.floor(t / 6) % talking.lines.length] } : null));
            const closest = exhibits.map(e => ({ e, d: Math.hypot(camera.position.x - e.position.x, camera.position.z - e.position.z) })).sort((a, b) => a.d - b.d)[0];
            const nearId = closest && closest.d < 3.6 ? closest.e.id : null;
            if (nearId && nearId !== lastPing) playApproach(eraOf(closest!.e).id);
            lastPing = nearId ?? '';
            setNearby(nearId);
            if (!pausedRef.current) composer.render();
            if (now - lastMix > 150 && ambienceRef.current) {
                lastMix = now;
                const px = camera.position.x, pz = camera.position.z;
                const holoDist = Math.min(...holoSpots.map(([x, z]) => Math.hypot(px - x, pz - z)));
                ambienceRef.current.setMix({
                    holo: Math.max(0, 1 - holoDist / 4.5),
                    portal: Math.max(0, 1 - Math.hypot(px, pz + 28.6) / 12),
                    portalOpen: Boolean(discoveredRef.current[FINALE_ID]),
                });
            }
            if (now - lastMap > 120) { lastMap = now; setPosition({ x: camera.position.x, z: camera.position.z, heading: camera.rotation.y }); }
            frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
        const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight); composer.setSize(host.clientWidth, host.clientHeight); bloom.resolution.set(host.clientWidth, host.clientHeight); };
        const observer = new ResizeObserver(resize); observer.observe(host);
        return () => {
            alive = false; cancelAnimationFrame(frame); observer.disconnect();
            canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
            composer.dispose(); crowd.dispose(); statue.dispose(); holos.forEach(h => h.dispose()); envTexture.dispose(); pmrem.dispose(); dust.geometry.dispose(); (dust.material as THREE.Material).dispose();
            renderer.dispose();
            displays.forEach(d => d.dispose()); kit.poolTexture.dispose();
            scene.traverse(obj => { if (obj instanceof THREE.Points && obj !== dust) { obj.geometry.dispose(); (obj.material as THREE.Material).dispose(); } });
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
            if (soundOn) resumeMusic();
            keys.current.add(event.key);
            if ((event.key === 'Enter' || event.key.toLowerCase() === 'f') && nearby && !overlayOpen && !revealing) {
                const exhibit = exhibitsRef.current.find(item => item.id === nearby);
                if (exhibit) openExhibit(exhibit);
            }
            else if ((event.key === 'Enter' || event.key.toLowerCase() === 'f') && nearSpin && !nearby && !overlayOpen && !revealing) openSpin();
            if (event.key === 'Escape' && selected) closeCard();
        };
        const up = (event: KeyboardEvent) => keys.current.delete(event.key);
        const blur = () => keys.current.clear();
        window.addEventListener('keydown', down, { passive: false }); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
    }, [nearby, nearSpin, selected, overlayOpen, revealing, openExhibit, openSpin, closeCard, soundOn]);

    const hold = (key: string, pressed: boolean) => { if (pressed) { keys.current.add(key); if (soundOn) resumeMusic(); } else keys.current.delete(key); };
    const nearestExhibit = nearby ? TIMELINE_EVENTS.find(item => item.id === nearby) : null;
    const toMap = (x: number, z: number) => ({ left: `${Math.max(4, Math.min(96, ((x + 12.6) / 25.2) * 100))}%`, top: `${Math.max(3, Math.min(97, ((12.4 - z) / 42.9) * 100))}%` });
    const found = Object.keys(discovered).length;

    // NPC lines are stored in English; show the same line in the visitor's language.
    const talkerText = talker ? { role: s.npcs[talker.npc.id]?.role ?? talker.npc.role, line: s.npcs[talker.npc.id]?.lines[talker.npc.lines.indexOf(talker.line)] ?? talker.line } : null;

    return <section className="museum-game" aria-label={s.museum.aria}>
        <div className="museum-canvas" ref={mountRef} />
        {webglError && <div className="museum-fallback">{s.museum.webgl}</div>}
        <div className="museum-hud">
            <div className="museum-brand"><span>◈</span><div>{s.museum.brand}<small>{s.museum.visitor(traveller.toUpperCase() || s.museum.unknown)} · {s.museum.collection}</small></div></div>
            <button className={`museum-sound${soundOn ? " is-on" : ""}`} onClick={toggleSound} aria-pressed={soundOn} aria-label={s.museum.soundAria}>{soundOn ? s.museum.soundOn : s.museum.soundOff}</button>
            <Link className="museum-spin" to="/spin" aria-label={s.spin.hudAria}>{s.spin.hud}</Link>
            <Link className="museum-score" to="/profile" aria-label={s.museum.scoreAria(score.toLocaleString())}>
                <span>{s.museum.score}</span><strong>{score.toLocaleString()}</strong>
                <small>{String(found).padStart(2, '0')} / {TIMELINE_EVENTS.length} {s.museum.discoveredProfile}</small>
            </Link>
        </div>
        <aside className="museum-map" aria-label={s.museum.mapAria}>
            <div className="map-title"><span>{s.museum.mapTitle}</span><span className="map-count">{String(found).padStart(2, '0')} / {TIMELINE_EVENTS.length} {s.museum.found}</span><b>{s.museum.north}</b></div>
            <div className="map-floor">
                <div className="map-room map-past"><span>{s.museum.mapRooms.past}</span><small>2006 — 2014</small></div>
                <div className="map-room map-center"><span>{s.museum.mapRooms.center}</span><small>2016 — 2024</small></div>
                <div className="map-room map-future"><span>{s.museum.mapRooms.future}</span><small>2026 — 2046</small></div>
                <Link className="map-spin" to="/spin" style={toMap(SPIN_STATUE.x, SPIN_STATUE.z)} title={s.spin.title} aria-label={s.spin.hudAria}>⟲</Link>
                <i className="map-player" style={{ ...toMap(position.x, position.z), transform: `translate(-50%, -50%) rotate(${Math.PI + position.heading}rad)` }}><b>▲</b></i>
                {TIMELINE_EVENTS.map((event, index) => <i key={event.id} className={`map-exhibit is-${rarityOf(event)}${isMilestone(event.id) ? ' is-milestone' : ''}${discovered[event.id] ? ' is-found' : ''}`} style={toMap(ANCHORS[index][0], ANCHORS[index][1])} title={`${String(index + 1).padStart(2, '0')} · ${yearText(event)} · ${event.title}`} aria-label={`Map marker ${index + 1}, ${event.title}`}>{String(index + 1).padStart(2, '0')}</i>)}
            </div>
            <div className="map-legend"><i /> {s.museum.legend.you} <i className="legend-exhibit" /> {s.museum.legend.exhibit} <i className="legend-found" /> {s.museum.legend.found} <i className="legend-milestone" /> {s.museum.legend.key}</div>
        </aside>
        <div className="museum-hint"><span>↑ ↓</span> {s.museum.hint.walk} <span>← →</span> {s.museum.hint.turn} <span>{s.museum.hint.drag}</span> {s.museum.hint.look} <span>F</span> {s.museum.hint.inspect} <b>{nearestExhibit ? `· ${yearText(nearestExhibit)} / ${localize(nearestExhibit).title}` : `· ${s.museum.hint.explore}`}</b></div>
        <div className="museum-pad" aria-label={s.museum.touchAria}>{[['ArrowUp', '↑'], ['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']].map(([key, glyph]) => <button key={key} aria-label={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold(key, true); }} onPointerUp={() => hold(key, false)} onPointerCancel={() => hold(key, false)}>{glyph}</button>)}</div>
        {hunt && <div className="hunt-timer" role="timer" aria-live="off"><span>⟁ {s.museum.rift}</span><strong>{Math.max(0, Math.ceil((hunt.endsAt - now) / 1000))}s</strong><small>{s.museum.findAny(s.categoriesInline[hunt.challenge.category])}</small></div>}
        {talker && !overlayOpen && <div className={`npc-bubble npc-${talker.npc.id}`} aria-live="polite"><b>{talker.npc.name}</b><small>{talkerText!.role}</small><p>{talkerText!.line}</p></div>}
        {nearSpin && !nearby && !overlayOpen && !revealing && <button className="inspect-prompt spin-prompt" onClick={openSpin}>{s.spin.statuePrompt} <b>↵</b></button>}
        {nearby && !overlayOpen && !revealing && <button className={`inspect-prompt era-${eraOf(nearestExhibit!).id}`} onClick={interact}>{discovered[nearby] ? s.museum.view : `${s.museum.discover[eraOf(nearestExhibit!).id]} · +100`} <b>↵</b></button>}
        {selected && <AchievementCard key={selected.event.id + selected.mode} event={selected.event} mode={selected.mode} pointsGained={selected.gained}
            inJournal={journal.includes(selected.event.id)} onJournal={() => addToJournal(selected.event.id)} onClose={closeCard} />}
        {challenge && <ChallengeCard key={challenge.id} challenge={challenge}
            onResult={won => recordChallenge(challenge.id, won, challenge.points)}
            onHunt={accepted => {
                if (challenge.kind === 'hunt') {
                    if (accepted) { sfx.rift(); setNow(Date.now()); setHunt({ challenge, endsAt: Date.now() + challenge.seconds * 1000 }); }
                    else recordChallenge(challenge.id, false, challenge.points);
                }
                setChallenge(null);
            }}
            onClose={() => setChallenge(null)} />}
        {finale && <Finale found={found} total={TIMELINE_EVENTS.length} onClose={() => setFinale(false)} />}
    </section>;
}
