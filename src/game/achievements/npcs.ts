import * as THREE from 'three';

/**
 * Museum visitors and a holographic guide: human-proportioned people in modern clothes
 * (jackets, hoodies, jeans, sneakers) built from smooth shapes, with a jointed walk cycle
 * (hips, knees, shoulders, elbows). They follow patrol loops, stop and turn toward the
 * player when spoken to, wave, and share hints.
 */
export type NpcInfo = { id: string; name: string; role: string; lines: string[] };

type Hair = 'short' | 'long' | 'bun' | 'curly' | 'cap';
type Outfit = {
    height: number; build: number;
    skin: number; hair: number; hairStyle: Hair;
    shirt: number; jacket: number | null; coat?: boolean; hood?: boolean;
    pants: number; shoes: number; sole?: number;
    backpack?: number; glasses?: boolean; headphones?: number; scarf?: number; lanyard?: boolean; skirt?: boolean;
    holo?: boolean;
};
type NpcDef = NpcInfo & { path: [number, number][]; speed: number; look: Outfit };

const NPC_DEFS: NpcDef[] = [
    {
        id: 'ada', name: 'Ada', role: 'Holographic guide', speed: 0.9,
        look: { height: 1.72, build: 0.95, skin: 0x9ff0ff, hair: 0x62e3ff, hairStyle: 'bun', shirt: 0x62e3ff, jacket: 0x3fb8ff, pants: 0x3fb8ff, shoes: 0x9ff0ff, lanyard: true, holo: true },
        path: [[-1.6, 9], [-1.6, -3.6], [1.6, -3.6], [1.6, 9]],
        lines: [
            'Welcome to the Human Archive. Every display is waiting to be discovered: walk up and press F.',
            'Each era speaks its own language: stone, cathode rays, glass and light.',
            'Challenges appear when you least expect them. Answer well and your score jumps.',
            'The futures wing is beyond the second arch. Its last door leads somewhere no one has been.',
        ],
    },
    {
        id: 'yasmine', name: 'Yasmine', role: 'History student', speed: 0.75,
        look: { height: 1.66, build: 0.92, skin: 0xc68e6a, hair: 0x2a1a12, hairStyle: 'long', shirt: 0xf3efe6, jacket: 0x5b7fa6, pants: 0x2d3a55, shoes: 0xf2f2f2, sole: 0xffffff, backpack: 0xb85c3c },
        path: [[-8, 9.5], [-8, -3.6], [-2.5, -3.6], [-2.5, 9.5]],
        lines: [
            'I am writing my thesis on 2012: the Higgs boson and CRISPR in the same year!',
            'The 2006 screen powers on just like my grandparents’ old monitor.',
            'Did you know the BICEP2 signal turned out to be space dust?',
        ],
    },
    {
        id: 'omar', name: 'Omar', role: 'Quantum engineer', speed: 0.85,
        look: { height: 1.8, build: 1.05, skin: 0x8d5a3b, hair: 0x141010, hairStyle: 'short', shirt: 0xdfe7f2, jacket: 0x2b2f3a, pants: 0x4a4038, shoes: 0x3a2618, sole: 0x1a120c, glasses: true, lanyard: true },
        path: [[8, -6.6], [8, -12.3], [2.4, -12.3], [2.4, -6.6]],
        lines: [
            'Transformers in 2017… everything after that grew from one paper.',
            'Wait until you reach 2034. My whole field changed overnight.',
            'Someone outside keeps sending records to the journal with curl. Strange times.',
        ],
    },
    {
        id: 'lina', name: 'Lina', role: 'Archivist of the Resistance', speed: 0.7,
        look: { height: 1.7, build: 0.94, skin: 0xe0b08a, hair: 0x6b3b1e, hairStyle: 'curly', shirt: 0x1d1d22, jacket: 0x6b5a3e, coat: true, pants: 0x1f2128, shoes: 0x1a1410, sole: 0x0e0b08, scarf: 0x9c3b3b },
        path: [[-2.2, -15.2], [-2.2, -25.4], [2.2, -25.4], [2.2, -15.2]],
        lines: [
            'In 2045 we refused to rent our intelligence. This archive is what we built instead.',
            'The holograms here are recordings from the years ahead. Treat them gently.',
            'The portal at the end… they say it opened in 2046. Nobody knows what is on the other side.',
        ],
    },
    {
        id: 'karim', name: 'Karim', role: 'Young visitor', speed: 1.1,
        look: { height: 1.34, build: 0.85, skin: 0xb77a55, hair: 0x1d120b, hairStyle: 'cap', shirt: 0xffb347, jacket: 0xe8603c, hood: true, pants: 0x5a6b7d, shoes: 0x2f6fe0, sole: 0xffffff, headphones: 0x222831 },
        path: [[8.2, 9.5], [8.2, -3.6], [2.6, -3.6], [2.6, 9.5]],
        lines: [
            'The phone hologram spins! Have you seen the flying taxi in the last room?',
            'I found three exhibits already. Race you to the end!',
        ],
    },
];

export type Npc = NpcInfo & { position: THREE.Vector3 };

export type NpcCrowd = {
    npcs: Npc[];
    /** Moves everyone along; `player` makes nearby NPCs stop and face the player. */
    update: (dt: number, t: number, player: THREE.Vector3) => void;
    dispose: () => void;
};

/** A smooth body-segment profile turned around the Y axis (torso, coat…). */
function lathe(profile: [number, number][], phiStart = 0, phiLength = Math.PI * 2) {
    return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28, phiStart, phiLength);
}

type Rig = {
    root: THREE.Group; body: THREE.Group;
    hips: THREE.Group[]; knees: THREE.Group[]; shoulders: THREE.Group[]; elbows: THREE.Group[];
    head: THREE.Group;
};

/**
 * Builds one person at 1.75 m reference height (scaled to `look.height`).
 * Character faces +Z; its right side is -X.
 */
function buildPerson(look: Outfit, mat: (color: number, rough?: number, metal?: number) => THREE.Material, geos: THREE.BufferGeometry[]): Rig {
    const g = <T extends THREE.BufferGeometry>(geo: T) => { geos.push(geo); return geo; };
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(g(geo), m); o.position.set(x, y, z); o.castShadow = false; parent.add(o); return o;
    };
    const skin = mat(look.skin, 0.55), hair = mat(look.hair, 0.85), shirt = mat(look.shirt, 0.8);
    const jacket = look.jacket !== null ? mat(look.jacket, look.coat ? 0.75 : 0.6) : shirt;
    const pants = mat(look.pants, 0.85), shoes = mat(look.shoes, 0.5), sole = mat(look.sole ?? 0xeeeeee, 0.6);
    const dark = mat(0x16121a, 0.4);
    const w = look.build;

    const root = new THREE.Group();
    const body = new THREE.Group(); root.add(body);
    body.scale.setScalar(look.height / 1.75);

    // Pelvis and belt.
    const pelvis = mesh(new THREE.SphereGeometry(0.155, 20, 14), pants, body, 0, 0.95, 0); pelvis.scale.set(1.05 * w, 0.62, 0.72);
    mesh(new THREE.CylinderGeometry(0.158 * w, 0.158 * w, 0.035, 24), dark, body, 0, 1.0, 0).scale.z = 0.72;

    // Torso: a shaped t-shirt/shirt, and an open-front jacket over it.
    const torsoProfile: [number, number][] = [[0.148, 0], [0.152, 0.08], [0.158, 0.2], [0.178, 0.33], [0.19, 0.42], [0.175, 0.48], [0.12, 0.525], [0.055, 0.54], [0, 0.545]];
    const torso = mesh(lathe(torsoProfile), shirt, body, 0, 0.98, 0); torso.scale.set(w, 1, 0.66);
    if (look.jacket !== null) {
        const len = look.coat ? 0.42 : 0;
        const jp: [number, number][] = [[look.coat ? 0.2 : 0.162, -len], ...(look.coat ? [[0.175, -0.2] as [number, number]] : []), [0.164, 0.04], [0.17, 0.2], [0.19, 0.33], [0.2, 0.42], [0.186, 0.485], [0.13, 0.535], [0.07, 0.555]];
        const open = look.hood ? 0.0 : 0.42;
        const coat = mesh(lathe(jp, open, Math.PI * 2 - open * 2), jacket, body, 0, 0.98, 0);
        coat.scale.set(w, 1, 0.7); (coat.material as THREE.Material).side = THREE.DoubleSide;
        // Collar.
        const collar = mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 20, Math.PI * 1.5), jacket, body, 0, 1.51, -0.005);
        collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.75);
        if (look.hood) {
            const hood = mesh(new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), jacket, body, 0, 1.47, -0.085);
            hood.rotation.x = -1.9; hood.scale.set(1.05, 0.8, 0.7);
            // Hoodie strings and pocket.
            for (const x of [-0.035, 0.035]) mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), sole, body, x, 1.39, 0.125);
            mesh(new THREE.BoxGeometry(0.2, 0.09, 0.02), jacket, body, 0, 1.08, 0.115);
        }
        if (look.coat) {
            // Belt-line buttons on the open coat.
            for (const y of [1.2, 1.08]) for (const x of [-0.075, 0.075]) mesh(new THREE.SphereGeometry(0.009, 8, 6), dark, body, x, y, 0.125);
        }
    }
    if (look.scarf) {
        const scarfMat = mat(look.scarf, 0.95);
        const sc = mesh(new THREE.TorusGeometry(0.075, 0.03, 10, 24), scarfMat, body, 0, 1.5, 0.0); sc.rotation.x = Math.PI / 2;
        mesh(new THREE.BoxGeometry(0.07, 0.28, 0.03), scarfMat, body, 0.05, 1.35, 0.125).rotation.z = 0.08;
    }
    if (look.lanyard) {
        const cord = mat(0x2f6fe0, 0.6);
        mesh(new THREE.TorusGeometry(0.1, 0.005, 6, 24, Math.PI), cord, body, 0, 1.45, 0.07).rotation.set(0.25, 0, Math.PI);
        mesh(new THREE.BoxGeometry(0.06, 0.085, 0.006), mat(0xffffff, 0.4), body, 0, 1.3, 0.13);
    }
    if (look.backpack) {
        const bag = mat(look.backpack, 0.85);
        const pack = mesh(new THREE.CapsuleGeometry(0.12, 0.18, 6, 14), bag, body, 0, 1.25, -0.17); pack.scale.set(1.15, 1, 0.55);
        mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), bag, body, 0, 1.13, -0.23);
        for (const x of [-0.1, 0.1]) { const strap = mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), dark, body, x, 1.36, -0.02); strap.rotation.set(0, Math.PI / 2, 0); }
    }

    // Neck and head.
    mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.1, 14), skin, body, 0, 1.54, 0.0);
    const head = new THREE.Group(); head.position.set(0, 1.585, 0.01); body.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.1, 24, 18), skin, head, 0, 0.085, 0); skull.scale.set(0.9, 1.12, 1.0);
    const jaw = mesh(new THREE.SphereGeometry(0.075, 18, 12), skin, head, 0, 0.035, 0.02); jaw.scale.set(1, 0.9, 1);
    mesh(new THREE.ConeGeometry(0.017, 0.045, 10), skin, head, 0, 0.075, 0.104).rotation.x = Math.PI / 2;
    for (const x of [-0.033, 0.033]) {
        mesh(new THREE.SphereGeometry(0.013, 10, 8), mat(0xf6f3ee, 0.3), head, x, 0.1, 0.085);
        mesh(new THREE.SphereGeometry(0.0075, 8, 6), dark, head, x, 0.1, 0.096);
        mesh(new THREE.BoxGeometry(0.032, 0.006, 0.01), hair, head, x, 0.125, 0.092).rotation.z = x > 0 ? -0.12 : 0.12;
        mesh(new THREE.SphereGeometry(0.02, 10, 8), skin, head, x * 2.75, 0.085, 0).scale.set(0.45, 1, 0.75);
    }
    mesh(new THREE.BoxGeometry(0.038, 0.007, 0.01), mat(0x7a3d36, 0.6), head, 0, 0.038, 0.094);
    if (look.glasses) {
        const frame = mat(0x111111, 0.3, 0.4);
        for (const x of [-0.035, 0.035]) mesh(new THREE.TorusGeometry(0.02, 0.0035, 6, 18), frame, head, x, 0.1, 0.104);
        mesh(new THREE.BoxGeometry(0.03, 0.004, 0.004), frame, head, 0, 0.102, 0.106);
    }

    // Hair styles.
    const cap = (scaleY = 1, thetaLen = Math.PI * 0.55) => { const h = mesh(new THREE.SphereGeometry(0.108, 22, 14, 0, Math.PI * 2, 0, thetaLen), hair, head, 0, 0.09, -0.006); h.scale.set(0.94, 1.12 * scaleY, 1.04); return h; };
    if (look.hairStyle === 'short') { cap(1, Math.PI * 0.5); const back = mesh(new THREE.SphereGeometry(0.1, 16, 12), hair, head, 0, 0.08, -0.025); back.scale.set(0.92, 1.0, 0.9); }
    if (look.hairStyle === 'long') {
        cap(1, Math.PI * 0.56);
        const fall = mesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 14), hair, head, 0, -0.02, -0.055); fall.scale.set(1.1, 1, 0.55);
        for (const x of [-0.085, 0.085]) { const s = mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 8), hair, head, x, 0.0, 0.01); s.rotation.z = x > 0 ? -0.08 : 0.08; }
    }
    if (look.hairStyle === 'bun') { cap(1, Math.PI * 0.55); mesh(new THREE.SphereGeometry(0.05, 14, 10), hair, head, 0, 0.17, -0.08); }
    if (look.hairStyle === 'curly') {
        cap(1.05, Math.PI * 0.6);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            if (Math.cos(a) > 0.55) continue; // keep the face clear
            mesh(new THREE.SphereGeometry(0.04, 10, 8), hair, head, Math.sin(a) * 0.1, 0.03 + (i % 3) * 0.04, Math.cos(a) * 0.09 - 0.01);
        }
    }
    if (look.hairStyle === 'cap') {
        const capMat = mat(0x22324a, 0.7);
        const crown = mesh(new THREE.SphereGeometry(0.112, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat, head, 0, 0.115, -0.005); crown.scale.set(0.95, 0.85, 1.02);
        const brim = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 20, 1, false, -Math.PI / 2, Math.PI), capMat, head, 0, 0.118, 0.07); brim.rotation.x = 0.12;
        const back = mesh(new THREE.SphereGeometry(0.1, 14, 10), hair, head, 0, 0.06, -0.03); back.scale.set(0.9, 0.8, 0.85);
    }
    if (look.headphones) {
        const hp = mat(look.headphones, 0.4, 0.3);
        const band = mesh(new THREE.TorusGeometry(0.11, 0.01, 8, 24, Math.PI), hp, body, 0, 1.68, 0.0); band.rotation.y = Math.PI / 2;
        // Worn around the neck.
        band.position.y = 1.5; band.rotation.set(Math.PI / 2 - 0.3, 0, 0); band.scale.set(0.9, 1, 1);
        for (const x of [-0.1, 0.1]) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16), hp, body, x, 1.49, 0.05).rotation.z = Math.PI / 2;
    }

    // Legs: hip → thigh → knee → shin → sneaker.
    const hips: THREE.Group[] = [], knees: THREE.Group[] = [];
    for (const side of [-1, 1]) {
        const hip = new THREE.Group(); hip.position.set(side * 0.088 * w, 0.93, 0); body.add(hip);
        mesh(new THREE.CapsuleGeometry(0.07, 0.32, 6, 14), look.coat ? pants : pants, hip, 0, -0.21, 0);
        const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
        mesh(new THREE.CapsuleGeometry(0.056, 0.34, 6, 14), pants, knee, 0, -0.2, 0);
        const foot = new THREE.Group(); foot.position.set(0, -0.44, 0.0); knee.add(foot);
        const shoe = mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 12), shoes, foot, 0, 0.0, 0.045); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.05, 1, 0.75);
        const s = mesh(new THREE.BoxGeometry(0.095, 0.022, 0.24), sole, foot, 0, -0.032, 0.045); s.scale.x = 1;
        if (look.skirt) mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 12), pants, knee, 0, -0.38, 0);
        hips.push(hip); knees.push(knee);
    }

    // Arms: shoulder → sleeve → elbow → forearm → hand.
    const shoulders: THREE.Group[] = [], elbows: THREE.Group[] = [];
    const sleeve = look.jacket !== null ? jacket : shirt;
    for (const side of [-1, 1]) {
        const shoulder = new THREE.Group(); shoulder.position.set(side * 0.205 * w, 1.455, 0); shoulder.rotation.z = side * 0.07; body.add(shoulder);
        mesh(new THREE.SphereGeometry(0.06, 14, 10), sleeve, shoulder, 0, 0, 0);
        mesh(new THREE.CapsuleGeometry(0.05, 0.22, 6, 12), sleeve, shoulder, 0, -0.14, 0);
        const elbow = new THREE.Group(); elbow.position.y = -0.285; shoulder.add(elbow);
        mesh(new THREE.CapsuleGeometry(0.043, 0.2, 6, 12), sleeve, elbow, 0, -0.12, 0);
        mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.03, 12), skin, elbow, 0, -0.245, 0);
        const hand = mesh(new THREE.SphereGeometry(0.042, 14, 10), skin, elbow, 0, -0.29, 0.005); hand.scale.set(0.72, 1.15, 1);
        const thumb = mesh(new THREE.CapsuleGeometry(0.012, 0.03, 4, 6), skin, elbow, -side * 0.0, -0.275, 0.035); thumb.rotation.x = 0.5;
        shoulders.push(shoulder); elbows.push(elbow);
    }
    return { root, body, hips, knees, shoulders, elbows, head };
}

export function buildNpcs(scene: THREE.Scene): NpcCrowd {
    const geos: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const shadowGeo = new THREE.CircleGeometry(0.34, 24); geos.push(shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }); materials.push(shadowMat);

    const walkers = NPC_DEFS.map(def => {
        const holo = def.look.holo;
        const cache = new Map<string, THREE.Material>();
        const mat = (color: number, rough = 0.7, metal = 0) => {
            const key = `${color}:${rough}:${metal}`;
            const hit = cache.get(key); if (hit) return hit;
            const m = holo
                ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.3), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })
                : new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
            materials.push(m); cache.set(key, m); return m;
        };
        const rig = buildPerson(def.look, mat, geos);
        scene.add(rig.root);
        if (!holo) { const s = new THREE.Mesh(shadowGeo, shadowMat); s.rotation.x = -Math.PI / 2; s.position.y = 0.008; rig.root.add(s); }
        else rig.body.position.y = 0.06;
        const [sx, sz] = def.path[0];
        rig.root.position.x = sx; rig.root.position.z = sz;
        return { def, rig, target: 1, phase: Math.random() * 6, stride: 0 };
    });

    const npcs: Npc[] = walkers.map(w => ({ id: w.def.id, name: w.def.name, role: w.def.role, lines: w.def.lines, position: w.rig.root.position }));
    const tmp = new THREE.Vector3();
    const ease = (obj: THREE.Object3D, axis: 'x' | 'y' | 'z', want: number, k: number) => { obj.rotation[axis] += (want - obj.rotation[axis]) * k; };

    return {
        npcs,
        update: (dt, t, player) => {
            for (const w of walkers) {
                const { rig, def } = w;
                const p = rig.root.position;
                const near = Math.hypot(player.x - p.x, player.z - p.z) < 2.2;
                let moving = false;
                if (near) {
                    // Stop and turn toward the visitor.
                    const want = Math.atan2(player.x - p.x, player.z - p.z);
                    rig.root.rotation.y += Math.atan2(Math.sin(want - rig.root.rotation.y), Math.cos(want - rig.root.rotation.y)) * Math.min(1, dt * 6);
                } else {
                    const [tx, tz] = def.path[w.target];
                    tmp.set(tx - p.x, 0, tz - p.z);
                    const d = tmp.length();
                    if (d < 0.1) w.target = (w.target + 1) % def.path.length;
                    else {
                        const step = Math.min(d, def.speed * dt);
                        p.x += (tmp.x / d) * step; p.z += (tmp.z / d) * step;
                        const want = Math.atan2(tmp.x, tmp.z);
                        rig.root.rotation.y += Math.atan2(Math.sin(want - rig.root.rotation.y), Math.cos(want - rig.root.rotation.y)) * Math.min(1, dt * 5);
                        moving = true;
                    }
                }
                // Walk cycle, phase advanced by distance so feet do not slide.
                if (moving) w.stride += dt * def.speed * (5.2 / (def.look.height / 1.75));
                const k = Math.min(1, dt * 10);
                const s = moving ? Math.sin(w.stride + w.phase) : 0;
                const c = moving ? Math.cos(w.stride + w.phase) : 0;
                ease(rig.hips[0], 'x', -s * 0.45, k);
                ease(rig.hips[1], 'x', s * 0.45, k);
                // Knees bend on the swing phase of each leg.
                ease(rig.knees[0], 'x', moving ? Math.max(0, c) * 0.75 + 0.05 : 0.02, k);
                ease(rig.knees[1], 'x', moving ? Math.max(0, -c) * 0.75 + 0.05 : 0.02, k);
                // Arms swing opposite to the legs, elbows slightly bent.
                ease(rig.shoulders[0], 'x', s * 0.35, k);
                ease(rig.elbows[0], 'x', moving ? -0.25 - Math.max(0, s) * 0.3 : -0.12, k);
                const breathe = Math.sin(t * 1.6 + w.phase) * 0.006;
                rig.body.position.y = (def.look.holo ? 0.06 + Math.sin(t * 2 + w.phase) * 0.03 : 0) + (moving ? Math.abs(c) * 0.025 * (def.look.height / 1.75) : breathe);
                // Talking: wave (arm on the +X side), look at the player and nod.
                if (near) {
                    ease(rig.shoulders[1], 'x', 0, k); ease(rig.shoulders[1], 'z', 2.5, Math.min(1, dt * 6));
                    ease(rig.elbows[1], 'z', 0.35 + Math.sin(t * 7) * 0.35, Math.min(1, dt * 12));
                    ease(rig.head, 'x', Math.sin(t * 2.2) * 0.06 - 0.05, k);
                } else {
                    ease(rig.shoulders[1], 'x', -s * 0.35, k); ease(rig.shoulders[1], 'z', 0.07, Math.min(1, dt * 6));
                    ease(rig.elbows[1], 'z', 0, k);
                    ease(rig.elbows[1], 'x', moving ? -0.25 - Math.max(0, -s) * 0.3 : -0.12, k);
                    ease(rig.head, 'x', 0, k);
                }
                ease(rig.head, 'y', near ? 0 : Math.sin(t * 0.4 + w.phase) * 0.25, Math.min(1, dt * 2));
            }
        },
        dispose: () => {
            walkers.forEach(w => scene.remove(w.rig.root));
            geos.forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
        },
    };
}
