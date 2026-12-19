import type * as ThreeNS from "three";
import type { PersonaId } from "@/lib/landing-copy";

export interface HeroViewportHandle {
    setPersona: (persona: PersonaId) => void;
    deleteCube: () => void;
    rollCube: () => Promise<void>;
    dispose: () => void;
}

interface MountOptions {
    persona: PersonaId;
    onReady?: () => void;
}

const ACCENTS: Record<PersonaId, { dark: number; light: number }> = {
    modelers: { dark: 0xff8c1a, light: 0xd9570a },
    animators: { dark: 0x5fa8ff, light: 0x2468c9 },
    gamedevs: { dark: 0x92d66b, light: 0x2c8256 },
    ai: { dark: 0xc29bff, light: 0x7440c7 },
};

function easeOutCubic(t: number) {
    return 1 - Math.pow(1 - t, 3);
}

export async function mountHeroViewport(
    container: HTMLElement,
    options: MountOptions
): Promise<HeroViewportHandle> {
    const THREE = await import("three");
    if (!container.isConnected) {
        return {
            setPersona: () => {},
            deleteCube: () => {},
            rollCube: async () => {},
            dispose: () => {},
        };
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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    let renderer: ThreeNS.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
        });
    } catch {
        return {
            setPersona: () => {},
            deleteCube: () => {},
            rollCube: async () => {},
            dispose: () => {},
        };
    }
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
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
        new THREE.TorusKnotGeometry(0.58, 0.2, 72, 11),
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

    personaRoots.forEach((group) => {
        group.visible = false;
        scene.add(group);
    });

    // ── Suzanne easter egg (primitive-built monkey bust) ──────────────────
    const suzanne = new THREE.Group();
    suzanne.position.set(-1.02, 0, 0);
    suzanne.visible = false;
    const clayMat = new THREE.MeshStandardMaterial({
        color: 0xd9a26a,
        roughness: 0.6,
        metalness: 0.02,
        flatShading: false,
    });
    const darkClay = new THREE.MeshStandardMaterial({
        color: 0x643511,
        roughness: 0.72,
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.35 });
    const eyeDarkMat = new THREE.MeshBasicMaterial({ color: 0x241408 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.61, 28, 20), clayMat);
    head.scale.set(1.03, 0.91, 0.86);
    head.position.set(0, 1.18, 0);
    suzanne.add(head);
    for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.07, 9, 20), clayMat);
        ear.position.set(side * 0.64, 1.24, 0);
        ear.rotation.y = side * 0.2;
        suzanne.add(ear);
        const innerEar = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), darkClay);
        innerEar.position.set(side * 0.654, 1.24, 0.06);
        innerEar.rotation.y = side * 0.2;
        suzanne.add(innerEar);
    }
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), clayMat);
    brow.scale.set(1.35, 0.32, 0.58);
    brow.position.set(0, 1.39, 0.31);
    suzanne.add(brow);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), clayMat);
    muzzle.scale.set(1.18, 0.74, 0.82);
    muzzle.position.set(0, 0.98, 0.39);
    suzanne.add(muzzle);
    const suzanneEyes: Array<{ group: ThreeNS.Group; baseX: number }> = [];
    for (const [index, x] of [-0.172, 0.172].entries()) {
        const eyeGroup = new THREE.Group();
        eyeGroup.position.set(x, 1.245, 0.535);
        const white = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 12), eyeWhiteMat);
        white.scale.set(1, 1, 0.58);
        eyeGroup.add(white);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 8), eyeDarkMat);
        pupil.position.set(0, 0, 0.056);
        eyeGroup.add(pupil);
        suzanne.add(eyeGroup);
        suzanneEyes.push({ group: eyeGroup, baseX: x + index * 0 });
    }
    for (const x of [-0.055, 0.055]) {
        const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), darkClay);
        nostril.position.set(x, 0.985, 0.65);
        nostril.scale.set(1, 0.7, 0.5);
        suzanne.add(nostril);
    }
    const chin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.27, 0.58, 12), clayMat);
    chin.position.set(0, 0.29, -0.02);
    suzanne.add(chin);
    scene.add(suzanne);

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
            if (material === cubeMat || material === eyeMatS || material === eyeDarkMat) return;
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
        darkClay.color.setHex(light ? 0x8a4b1e : 0x6f3c16);
        clayMat.color.setHex(light ? 0xb97945 : 0xd9a26a);
        dirty = true;
    };

    const showPersona = (next: PersonaId, animate = true) => {
        persona = next;
        personaRoots.forEach((group, id) => {
            group.visible = id === persona;
        });
        entrance = animate && !reduced ? 0 : 1;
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
            suzanne.rotation.set(0.16, 0.1, -0.14);
            suzanneRotX = 0.16;
            suzanneRotZ = -0.14;
            suzanneVy = 0.55;
            suzanneVrX = 1.15;
            suzanneVrZ = -0.78;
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
    const onPointerDown = (event: PointerEvent) => {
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
        }
    };
    const onPointerUp = (event: PointerEvent) => {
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
            entrance = Math.min(1, entrance + dt / 0.3);
            const enter = easeOutCubic(entrance);
            const lookY = pointer.x * 0.2;
            const lookX = pointer.y * 0.1;
            const active = personaRoots.get(persona)!;
            const idle = Math.sin(time * 0.9);
            active.scale.setScalar(0.58 + enter * 0.42);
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
            // Suzanne's eyes follow the cursor even before the egg is opened.
            if (suzanne.visible) {
                suzanneEyes.forEach((eye, index) => {
                    eye.group.position.x = eye.baseX + pointer.x * 0.027 + (index === 0 ? 0.175 : -0.175) * 0;
                    eye.group.position.y = 1.245 - pointer.y * 0.018;
                });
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
