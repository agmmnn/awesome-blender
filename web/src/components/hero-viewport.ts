import type * as ThreeNS from "three";
import type { PersonaId } from "@/lib/landing-copy";

export interface HeroTimelineState {
    name: string;
    time: number;
    duration: number;
    playing: boolean;
}

export interface HeroViewportHandle {
    setPersona: (persona: PersonaId) => void;
    deleteCube: () => void;
    rollCube: () => Promise<void>;
    /** The robot's current animation clip, for the timeline strip. */
    getTimeline: () => HeroTimelineState | null;
    /** Jump the current clip to `progress` (0–1) and pause it. */
    scrub: (progress: number) => void;
    setPlaying: (playing: boolean) => void;
    /** Robot head position in container pixels, for the speech bubble. */
    getRobotAnchor: () => { x: number; y: number } | null;
    dispose: () => void;
}

interface MountOptions {
    persona: PersonaId;
    onReady?: () => void;
    onRobotPoke?: () => void;
}

const NOOP_HANDLE: HeroViewportHandle = {
    setPersona: () => {},
    deleteCube: () => {},
    rollCube: async () => {},
    getTimeline: () => null,
    scrub: () => {},
    setPlaying: () => {},
    getRobotAnchor: () => null,
    dispose: () => {},
};

const ACCENTS: Record<PersonaId, { dark: number; light: number }> = {
    modelers: { dark: 0xff8c1a, light: 0xd9570a },
    animators: { dark: 0x5fa8ff, light: 0x2468c9 },
    gamedevs: { dark: 0x92d66b, light: 0x2c8256 },
    ai: { dark: 0xc29bff, light: 0x7440c7 },
};

function easeOutCubic(t: number) {
    return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number) {
    const c1 = 2.2;
    return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutBounce(t: number) {
    const n = 7.5625;
    const d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
}

// What the robot does when the hero word changes.
const PERSONA_EMOTE: Record<PersonaId, string> = {
    modelers: "ThumbsUp",
    animators: "Dance",
    gamedevs: "Punch",
    ai: "Yes",
};

export async function mountHeroViewport(
    container: HTMLElement,
    options: MountOptions
): Promise<HeroViewportHandle> {
    const THREE = await import("three");
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/loaders/DRACOLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]);
    if (!container.isConnected) {
        return NOOP_HANDLE;
    }

    const root = document.documentElement;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;
    let persona: PersonaId = options.persona;
    let disposed = false;
    let visible = true;
    let dirty = true;
    let time = 0;
    let lastFrame = performance.now();
    let raf = 0;

    const exportMode = new URLSearchParams(window.location.search).has("exportHero");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    let renderer: ThreeNS.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
            preserveDrawingBuffer: exportMode,
        });
    } catch {
        return NOOP_HANDLE;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, exportMode ? 2 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(renderer.domElement);

    // ── Lighting: soft studio key, warm rim, cool fill ─────────────────────
    const hemi = new THREE.HemisphereLight(0xfff5e8, 0x22242c, 1.6);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff2df, 3.1);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff9b52, 1.35);
    rimLight.position.set(-5.5, 3.2, -3.5);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0x72a7ff, 1.05);
    fillLight.position.set(-2.5, 2, 5);
    scene.add(fillLight);

    // ── Grid floor ────────────────────────────────────────────────────────
    const grid = new THREE.GridHelper(14, 28, 0x8a8a8a, 0x555555);
    grid.position.y = 0;
    const gridMaterial = grid.material as ThreeNS.LineBasicMaterial;
    gridMaterial.transparent = true;
    gridMaterial.depthWrite = false;
    scene.add(grid);
    const shadowMat = new THREE.ShadowMaterial({
        color: 0x000000,
        opacity: 0.24,
        transparent: true,
        depthWrite: false,
    });
    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), shadowMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = 0.002;
    shadowFloor.receiveShadow = true;
    shadowFloor.renderOrder = -1;
    scene.add(shadowFloor);

    // ── Axis gizmo (separate corner pass over the transparent canvas) ─────
    const axisScene = new THREE.Scene();
    const axisCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
    axisCamera.position.set(2.1, 1.65, 2.7);
    axisCamera.lookAt(0, 0, 0);
    const axes = new THREE.AxesHelper(0.95);
    axisScene.add(axes);
    const axisOrigin = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xd8d8d8 })
    );
    axisScene.add(axisOrigin);

    // ── Default cube ──────────────────────────────────────────────────────
    const CUBE_BASE = { x: -1.08, y: 0.76, z: 0, rx: 0, ry: 0.52, rz: 0 };
    const cubeGroup = new THREE.Group();
    const cubeGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const cubeMat = new THREE.MeshStandardMaterial({
        color: 0xff8c1a,
        roughness: 0.34,
        metalness: 0.06,
    });
    const cubeMesh = new THREE.Mesh(cubeGeo, cubeMat);
    const cubeEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(cubeGeo),
        new THREE.LineBasicMaterial({
            color: 0x3a1b05,
            transparent: true,
            opacity: 0.4,
        })
    );
    cubeMesh.add(cubeEdges);
    cubeGroup.add(cubeMesh);
    cubeGroup.position.set(CUBE_BASE.x, CUBE_BASE.y, CUBE_BASE.z);
    cubeGroup.rotation.set(CUBE_BASE.rx, CUBE_BASE.ry, CUBE_BASE.rz);
    scene.add(cubeGroup);
    let cubePresent = true;

    // ── Persona objects ───────────────────────────────────────────────────
    type AccentPart = ThreeNS.Mesh | ThreeNS.LineSegments;
    const accentParts: AccentPart[] = [];
    const personaRoots = new Map<PersonaId, ThreeNS.Group>();
    let entrance = 1;

    // Modelers — rotating wireframe knot.
    const modelers = new THREE.Group();
    modelers.position.set(1.14, 1.38, 0);
    const knotMat = new THREE.MeshStandardMaterial({
        color: ACCENTS.modelers.dark,
        roughness: 0.35,
        metalness: 0.15,
        wireframe: true,
    });
    const knot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.56, 0.19, 48, 8),
        knotMat
    );
    (knotMat as ThreeNS.Material & { userData: Record<string, unknown> }).userData.forceWireframe = true;
    accentParts.push(knot);
    modelers.add(knot);
    const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.012, 6, 72),
        new THREE.MeshBasicMaterial({ color: ACCENTS.modelers.dark, transparent: true, opacity: 0.55 })
    );
    orbitRing.rotation.x = 1.15;
    modelers.add(orbitRing);
    accentParts.push(orbitRing);
    personaRoots.set("modelers", modelers);

    // Animators — squash-and-stretch bouncing ball.
    const animators = new THREE.Group();
    animators.position.set(1.14, 0, 0);
    const ballMat = new THREE.MeshStandardMaterial({
        color: ACCENTS.animators.dark,
        roughness: 0.24,
        metalness: 0.08,
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.52, 36, 26), ballMat);
    accentParts.push(ball);
    animators.add(ball);
    const ballBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.523, 0.035, 10, 42),
        new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.45 })
    );
    ballBand.rotation.x = Math.PI / 2;
    ball.add(ballBand);
    ball.add(ballBand);
    personaRoots.set("animators", animators);

    // Game devs — a tiny low-poly forest creature.
    const gamedevs = new THREE.Group();
    gamedevs.position.set(1.14, 0.05, 0);
    const lowPolyMat = new THREE.MeshStandardMaterial({
        color: ACCENTS.gamedevs.dark,
        roughness: 0.62,
        metalness: 0.02,
        flatShading: true,
    });
    accentParts.push(new THREE.Mesh(new THREE.BufferGeometry(), lowPolyMat));
    const addPart = (
        geometry: ThreeNS.BufferGeometry,
        x: number,
        y: number,
        z: number,
        rx = 0,
        ry = 0,
        rz = 0
    ) => {
        const mesh = new THREE.Mesh(geometry, lowPolyMat);
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, rz);
        gamedevs.add(mesh);
        return mesh;
    };
    addPart(new THREE.CylinderGeometry(0.29, 0.4, 0.78, 6), 0, 0.54, 0);
    addPart(new THREE.DodecahedronGeometry(0.39, 0), 0, 1.17, 0);
    addPart(new THREE.ConeGeometry(0.14, 0.42, 4), -0.25, 1.58, 0, 0, 0, 0.28);
    addPart(new THREE.ConeGeometry(0.14, 0.42, 4), 0.25, 1.58, 0, 0, 0, -0.28);
    addPart(new THREE.BoxGeometry(0.14, 0.52, 0.16), -0.48, 0.64, 0, 0, 0, -0.62);
    addPart(new THREE.BoxGeometry(0.14, 0.52, 0.16), 0.48, 0.64, 0, 0, 0, 0.62);
    addPart(new THREE.BoxGeometry(0.18, 0.34, 0.22), -0.2, 0.12, 0.02);
    addPart(new THREE.BoxGeometry(0.18, 0.34, 0.22), 0.2, 0.12, 0.02);
    const eyeGeoS = new THREE.SphereGeometry(0.062, 10, 8);
    const eyeMatS = new THREE.MeshBasicMaterial({ color: 0xf7fbef });
    const pupilMatS = new THREE.MeshBasicMaterial({ color: 0x122015 });
    for (const x of [-0.135, 0.135]) {
        const eye = new THREE.Mesh(eyeGeoS, eyeMatS);
        eye.position.set(x, 1.23, 0.335);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), pupilMatS);
        pupil.position.z = 0.05;
        eye.add(pupil);
        gamedevs.add(eye);
    }
    personaRoots.set("gamedevs", gamedevs);

    // AI tinkerers — connected low-poly node graph.
    const ai = new THREE.Group();
    ai.position.set(1.14, 0.34, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
        color: ACCENTS.ai.dark,
        roughness: 0.32,
        metalness: 0.28,
        flatShading: true,
    });
    accentParts.push(new THREE.Mesh(new THREE.BufferGeometry(), nodeMat));
    const graphNodes: Array<{ mesh: ThreeNS.Mesh; base: number; phase: number }> = [];
    const graphPoints = [
        [-0.57, 1.15, 0.04],
        [0.02, 1.48, -0.09],
        [0.58, 1.12, 0.08],
        [0.34, 0.5, 0.16],
        [-0.32, 0.47, 0.1],
        [0.02, 0.98, 0.03],
    ];
    graphPoints.forEach((point, index) => {
        const mesh = new THREE.Mesh(
            new THREE.IcosahedronGeometry(index === 5 ? 0.2 : 0.15, 0),
            index === 4
                ? new THREE.MeshStandardMaterial({
                      color: 0xff8c1a,
                      roughness: 0.36,
                      metalness: 0.2,
                      flatShading: true,
                  })
                : nodeMat
        );
        mesh.position.set(point[0], point[1], point[2]);
        if (index === 4) accentParts.push(mesh);
        ai.add(mesh);
        graphNodes.push({ mesh, base: index === 5 ? 1.0 : 1.0, phase: index * 1.1 });
    });
    const edges = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [1, 3], [0, 4],
    ];
    const linePositions: number[] = [];
    for (const [a, b] of edges) {
        linePositions.push(...graphPoints[a], ...graphPoints[b]);
    }
    const graphLineGeo = new THREE.BufferGeometry();
    graphLineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    const graphLines = new THREE.LineSegments(
        graphLineGeo,
        new THREE.LineBasicMaterial({ color: ACCENTS.ai.dark, transparent: true, opacity: 0.58 })
    );
    accentParts.push(graphLines);
    ai.add(graphLines);
    personaRoots.set("ai", ai);

    // The robot now owns the persona slot; persona props float behind it.
    const propAnchor = new THREE.Group();
    propAnchor.position.set(1.05, 1.05, -1.5);
    propAnchor.scale.setScalar(0.6);
    scene.add(propAnchor);
    personaRoots.forEach((group) => {
        group.visible = false;
        propAnchor.add(group);
    });

    // ── Suzanne easter egg — real Blender Suzanne mesh (Draco GLB) ────────
    const suzanne = new THREE.Group();
    suzanne.position.set(-1.02, 0, 0);
    suzanne.visible = false;
    scene.add(suzanne);
    const suzanneMat = new THREE.MeshStandardMaterial({
        color: 0xff8c1a,
        roughness: 0.78,
        metalness: 0,
        flatShading: true,
    });
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    try {
        const gltf = await gltfLoader.loadAsync("/models/suzanne-draco.glb");
        const meshRoot = gltf.scene;
        meshRoot.traverse((object) => {
            const mesh = object as ThreeNS.Mesh;
            if (!mesh.isMesh) return;
            mesh.material = suzanneMat;
            mesh.castShadow = true;
            mesh.receiveShadow = false;
            mesh.frustumCulled = false;
        });
        meshRoot.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(meshRoot);
        const size = bounds.getSize(new THREE.Vector3());
        const targetHeight = 1.56;
        meshRoot.scale.setScalar(targetHeight / Math.max(0.001, size.y));
        meshRoot.updateMatrixWorld(true);
        const scaledBounds = new THREE.Box3().setFromObject(meshRoot);
        meshRoot.position.x -= (scaledBounds.min.x + scaledBounds.max.x) / 2;
        meshRoot.position.z -= (scaledBounds.min.z + scaledBounds.max.z) / 2;
        meshRoot.position.y -= scaledBounds.min.y;
        suzanne.add(meshRoot);
    } catch {
        // A failed asset fetch should never break the rest of the viewport.
    }
    dracoLoader.dispose();

    // ── Robot mascot — "RobotExpressive" by Quaternius (CC0) ──────────────
    const ROBOT_BASE = { x: 1.02, z: 0.2, ry: 0.22 };
    const robot = new THREE.Group();
    robot.position.set(ROBOT_BASE.x, 0, ROBOT_BASE.z);
    robot.rotation.y = ROBOT_BASE.ry;
    robot.visible = false;
    scene.add(robot);
    let mixer: ThreeNS.AnimationMixer | null = null;
    const actions = new Map<string, ThreeNS.AnimationAction>();
    let currentAction: ThreeNS.AnimationAction | null = null;
    let headBone: ThreeNS.Object3D | null = null;
    const headRest = new THREE.Quaternion();
    let face: { mesh: ThreeNS.Mesh; surprised: number } | null = null;
    let robotMain: ThreeNS.MeshStandardMaterial | null = null;
    const robotMaterials = new Set<ThreeNS.MeshStandardMaterial>();
    const robotTint = new THREE.Color(ACCENTS[persona].dark);
    let robotDrop = 1; // 0 → 1 while falling in
    let robotHop = 1; // 0 → 1 during a persona hop
    let surprise = 0;
    let waveCooldown = 2;
    let clipPaused = false;

    const playClip = (name: string, once = false) => {
        const next = actions.get(name);
        if (!next || !mixer) return;
        if (next === currentAction && !once) return;
        next.reset();
        next.setEffectiveWeight(1);
        next.setEffectiveTimeScale(1);
        if (once) {
            next.setLoop(THREE.LoopOnce, 1);
            next.clampWhenFinished = true;
        } else {
            next.setLoop(THREE.LoopRepeat, Infinity);
        }
        next.play();
        if (currentAction && currentAction !== next) currentAction.crossFadeTo(next, 0.22, false);
        currentAction = next;
    };

    gltfLoader
        .loadAsync("/models/robot.glb")
        .then((gltf) => {
            if (disposed) return;
            const model = gltf.scene;
            model.traverse((object) => {
                if ((object as ThreeNS.Bone).isBone && !headBone && /^Head/.test(object.name)) {
                    headBone = object;
                }
                const mesh = object as ThreeNS.Mesh;
                if (!mesh.isMesh) return;
                mesh.castShadow = true;
                mesh.frustumCulled = false;
                const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                materials.forEach((material) => {
                    const standard = material as ThreeNS.MeshStandardMaterial;
                    if (!standard.isMeshStandardMaterial) return;
                    standard.flatShading = true;
                    standard.roughness = Math.max(standard.roughness, 0.45);
                    standard.needsUpdate = true;
                    robotMaterials.add(standard);
                    if (standard.name === "Main") robotMain = standard;
                });
                const surprised = mesh.morphTargetDictionary?.Surprised;
                if (surprised !== undefined) face = { mesh, surprised };
            });
            model.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(model);
            const size = bounds.getSize(new THREE.Vector3());
            model.scale.setScalar(1.95 / Math.max(0.001, size.y));
            model.updateMatrixWorld(true);
            const scaled = new THREE.Box3().setFromObject(model);
            model.position.x -= (scaled.min.x + scaled.max.x) / 2;
            model.position.z -= (scaled.min.z + scaled.max.z) / 2;
            model.position.y -= scaled.min.y;
            robot.add(model);
            mixer = new THREE.AnimationMixer(model);
            gltf.animations.forEach((clip) => actions.set(clip.name, mixer!.clipAction(clip)));
            mixer.addEventListener("finished", (event) => {
                if (event.action === currentAction) playClip("Idle");
            });
            playClip("Idle");
            mixer.update(0);
            if (headBone) headRest.copy((headBone as ThreeNS.Object3D).quaternion);
            robot.visible = true;
            robotDrop = reduced ? 1 : 0;
            applyThemeAndPersona();
        })
        .catch(() => {
            // The scene still works without the mascot.
        });

    // ── State ─────────────────────────────────────────────────────────────
    let suzanneActive = false;
    let suzanneVy = 0;
    let suzanneRotX = 0;
    let suzanneRotZ = 0;
    let suzanneVrX = 0;
    let suzanneVrZ = 0;
    let suzanneLanded = false;
    let roll:
        | { elapsed: number; duration: number; resolve: () => void }
        | null = null;
    const pointer = { x: 0, y: 0 };
    let shake = 0;

    // ── Click reactions ───────────────────────────────────────────────────
    const raycaster = new THREE.Raycaster();
    const isShown = (object: ThreeNS.Object3D | null) => {
        for (let node = object; node; node = node.parent) if (!node.visible) return false;
        return true;
    };
    const ROBOT_TRICKS = ["Jump", "Dance", "Yes", "ThumbsUp", "Wave"];
    let lastTrick = "";
    const pokeAt = (clientX: number, clientY: number) => {
        const rect = container.getBoundingClientRect();
        raycaster.setFromCamera(
            new THREE.Vector2(
                ((clientX - rect.left) / rect.width) * 2 - 1,
                -((clientY - rect.top) / rect.height) * 2 + 1
            ),
            camera
        );
        if (robot.visible && raycaster.intersectObject(robot, true).length > 0) {
            const tricks = ROBOT_TRICKS.filter((trick) => trick !== lastTrick);
            lastTrick = tricks[Math.floor(Math.random() * tricks.length)];
            clipPaused = false;
            playClip(lastTrick, true);
            robotHop = 0;
            surprise = 0.8;
            options.onRobotPoke?.();
            return;
        }
        if (isShown(cubeGroup) && raycaster.intersectObject(cubeGroup, true).length > 0) {
            void rollCube();
            shake = Math.max(shake, 0.35);
        }
    };

    const orbit = { theta: 0.46, phi: 1.12, radius: 8.3, dragging: false, lastX: 0, lastY: 0 };
    const viewportTarget = new THREE.Vector3(0, 0.78, 0);

    const updateCamera = () => {
        const sinPhi = Math.sin(orbit.phi);
        camera.position.set(
            orbit.radius * sinPhi * Math.sin(orbit.theta),
            orbit.radius * Math.cos(orbit.phi) + viewportTarget.y,
            orbit.radius * sinPhi * Math.cos(orbit.theta)
        );
        camera.lookAt(viewportTarget);
        dirty = true;
    };
    updateCamera();

    const applyThemeAndPersona = () => {
        const light = root.dataset.theme === "light";
        const wireframe = root.dataset.shading === "wireframe";
        gridMaterial.opacity = wireframe ? 0.46 : light ? 0.3 : 0.26;
        gridMaterial.color.setHex(wireframe ? 0xffb27a : 0xffffff);
        cubeMat.color.setHex(wireframe ? 0xffa24d : 0xff8c1a);
        if (cubeMat.wireframe !== wireframe) {
            cubeMat.wireframe = wireframe;
            cubeMat.needsUpdate = true;
        }
        cubeEdges.visible = !wireframe;
        cubeEdges.material.opacity = light ? 0.45 : 0.42;
        cubeMat.roughness = wireframe ? 1 : 0.34;
        hemi.intensity = light ? 1.75 : 1.6;
        keyLight.intensity = light ? 3.15 : 3.1;

        const accent = ACCENTS[persona][light ? "light" : "dark"];
        accentParts.forEach((part) => {
            const material = part.material as ThreeNS.Material & {
                color?: ThreeNS.Color;
                wireframe?: boolean;
            };
            if (!material?.color) return;
            if (material === cubeMat || material === suzanneMat) return;
            if (material.color.getHex() === 0xf4f7fb) return;
            const isOrangeNode = persona === "ai" && material.color.getHex() === 0xff8c1a;
            material.color.setHex(isOrangeNode ? 0xff8c1a : accent);
            if (typeof material.wireframe === "boolean") {
                const nextWireframe =
                    wireframe || Boolean(material.userData?.forceWireframe);
                if (material.wireframe !== nextWireframe) {
                    material.wireframe = nextWireframe;
                    material.needsUpdate = true;
                }
            }
            if (material.transparent && material !== graphLines.material) {
                material.opacity = wireframe ? 0.9 : 0.55;
            }
        });
        graphLines.material.color.setHex(accent);
        graphLines.material.opacity = wireframe ? 0.85 : light ? 0.72 : 0.58;
        suzanneMat.color.setHex(wireframe ? 0xff9a45 : light ? 0xd95a10 : 0xff8c1a);
        if (suzanneMat.wireframe !== wireframe) {
            suzanneMat.wireframe = wireframe;
            suzanneMat.needsUpdate = true;
        }
        shadowMat.opacity = wireframe ? 0.12 : light ? 0.2 : 0.3;
        robotTint.setHex(accent);
        robotMaterials.forEach((material) => {
            if (material.wireframe !== wireframe) {
                material.wireframe = wireframe;
                material.needsUpdate = true;
            }
        });
        dirty = true;
    };

    const showPersona = (next: PersonaId, animate = true) => {
        persona = next;
        personaRoots.forEach((group, id) => {
            group.visible = id === persona;
        });
        entrance = animate && !reduced ? 0 : 1;
        if (animate && !reduced && robot.visible) {
            robotHop = 0;
            playClip(PERSONA_EMOTE[persona], true);
        }
        applyThemeAndPersona();
    };

    const finishRoll = () => {
        if (!roll) return;
        roll.resolve();
        roll = null;
        cubeGroup.rotation.set(CUBE_BASE.rx, CUBE_BASE.ry, CUBE_BASE.rz);
        cubeGroup.position.set(CUBE_BASE.x, CUBE_BASE.y, CUBE_BASE.z);
        dirty = true;
    };

    const restoreCube = () => {
        cubePresent = true;
        cubeGroup.visible = true;
        suzanne.visible = false;
        suzanneActive = false;
        suzanneLanded = false;
        suzanne.position.set(-1.02, 0, 0);
        suzanne.rotation.set(0, 0, 0);
        dirty = true;
    };

    const rollCube = () => {
        if (!cubePresent) restoreCube();
        if (reduced) {
            finishRoll();
            return Promise.resolve();
        }
        if (roll) finishRoll();
        return new Promise<void>((resolve) => {
            roll = { elapsed: 0, duration: 0.72, resolve };
            cubeGroup.position.set(CUBE_BASE.x, CUBE_BASE.y, CUBE_BASE.z);
            cubeGroup.rotation.set(CUBE_BASE.rx, CUBE_BASE.ry, CUBE_BASE.rz);
        });
    };

    const deleteCube = () => {
        if (!cubePresent) return;
        cubePresent = false;
        cubeGroup.visible = false;
        suzanne.visible = true;
        suzanneLanded = false;
        if (reduced) {
            suzanne.position.set(-1.02, 0, 0);
            suzanne.rotation.set(0, 0, 0);
            suzanneActive = false;
            suzanneLanded = true;
        } else {
            suzanne.position.set(-0.82, 5.35, 0.16);
            suzanne.rotation.set(0, 0, 0);
            suzanneRotX = 0;
            suzanneRotZ = 0;
            suzanneVy = 0.55;
            suzanneVrX = 0;
            suzanneVrZ = 0;
            suzanneActive = true;
            suzanneLanded = false;
        }
        dirty = true;
    };

    // ── Theme observation ─────────────────────────────────────────────────
    const themeObserver = new MutationObserver(() => {
        applyThemeAndPersona();
    });
    themeObserver.observe(root, { attributes: true, attributeFilter: ["data-shading", "data-theme"] });

    // ── Resize ────────────────────────────────────────────────────────────
    const resize = () => {
        const width = Math.max(1, container.clientWidth);
        const height = Math.max(1, container.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        dirty = true;
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) dirty = true;
    });
    intersectionObserver.observe(container);

    // ── Orbit interaction ─────────────────────────────────────────────────
    const press = { x: 0, y: 0 };
    const onPointerDown = (event: PointerEvent) => {
        press.x = event.clientX;
        press.y = event.clientY;
        orbit.dragging = true;
        orbit.lastX = event.clientX;
        orbit.lastY = event.clientY;
        container.classList.add("is-dragging");
        try {
            container.setPointerCapture(event.pointerId);
        } catch {}
    };
    const onPointerMove = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        pointer.x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
        pointer.y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
        if (orbit.dragging) {
            const dx = event.clientX - orbit.lastX;
            const dy = event.clientY - orbit.lastY;
            orbit.lastX = event.clientX;
            orbit.lastY = event.clientY;
            orbit.theta -= dx * 0.0085;
            orbit.phi = Math.max(0.36, Math.min(1.5, orbit.phi - dy * 0.0065));
            updateCamera();
        } else if (!reduced) {
            dirty = true;
            if (waveCooldown <= 0 && robot.visible) {
                const rect2 = container.getBoundingClientRect();
                raycaster.setFromCamera(
                    new THREE.Vector2(
                        ((event.clientX - rect2.left) / rect2.width) * 2 - 1,
                        -((event.clientY - rect2.top) / rect2.height) * 2 + 1
                    ),
                    camera
                );
                waveCooldown = 0.12;
                if (raycaster.intersectObject(robot, true).length > 0) {
                    playClip("Wave", true);
                    waveCooldown = 5;
                }
            }
        }
    };
    const onPointerUp = (event: PointerEvent) => {
        if (
            event.type === "pointerup" &&
            orbit.dragging &&
            Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5
        ) {
            pokeAt(event.clientX, event.clientY);
        }
        orbit.dragging = false;
        container.classList.remove("is-dragging");
        try {
            container.releasePointerCapture(event.pointerId);
        } catch {}
    };
    const onPointerLeave = () => {
        pointer.x = 0;
        pointer.y = 0;
        dirty = true;
    };
    const onKeyDown = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 0.2 : 0.1;
        if (event.key === "ArrowLeft") orbit.theta -= step;
        else if (event.key === "ArrowRight") orbit.theta += step;
        else if (event.key === "ArrowUp") orbit.phi = Math.max(0.36, orbit.phi - step);
        else if (event.key === "ArrowDown") orbit.phi = Math.min(1.5, orbit.phi + step);
        else return;
        event.preventDefault();
        updateCamera();
    };
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", onPointerUp);
    container.addEventListener("pointercancel", onPointerUp);
    container.addEventListener("pointerleave", onPointerLeave);
    container.addEventListener("keydown", onKeyDown);

    const onReducedChange = () => {
        reduced = motionQuery.matches;
        if (reduced) {
            if (roll) finishRoll();
            if (suzanneActive) {
                suzanneActive = false;
                suzanneLanded = true;
                suzanne.position.y = 0;
                suzanne.rotation.set(0, 0, 0);
            }
            robotDrop = 1;
            robotHop = 1;
            robot.position.y = 0;
            robot.scale.set(1, 1, 1);
            shake = 0;
            updateCamera();
            ball.position.set(0, 0.52, 0);
            ball.scale.set(1, 1, 1);
            entrance = 1;
        }
        dirty = true;
    };
    motionQuery.addEventListener("change", onReducedChange);

    // ── Render loop ───────────────────────────────────────────────────────
    const tick = (now: number) => {
        if (disposed) return;
        raf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
        lastFrame = now;
        if (!visible || document.hidden) return;
        if (!reduced) time += dt;
        let animate = !reduced;

        if (animate) {
            // Default cube idle drift.
            if (cubePresent && !roll) {
                cubeGroup.rotation.y = CUBE_BASE.ry + Math.sin(time * 0.55) * 0.16;
                cubeGroup.rotation.x = CUBE_BASE.rx + Math.sin(time * 0.4 + 1.2) * 0.045;
                cubeGroup.position.y = CUBE_BASE.y;
                dirty = true;
            }
            if (roll) {
                roll.elapsed += dt;
                const progress = Math.min(1, roll.elapsed / roll.duration);
                const eased = easeOutCubic(progress);
                cubeGroup.rotation.x = CUBE_BASE.rx + eased * Math.PI * 4;
                cubeGroup.rotation.y = CUBE_BASE.ry + eased * Math.PI * 2;
                cubeGroup.rotation.z = CUBE_BASE.rz + eased * Math.PI * 2;
                cubeGroup.position.y =
                    CUBE_BASE.y + Math.abs(Math.sin(progress * Math.PI * 2)) * 0.72 * (1 - progress * 0.35);
                cubeGroup.position.x = CUBE_BASE.x + Math.sin(progress * Math.PI) * 0.35;
                dirty = true;
                if (progress >= 1) finishRoll();
            }
            // Persona entrance and per-object motion.
            entrance = Math.min(1, entrance + dt / 0.7);
            const enter = easeOutBack(entrance);
            const lookY = pointer.x * 0.2;
            const lookX = pointer.y * 0.1;
            const active = personaRoots.get(persona)!;
            const idle = Math.sin(time * 0.9);
            active.scale.setScalar(Math.max(0.001, enter));
            active.visible = true;

            // Shared cursor-follow lean.
            active.rotation.z = -lookY * 0.28;
            active.rotation.x = lookX * 0.35;

            if (persona === "modelers") {
                knot.rotation.y = time * 0.58 + lookY;
                knot.rotation.x = Math.sin(time * 0.42) * 0.32;
                knot.rotation.z = Math.sin(time * 0.6) * 0.12;
                modelers.position.y = 1.38 + Math.sin(time * 1.2) * 0.07;
                orbitRing.rotation.z = time * 0.4;
                orbitRing.rotation.y = Math.sin(time * 0.4) * 0.5;
            } else if (persona === "animators") {
                const bounce = Math.abs(Math.sin(time * 3.05));
                const stretch = Math.pow(1 - bounce, 7);
                ball.position.y = 0.52 + bounce * 1.08;
                ball.scale.set(1 + stretch * 0.11, 1 - stretch * 0.16, 1 + stretch * 0.11);
                ball.rotation.z = -pointer.x * 0.24 + Math.sin(time * 0.8) * 0.12;
                ball.rotation.x = pointer.y * 0.16 + time * 0.18;
            } else if (persona === "gamedevs") {
                gamedevs.position.y = 0.05 + Math.abs(Math.sin(time * 2.1)) * 0.055;
                gamedevs.rotation.y = Math.sin(time * 0.9) * 0.38 + lookY * 0.7;
                lowPolyMat.color.setHex(ACCENTS.gamedevs[root.dataset.theme === "light" ? "light" : "dark"]);
            } else {
                ai.rotation.y = Math.sin(time * 0.6) * 0.4 + lookY * 0.7;
                graphNodes.forEach((node, index) => {
                    const pulse = 1 + Math.sin(time * 2.3 + node.phase) * 0.1;
                    node.mesh.scale.setScalar(pulse);
                    node.mesh.position.y =
                        graphPoints[index][1] + Math.sin(time * 1.45 + node.phase) * 0.055;
                });
            }

            // Robot: mixer, drop-in bounce, persona hop, head look, tint, face.
            waveCooldown -= dt;
            if (mixer && robot.visible) {
                if (headBone) headBone.quaternion.copy(headRest);
                mixer.update(clipPaused ? 0 : dt);
                if (headBone) headRest.copy(headBone.quaternion);
                robotDrop = Math.min(1, robotDrop + dt / 0.95);
                robotHop = Math.min(1, robotHop + dt / 0.42);
                const drop = (1 - easeOutBounce(robotDrop)) * 3.2;
                const hop = Math.sin(robotHop * Math.PI) * 0.42;
                robot.position.y = drop + hop;
                const squash = robotHop < 1 ? Math.sin(robotHop * Math.PI * 2) * 0.08 : 0;
                robot.scale.set(1 - squash, 1 + squash, 1 - squash);
                robot.rotation.y += (ROBOT_BASE.ry + pointer.x * 0.35 - robot.rotation.y) * Math.min(1, dt * 4);
                if (headBone) {
                    headBone.rotateY(pointer.x * 0.45);
                    headBone.rotateX(pointer.y * 0.3);
                }
                robotMain?.color.lerp(robotTint, Math.min(1, dt * 5));
                surprise = Math.max(0, surprise - dt * 0.9);
                if (face?.mesh.morphTargetInfluences) {
                    face.mesh.morphTargetInfluences[face.surprised] = Math.min(1, surprise * 1.6);
                }
            }
            if (shake > 0.002) {
                updateCamera();
                camera.position.x += (Math.random() - 0.5) * shake * 0.16;
                camera.position.y += (Math.random() - 0.5) * shake * 0.12;
                shake *= Math.exp(-dt * 8);
                if (shake <= 0.002) updateCamera();
            }

            // Suzanne physics.
            if (suzanneActive) {
                suzanneVy -= 16.5 * dt;
                suzanne.position.y += suzanneVy * dt;
                suzanneRotX += suzanneVrX * dt;
                suzanneRotZ += suzanneVrZ * dt;
                suzanne.rotation.x = suzanneRotX;
                suzanne.rotation.z = suzanneRotZ;
                if (suzanne.position.y <= 0) {
                    suzanne.position.y = 0;
                    if (Math.abs(suzanneVy) > 1.25) {
                        if (Math.abs(suzanneVy) > 5) {
                            shake = Math.max(shake, 1);
                            surprise = 1.4;
                            playClip("Jump", true);
                        }
                        suzanneVy = -suzanneVy * 0.4;
                        suzanneVrX *= 0.38;
                        suzanneVrZ *= 0.38;
                    } else {
                        suzanneVy = 0;
                        suzanneRotX = 0;
                        suzanneRotZ = 0;
                        suzanneActive = false;
                        suzanneLanded = true;
                    }
                }
                dirty = true;
            } else if (suzanneLanded && suzanne.visible) {
                suzanne.rotation.x += (0 - suzanne.rotation.x) * Math.min(1, dt * 9);
                suzanne.rotation.z += (0 - suzanne.rotation.z) * Math.min(1, dt * 9);
                suzanne.rotation.y += (pointer.x * 0.16 - suzanne.rotation.y) * Math.min(1, dt * 5);
                suzanne.position.x += (-1.02 - suzanne.position.x) * Math.min(1, dt * 9);
                dirty = true;
            }
            dirty = true;
        }

        if (!dirty) return;
        dirty = false;
        renderer.clear();
        renderer.setViewport(0, 0, container.clientWidth, container.clientHeight);
        renderer.render(scene, camera);
        // Small axis gizmo, rendered into the corner with a scissor pass.
        const size = Math.max(56, Math.min(86, Math.round(container.clientHeight * 0.2)));
        renderer.clearDepth();
        renderer.setScissorTest(true);
        renderer.setScissor(12, 12, size, size);
        renderer.setViewport(12, 12, size, size);
        renderer.render(axisScene, axisCamera);
        renderer.setScissorTest(false);
    };

    showPersona(options.persona, false);
    applyThemeAndPersona();
    raf = requestAnimationFrame(tick);
    options.onReady?.();

    return {
        setPersona: (next) => {
            if (next === persona) return;
            showPersona(next, true);
        },
        deleteCube,
        rollCube,
        getTimeline: () => {
            if (!currentAction) return null;
            const clip = currentAction.getClip();
            return {
                name: clip.name,
                time: Math.min(currentAction.time, clip.duration),
                duration: clip.duration,
                playing: !clipPaused && !reduced,
            };
        },
        scrub: (progress) => {
            if (!currentAction || !mixer) return;
            clipPaused = true;
            currentAction.paused = false;
            currentAction.enabled = true;
            currentAction.time = Math.max(0, Math.min(1, progress)) * currentAction.getClip().duration;
            if (headBone) headBone.quaternion.copy(headRest);
            mixer.update(0);
            if (headBone) headRest.copy(headBone.quaternion);
            dirty = true;
        },
        setPlaying: (playing) => {
            clipPaused = !playing;
            if (playing && currentAction) {
                currentAction.paused = false;
                const clip = currentAction.getClip();
                if (currentAction.time >= clip.duration - 0.01) playClip("Idle");
            }
        },
        getRobotAnchor: () => {
            if (!robot.visible) return null;
            const point = new THREE.Vector3(0, 2.15, 0);
            robot.localToWorld(point);
            point.project(camera);
            return {
                x: ((point.x + 1) / 2) * container.clientWidth,
                y: ((1 - point.y) / 2) * container.clientHeight,
            };
        },
        dispose: () => {
            disposed = true;
            cancelAnimationFrame(raf);
            motionQuery.removeEventListener("change", onReducedChange);
            themeObserver.disconnect();
            resizeObserver.disconnect();
            intersectionObserver.disconnect();
            container.removeEventListener("pointerdown", onPointerDown);
            container.removeEventListener("pointermove", onPointerMove);
            container.removeEventListener("pointerup", onPointerUp);
            container.removeEventListener("pointercancel", onPointerUp);
            container.removeEventListener("pointerleave", onPointerLeave);
            container.removeEventListener("keydown", onKeyDown);
            if (roll) finishRoll();
            mixer?.stopAllAction();
            scene.traverse((object) => {
                const candidate = object as ThreeNS.Mesh;
                if (candidate.geometry) candidate.geometry.dispose();
                const material = candidate.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
                if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
                else material?.dispose();
            });
            axisScene.traverse((object) => {
                const candidate = object as ThreeNS.Mesh;
                candidate.geometry?.dispose();
                const material = candidate.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
                if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
                else material?.dispose();
            });
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
