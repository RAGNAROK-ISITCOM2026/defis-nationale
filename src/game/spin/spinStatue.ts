import * as THREE from 'three';
import { onLangChange, t as strings } from '../../i18n/i18n';
import { SPIN_YEARS } from './spin.ts';

/**
 * The Lucky Time Spin monument: a tall wheel of years (2006–2046) on a stepped
 * plinth, ringed by orbiting halos. Clicking it, or pressing Enter beside it,
 * opens /spin. Built from the same materials as the galleries: dark steel,
 * orange/cyan neon and additive holographic glow.
 */
export const SPIN_STATUE = { x: 0, z: -9.35, footprint: 2.3, reach: 3 } as const;

export type SpinStatue = {
    group: THREE.Group;
    /** Invisible volume used for click detection. */
    hit: THREE.Mesh;
    /** `awake` (0–1) speeds the wheel up when the visitor is close. */
    update: (t: number, dt: number, awake: number) => void;
    dispose: () => void;
};

const GOLD = '#ffb45a';
const CYAN = '#62e3ff';
const WHEEL_R = 1.05;
const HUB_Y = 2.05;

/** The face of the wheel: 41 wedges with their years, gold for history, cyan for the imagined future. */
function wheelFace() {
    const size = 1024, c = size / 2, r = c - 6;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const seg = (Math.PI * 2) / SPIN_YEARS.length;
    ctx.fillStyle = '#0a0820'; ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill();
    SPIN_YEARS.forEach((year, i) => {
        const future = year >= 2026;
        const a0 = -Math.PI / 2 + i * seg - seg / 2, a1 = a0 + seg;
        const grad = ctx.createRadialGradient(c, c, r * 0.3, c, c, r);
        grad.addColorStop(0, future ? '#062636' : '#2a1606');
        grad.addColorStop(1, i % 2 ? (future ? '#0d4d66' : '#5c3410') : (future ? '#0a3a50' : '#4a2a0c'));
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a0, a1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = future ? '#62e3ff88' : '#ffb45a88'; ctx.lineWidth = 2; ctx.stroke();
        ctx.lineWidth = 10; ctx.strokeStyle = future ? CYAN : '#ffcf8a'; ctx.beginPath(); ctx.arc(c, c, r - 4, a0, a1); ctx.stroke();
        ctx.save();
        ctx.translate(c, c); ctx.rotate(a0 + seg / 2);
        ctx.fillStyle = future ? '#c9f6ff' : '#ffe3b8';
        ctx.font = '600 27px "DM Mono", monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.shadowColor = future ? CYAN : GOLD; ctx.shadowBlur = 8;
        ctx.fillText(String(year), r - 22, 0);
        ctx.restore();
    });
    // Ticks and the inner hub.
    ctx.lineWidth = 3;
    for (let i = 0; i < SPIN_YEARS.length; i++) {
        const a = -Math.PI / 2 + i * seg;
        ctx.strokeStyle = '#ffffffaa'; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * (r * 0.33), c + Math.sin(a) * (r * 0.33)); ctx.lineTo(c + Math.cos(a) * (r * 0.38), c + Math.sin(a) * (r * 0.38)); ctx.stroke();
    }
    const hub = ctx.createRadialGradient(c, c, 0, c, c, r * 0.3);
    hub.addColorStop(0, '#3b2a7a'); hub.addColorStop(1, '#120c2e');
    ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(c, c, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#b98cff'; ctx.stroke();
    ctx.fillStyle = '#f3ecff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 120px "DM Mono", monospace'; ctx.shadowColor = '#b98cff'; ctx.shadowBlur = 24;
    ctx.fillText('⟲', c, c - 18);
    ctx.font = '500 26px "DM Mono", monospace'; ctx.shadowBlur = 6;
    ctx.fillText('2006 · 2046', c, c + 72);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
}

/** The floating title above the monument, redrawn when the language changes. */
function titleTexture() {
    const s = strings().spin;
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(220, 0, 804, 0); grad.addColorStop(0, '#ffcf8a'); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, '#8ff0ff');
    ctx.font = '700 84px Orbitron, "DM Mono", monospace'; ctx.fillStyle = grad; ctx.shadowColor = '#ff9a4a'; ctx.shadowBlur = 22;
    ctx.fillText(s.statueTitle, 512, 112);
    ctx.font = '34px "DM Mono", monospace'; ctx.fillStyle = '#d8fbff'; ctx.shadowColor = CYAN; ctx.shadowBlur = 10;
    ctx.fillText(s.statueSub, 512, 192);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function buildSpinStatue(steel: THREE.Material): SpinStatue {
    const group = new THREE.Group(); group.position.set(SPIN_STATUE.x, 0, SPIN_STATUE.z);
    const glow = (color: string, k = 1.25) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
    const goldNeon = glow(GOLD), cyanNeon = glow(CYAN), violetNeon = glow('#b98cff', 1.1);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1830, roughness: 0.28, metalness: 0.92 });
    const add = <T extends THREE.Object3D>(obj: T) => { group.add(obj); return obj; };

    // Stepped octagonal plinth with neon seams, gold (history) on one half, cyan (futures) on the other.
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.12, 0.32, 8), dark)).position.y = 0.16;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.86, 0.26, 8), steel)).position.y = 0.45;
    for (const [mat, start] of [[goldNeon, Math.PI / 2], [cyanNeon, -Math.PI / 2]] as const) {
        const seam = add(new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.022, 6, 48, Math.PI), mat));
        seam.rotation.set(Math.PI / 2, 0, start); seam.position.y = 0.03;
        const top = add(new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.016, 6, 48, Math.PI), mat));
        top.rotation.set(Math.PI / 2, 0, start); top.position.y = 0.325;
    }
    const lens = add(new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#b98cff').multiplyScalar(0.7), transparent: true, opacity: 0.6 })));
    lens.rotation.x = -Math.PI / 2; lens.position.y = 0.585;

    // Column and cradle holding the wheel.
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.45, 12), dark)).position.y = 0.8;
    const frame = add(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R + 0.13, 0.05, 10, 96), dark)); frame.position.y = HUB_Y;
    const frameNeon = add(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R + 0.19, 0.014, 6, 96), violetNeon)); frameNeon.position.y = HUB_Y;
    for (const side of [-1, 1]) {
        const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.1), dark));
        arm.position.set(side * 0.62, 1.12, 0); arm.rotation.z = side * 0.5;
    }
    const axle = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 16), steel)); axle.rotation.x = Math.PI / 2; axle.position.y = HUB_Y;

    // The wheel itself: two printed faces and a glowing rim. It turns slowly, faster when someone is close.
    const wheel = add(new THREE.Group()); wheel.position.y = HUB_Y;
    const faceTex = wheelFace();
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, side: THREE.FrontSide });
    const front = new THREE.Mesh(new THREE.CircleGeometry(WHEEL_R, 96), faceMat); front.position.z = 0.045; wheel.add(front);
    const back = new THREE.Mesh(new THREE.CircleGeometry(WHEEL_R, 96), faceMat); back.position.z = -0.045; back.rotation.y = Math.PI; wheel.add(back);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.09, 96, 1, true), steel); rim.rotation.x = Math.PI / 2; wheel.add(rim);
    const rimNeon = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.018, 6, 96), goldNeon); wheel.add(rimNeon);

    // The pointer, always at the top, like on the Lucky Time Spin page.
    const pointer = add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 3), glow('#ff8a3d', 1.4)));
    pointer.rotation.z = Math.PI; pointer.position.y = HUB_Y + WHEEL_R + 0.24;

    // Two orbiting halos of time.
    const halos = [
        { mesh: add(new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.012, 6, 120), cyanNeon)), tilt: 0.5, speed: 0.35 },
        { mesh: add(new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.01, 6, 120), goldNeon)), tilt: -0.65, speed: -0.5 },
    ];
    halos.forEach(h => { h.mesh.position.y = HUB_Y; });

    // Sparks drifting up through the halo.
    const sparkCount = 90;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkSeed = Array.from({ length: sparkCount }, () => ({ a: Math.random() * Math.PI * 2, r: 0.9 + Math.random() * 0.8, y: Math.random() * 3.2, v: 0.15 + Math.random() * 0.3 }));
    const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparks = add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd9a8, size: 0.035, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })));

    // Floating title, always facing the visitor.
    const title = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: titleTexture(), transparent: true, depthWrite: false })));
    title.scale.set(2.4, 0.6, 1); title.position.y = 3.85;
    const stopLang = onLangChange(() => { title.material.map?.dispose(); title.material.map = titleTexture(); title.material.needsUpdate = true; });

    const light = add(new THREE.PointLight(0xffb36a, 2.6, 7, 2)); light.position.set(0, HUB_Y, 1.2);
    const backLight = add(new THREE.PointLight(0x62e3ff, 1.8, 6, 2)); backLight.position.set(0, HUB_Y, -1.2);

    // A generous invisible cylinder makes the whole monument clickable.
    const hit = add(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 4, 12), new THREE.MeshBasicMaterial({ visible: false })));
    hit.position.y = 2;

    let speed = 0.25;
    const update = (t: number, dt: number, awake: number) => {
        speed += ((0.25 + awake * 1.6) - speed) * Math.min(1, dt * 2);
        wheel.rotation.z -= speed * dt;
        halos.forEach((h, i) => { h.mesh.rotation.set(Math.PI / 2 + h.tilt, t * h.speed, i ? t * 0.2 : -t * 0.15); });
        frameNeon.scale.setScalar(1 + Math.sin(t * 2.2) * 0.008 * (1 + awake));
        pointer.position.y = HUB_Y + WHEEL_R + 0.24 + Math.sin(t * 3) * 0.02;
        title.position.y = 3.85 + Math.sin(t * 1.3) * 0.05;
        light.intensity = 2.4 + awake * 1.4 + Math.sin(t * 2.4) * 0.3;
        sparkSeed.forEach((s, i) => {
            const y = (s.y + t * s.v) % 3.4;
            sparkPos[i * 3] = Math.cos(s.a + t * 0.3) * s.r; sparkPos[i * 3 + 1] = 0.6 + y; sparkPos[i * 3 + 2] = Math.sin(s.a + t * 0.3) * s.r;
        });
        sparkGeo.attributes.position.needsUpdate = true;
    };

    const dispose = () => {
        stopLang();
        title.material.map?.dispose(); title.material.dispose();
        sparkGeo.dispose(); (sparks.material as THREE.Material).dispose();
        faceTex.dispose();
    };
    return { group, hit, update, dispose };
}
