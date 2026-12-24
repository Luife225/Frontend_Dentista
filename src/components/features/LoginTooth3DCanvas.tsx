import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

export type LoginThemeId = "obsidian" | "emerald" | "ivory"
export type ToothClinicalStage = "CARIES" | "RESTAURACION" | "CORONA"

interface LoginTooth3DCanvasProps {
  theme: LoginThemeId
  stage: ToothClinicalStage
}

interface Theme3DConfig {
  marbleBase: string
  marbleVein: string
  kintsugiCore: string
  kintsugiEdge: string
  kintsugiEmissive: string
  keyLight: string
  rimLight: string
  warmBackLight: string
  pedestalTop: string
  pedestalSide: string
}

const THEME_3D_CONFIG: Record<LoginThemeId, Theme3DConfig> = {
  obsidian: {
    marbleBase: "#F7F4ED",
    marbleVein: "#9E9990",
    kintsugiCore: "#F2C763",
    kintsugiEdge: "#7F5010",
    kintsugiEmissive: "#C88922",
    keyLight: "#FFF5E2",
    rimLight: "#F2C763",
    warmBackLight: "#D98A36",
    pedestalTop: "#272522",
    pedestalSide: "#181715",
  },
  emerald: {
    marbleBase: "#F3FAF8",
    marbleVein: "#8BA6A1",
    kintsugiCore: "#8EE8B8",
    kintsugiEdge: "#0E5248",
    kintsugiEmissive: "#1E8C82",
    keyLight: "#ECFAF5",
    rimLight: "#B8F2C2",
    warmBackLight: "#2BA89D",
    pedestalTop: "#133330",
    pedestalSide: "#091D1B",
  },
  ivory: {
    marbleBase: "#FCFBF8",
    marbleVein: "#AEA9A0",
    kintsugiCore: "#D9AE52",
    kintsugiEdge: "#7A5216",
    kintsugiEmissive: "#A67721",
    keyLight: "#FFFFFF",
    rimLight: "#F5E2B8",
    warmBackLight: "#D9F4F2",
    pedestalTop: "#DFD9CE",
    pedestalSide: "#C9C2B6",
  },
}

/**
 * Generates stage-aware PBR textures (1024x1024):
 * - CARIES: Porcelain tooth with localized dark-crimson/amber carious lesion + micro-fissures
 * - RESTAURACION: Clean porcelain tooth with luminous blue-teal adhesive composite restoration
 * - CORONA: Flawless Carrara porcelain with glowing golden/emerald Kintsugi luxury perfection
 */
function createStageTextures(cfg: Theme3DConfig, stage: ToothClinicalStage) {
  const size = 1024
  const makeCanvas = () => {
    const c = document.createElement("canvas")
    c.width = size
    c.height = size
    return c
  }

  const albedoCanvas = makeCanvas()
  const metalCanvas = makeCanvas()
  const roughCanvas = makeCanvas()
  const bumpCanvas = makeCanvas()
  const emissiveCanvas = makeCanvas()

  const aCtx = albedoCanvas.getContext("2d")!
  const mCtx = metalCanvas.getContext("2d")!
  const rCtx = roughCanvas.getContext("2d")!
  const bCtx = bumpCanvas.getContext("2d")!
  const eCtx = emissiveCanvas.getContext("2d")!

  // Base porcelain enamel
  aCtx.fillStyle = stage === "CARIES" ? "#EFEAE0" : cfg.marbleBase
  aCtx.fillRect(0, 0, size, size)
  mCtx.fillStyle = "#000000"
  mCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = stage === "CARIES" ? "#565656" : "#363636"
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = "#888888"
  bCtx.fillRect(0, 0, size, size)
  eCtx.fillStyle = "#000000"
  eCtx.fillRect(0, 0, size, size)

  let seed = 7319
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  // Subtle mineral porcelain variation
  for (let i = 0; i < 20; i++) {
    const cx = rand() * size
    const cy = rand() * size
    const rad = 110 + rand() * 180
    const grad = aCtx.createRadialGradient(cx, cy, 8, cx, cy, rad)
    grad.addColorStop(0, "rgba(155, 150, 142, 0.07)")
    grad.addColorStop(1, "rgba(155, 150, 142, 0)")
    aCtx.fillStyle = grad
    aCtx.fillRect(0, 0, size, size)
  }

  if (stage === "CARIES") {
    // Realistic carious lesion on occlusal-buccal crown (front-facing around u=0.5, v=0.18-0.36)
    const lesions = [
      { x: 520, y: 235, r: 92 },
      { x: 465, y: 275, r: 58 },
      { x: 575, y: 265, r: 46 },
    ]
    for (const l of lesions) {
      const g = aCtx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r)
      g.addColorStop(0, "rgba(42, 14, 14, 0.96)")
      g.addColorStop(0.45, "rgba(118, 28, 28, 0.85)")
      g.addColorStop(0.75, "rgba(196, 86, 46, 0.48)")
      g.addColorStop(1, "rgba(196, 86, 46, 0)")
      aCtx.fillStyle = g
      aCtx.beginPath()
      aCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2)
      aCtx.fill()

      // Rough pitted texture inside caries
      const rg = rCtx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r)
      rg.addColorStop(0, "#E0E0E0")
      rg.addColorStop(1, "rgba(224,224,224,0)")
      rCtx.fillStyle = rg
      rCtx.beginPath()
      rCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2)
      rCtx.fill()

      // Depressed cavity bump
      const bg = bCtx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r)
      bg.addColorStop(0, "#101010")
      bg.addColorStop(1, "rgba(16,16,16,0)")
      bCtx.fillStyle = bg
      bCtx.beginPath()
      bCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2)
      bCtx.fill()

      // Subtle diagnostic crimson warning glow
      const eg = eCtx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r * 0.9)
      eg.addColorStop(0, "rgba(225, 45, 72, 0.65)")
      eg.addColorStop(1, "rgba(225, 45, 72, 0)")
      eCtx.fillStyle = eg
      eCtx.beginPath()
      eCtx.arc(l.x, l.y, l.r * 0.9, 0, Math.PI * 2)
      eCtx.fill()
    }
  } else if (stage === "RESTAURACION") {
    // Adhesive resin / composite restoration curing smoothly over the prepared cavity
    const patch = { x: 518, y: 245, r: 96 }
    const g = aCtx.createRadialGradient(patch.x, patch.y, 10, patch.x, patch.y, patch.r)
    g.addColorStop(0, "rgba(56, 189, 248, 0.92)")
    g.addColorStop(0.58, "rgba(14, 165, 233, 0.78)")
    g.addColorStop(0.84, "rgba(186, 230, 253, 0.45)")
    g.addColorStop(1, "rgba(186, 230, 253, 0)")
    aCtx.fillStyle = g
    aCtx.beginPath()
    aCtx.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2)
    aCtx.fill()

    // Glossy cured resin finish
    const rg = rCtx.createRadialGradient(patch.x, patch.y, 8, patch.x, patch.y, patch.r)
    rg.addColorStop(0, "#121212")
    rg.addColorStop(1, "rgba(18,18,18,0)")
    rCtx.fillStyle = rg
    rCtx.beginPath()
    rCtx.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2)
    rCtx.fill()

    // Luminous UV curing aura
    const eg = eCtx.createRadialGradient(patch.x, patch.y, 6, patch.x, patch.y, patch.r)
    eg.addColorStop(0, "rgba(56, 189, 248, 0.75)")
    eg.addColorStop(0.7, "rgba(14, 165, 233, 0.25)")
    eg.addColorStop(1, "rgba(14, 165, 233, 0)")
    eCtx.fillStyle = eg
    eCtx.beginPath()
    eCtx.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2)
    eCtx.fill()
  } else {
    // CORONA 100%: Pristine marble + glowing luxury Kintsugi veins
    for (let v = 0; v < 18; v++) {
      let x = rand() * size
      let y = rand() * size
      const steps = 14 + Math.floor(rand() * 16)
      aCtx.beginPath()
      aCtx.moveTo(x, y)
      for (let s = 0; s < steps; s++) {
        x += (rand() - 0.35) * 44
        y += (rand() - 0.5) * 30
        aCtx.lineTo(x, y)
      }
      aCtx.strokeStyle = cfg.marbleVein
      aCtx.globalAlpha = 0.08 + rand() * 0.1
      aCtx.lineWidth = 1.2 + rand() * 3.2
      aCtx.lineCap = "round"
      aCtx.stroke()
    }
    aCtx.globalAlpha = 1.0

    const drawKintsugi = (pts: Array<[number, number]>, width: number) => {
      const stroke = (ctx: CanvasRenderingContext2D, color: string, w: number, alpha = 1) => {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(pts[0][0], pts[0][1])
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) * 0.5
          const my = (pts[i][1] + pts[i + 1][1]) * 0.5
          ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my)
        }
        ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1])
        ctx.strokeStyle = color
        ctx.lineWidth = w
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.globalAlpha = alpha
        ctx.stroke()
        ctx.restore()
      }
      stroke(aCtx, cfg.kintsugiEdge, width + 5, 0.85)
      stroke(aCtx, cfg.kintsugiCore, width, 1.0)
      stroke(aCtx, "#FFF6D8", Math.max(1.5, width * 0.35), 0.72)
      stroke(mCtx, "#FFFFFF", width + 2, 1.0)
      stroke(rCtx, "#101010", width + 2, 1.0)
      stroke(bCtx, "#262626", width + 4, 0.85)
      stroke(eCtx, cfg.kintsugiEmissive, width + 1, 0.8)
    }

    drawKintsugi(
      [
        [150, 170],
        [230, 320],
        [340, 440],
        [470, 560],
        [600, 480],
        [735, 360],
        [830, 200],
      ],
      10,
    )
    drawKintsugi(
      [
        [340, 440],
        [280, 610],
        [250, 790],
      ],
      7,
    )
    drawKintsugi(
      [
        [600, 480],
        [710, 600],
        [825, 700],
      ],
      6.5,
    )
  }

  const toTex = (canvas: HTMLCanvasElement, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  return {
    map: toTex(albedoCanvas, true),
    metalnessMap: toTex(metalCanvas),
    roughnessMap: toTex(roughCanvas),
    bumpMap: toTex(bumpCanvas),
    emissiveMap: toTex(emissiveCanvas, true),
  }
}

function applyUnifiedToothUVs(geo: THREE.BufferGeometry, minY = -1.65, maxY = 1.35) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute
  const uvs = new Float32Array(pos.count * 2)
  const span = maxY - minY
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    uvs[i * 2] = (Math.atan2(x, z) + Math.PI) / (Math.PI * 2)
    uvs[i * 2 + 1] = THREE.MathUtils.clamp(1 - (y - minY) / span, 0.01, 0.99)
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
}

function createSmoothMolarCrownGeometry(scale = 1.0): THREE.BufferGeometry {
  const radialSegs = 80
  const heightSegs = 54
  const positions: number[] = []
  const indices: number[] = []

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs
    let rProfile: number
    let yBase: number
    if (v < 0.72) {
      const t = v / 0.72
      yBase = -0.22 + t * 1.16
      rProfile = 0.74 + 0.30 * Math.sin(t * Math.PI * 0.78)
    } else {
      const t = (v - 0.72) / 0.28
      rProfile = 1.0 * Math.cos(t * Math.PI * 0.5)
      if (iy === heightSegs) rProfile = 0.001
      yBase = 0.94 + 0.16 * Math.sin(t * Math.PI * 0.55) - 0.18 * Math.pow(t, 1.8)
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs
      const theta = u * Math.PI * 2
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const sq = 1 + 0.11 * Math.cos(4 * theta)
      const rx = 0.94 * rProfile * sq * scale
      const rz = 0.86 * rProfile * sq * scale

      let cuspLift = 0
      if (v > 0.45) {
        const rimWeight = Math.sin(((v - 0.45) / 0.55) * Math.PI)
        const fourLobes = 0.5 + 0.5 * Math.cos(4 * (theta - Math.PI / 4))
        cuspLift = 0.22 * rimWeight * Math.pow(fourLobes, 1.35)
      }

      positions.push(cosT * rx, (yBase + cuspLift) * scale, sinT * rz)
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix
      const b = a + 1
      const c = a + (radialSegs + 1)
      const d = c + 1
      indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  applyUnifiedToothUVs(geo)
  return geo
}

function createSmoothCurvedRootGeometry(
  curvePoints: THREE.Vector3[],
  baseRadius: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints)
  const lengthSegs = 40
  const radialSegs = 32
  const frames = curve.computeFrenetFrames(lengthSegs, false)
  const positions: number[] = []
  const indices: number[] = []
  const pt = new THREE.Vector3()
  const normal = new THREE.Vector3()

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    curve.getPointAt(t, pt)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    let radius: number
    if (t < 0.88) {
      const k = t / 0.88
      radius = baseRadius * (1 - 0.68 * Math.pow(k, 1.25))
    } else {
      const k = (t - 0.88) / 0.12
      radius = baseRadius * 0.32 * Math.cos(k * Math.PI * 0.5)
      if (i === lengthSegs) radius = 0.001
    }
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2
      normal.set(0, 0, 0).addScaledVector(N, Math.cos(theta)).addScaledVector(B, Math.sin(theta))
      positions.push(pt.x + normal.x * radius, pt.y + normal.y * radius, pt.z + normal.z * radius)
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j
      const b = a + 1
      const c = a + (radialSegs + 1)
      const d = c + 1
      indices.push(a, b, c)
      indices.push(b, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  applyUnifiedToothUVs(geo)
  return geo
}

export default function LoginTooth3DCanvas({ theme, stage }: LoginTooth3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<ToothClinicalStage>(stage)
  stageRef.current = stage

  const sceneRefs = useRef<{
    enamelMat: THREE.MeshPhysicalMaterial
    crownCapMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
    scanRingMesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
    pedestalTopMat: THREE.MeshStandardMaterial
    pedestalSideMat: THREE.MeshStandardMaterial
    keyLight: THREE.DirectionalLight
    rimLight: THREE.DirectionalLight
    backLight: THREE.PointLight
    particleMat: THREE.PointsMaterial
    textures: ReturnType<typeof createStageTextures>
  } | null>(null)

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      })
    } catch {
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(container.clientWidth || 460, container.clientHeight || 400)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.14
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.innerHTML = ""
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const env = new RoomEnvironment()
    const envRT = pmrem.fromScene(env, 0.04)
    scene.environment = envRT.texture
    env.dispose()

    const camera = new THREE.PerspectiveCamera(
      32,
      (container.clientWidth || 460) / (container.clientHeight || 400),
      0.1,
      50,
    )
    camera.position.set(0.25, 0.45, 6.2)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.enablePan = false
    controls.minDistance = 4.2
    controls.maxDistance = 8.5
    controls.autoRotate = true
    controls.autoRotateSpeed = 1.35
    controls.target.set(0, -0.1, 0)

    const cfg = THEME_3D_CONFIG[theme]

    const hemi = new THREE.HemisphereLight("#ffffff", "#241e18", 0.58)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(cfg.keyLight, 2.0)
    keyLight.position.set(4.0, 5.5, 5.5)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(cfg.rimLight, 1.85)
    rimLight.position.set(-4.5, 3.0, -3.5)
    scene.add(rimLight)

    const backLight = new THREE.PointLight(cfg.warmBackLight, 2.0, 10)
    backLight.position.set(1.6, -0.4, -2.5)
    scene.add(backLight)

    const heroGroup = new THREE.Group()
    scene.add(heroGroup)

    // Base Molar (4-cusp crown + 3 anatomical roots)
    const textures = createStageTextures(cfg, stage)
    const enamelMat = new THREE.MeshPhysicalMaterial({
      map: textures.map,
      metalnessMap: textures.metalnessMap,
      roughnessMap: textures.roughnessMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.03,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: textures.emissiveMap,
      emissiveIntensity: 0.52,
      metalness: 1.0,
      roughness: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
    })

    const crownGeo = createSmoothMolarCrownGeometry(1.0)
    heroGroup.add(new THREE.Mesh(crownGeo, enamelMat))

    const rootGeos = [
      createSmoothCurvedRootGeometry(
        [
          new THREE.Vector3(-0.34, 0.12, 0.16),
          new THREE.Vector3(-0.48, -0.38, 0.22),
          new THREE.Vector3(-0.54, -0.96, 0.18),
          new THREE.Vector3(-0.42, -1.52, 0.12),
        ],
        0.4,
      ),
      createSmoothCurvedRootGeometry(
        [
          new THREE.Vector3(0.34, 0.12, 0.16),
          new THREE.Vector3(0.48, -0.38, 0.22),
          new THREE.Vector3(0.54, -0.96, 0.18),
          new THREE.Vector3(0.42, -1.52, 0.12),
        ],
        0.4,
      ),
      createSmoothCurvedRootGeometry(
        [
          new THREE.Vector3(0.0, 0.14, -0.26),
          new THREE.Vector3(0.0, -0.42, -0.44),
          new THREE.Vector3(0.0, -1.02, -0.48),
          new THREE.Vector3(0.0, -1.54, -0.36),
        ],
        0.42,
      ),
    ]
    for (const rGeo of rootGeos) {
      heroGroup.add(new THREE.Mesh(rGeo, enamelMat))
    }

    // Animated Prosthetic Luxury Crown Shell (descends & seats seamlessly in Stage 3: CORONA!)
    const crownCapGeo = createSmoothMolarCrownGeometry(1.035)
    const crownCapMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(cfg.kintsugiCore),
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: stage === "CORONA" ? 0.34 : 0.0,
      envMapIntensity: 1.6,
    })
    const crownCapMesh = new THREE.Mesh(crownCapGeo, crownCapMat)
    crownCapMesh.position.y = stage === "CORONA" ? 0.0 : 1.15
    heroGroup.add(crownCapMesh)

    // Animated Diagnostic / UV Curing Laser Ring
    const scanRingGeo = new THREE.TorusGeometry(1.16, 0.016, 16, 64)
    const scanRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f43f5e"),
      transparent: true,
      opacity: 0.75,
    })
    const scanRingMesh = new THREE.Mesh(scanRingGeo, scanRingMat)
    scanRingMesh.rotation.x = Math.PI / 2
    heroGroup.add(scanRingMesh)

    // Architectural stone pedestal
    const pedestalGeo = new THREE.CylinderGeometry(1.38, 1.52, 0.3, 56)
    const pedestalTopMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.pedestalTop),
      roughness: 0.88,
      metalness: 0.08,
    })
    const pedestalSideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.pedestalSide),
      roughness: 0.94,
      metalness: 0.06,
    })
    const pedestal = new THREE.Mesh(pedestalGeo, [
      pedestalSideMat,
      pedestalTopMat,
      pedestalSideMat,
    ])
    pedestal.position.y = -1.68
    heroGroup.add(pedestal)

    // Contact shadow disc
    const shadowCanvas = document.createElement("canvas")
    shadowCanvas.width = 256
    shadowCanvas.height = 256
    const sCtx = shadowCanvas.getContext("2d")!
    const sGrad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 120)
    sGrad.addColorStop(0, "rgba(0,0,0,0.48)")
    sGrad.addColorStop(0.55, "rgba(0,0,0,0.18)")
    sGrad.addColorStop(1, "rgba(0,0,0,0)")
    sCtx.fillStyle = sGrad
    sCtx.fillRect(0, 0, 256, 256)
    const shadowTex = new THREE.CanvasTexture(shadowCanvas)
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    )
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = -1.525
    heroGroup.add(shadowPlane)

    // Floating bokeh particles
    const particleCount = 34
    const pPositions = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 5.0
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.2
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.8 - 0.6
    }
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(cfg.kintsugiCore),
      size: 0.042,
      transparent: true,
      opacity: 0.48,
    })
    const particles = new THREE.Points(particleGeo, particleMat)
    scene.add(particles)

    sceneRefs.current = {
      enamelMat,
      crownCapMesh,
      scanRingMesh,
      pedestalTopMat,
      pedestalSideMat,
      keyLight,
      rimLight,
      backLight,
      particleMat,
      textures,
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, entry.contentRect.width)
        const h = Math.max(240, entry.contentRect.height)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
    })
    resizeObserver.observe(container)

    let rafId = 0
    let disposed = false
    let isDocVisible = typeof document === "undefined" ? true : !document.hidden
    let isInViewport = true
    let elapsedTotal = 0
    let lastTs = performance.now()

    const colorCaries = new THREE.Color("#f43f5e")
    const colorRestauracion = new THREE.Color("#38bdf8")
    const colorCorona = new THREE.Color("#f2c763")

    const animate = (now: number) => {
      if (disposed || !isDocVisible || !isInViewport) {
        rafId = 0
        return
      }
      rafId = requestAnimationFrame(animate)
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000))
      lastTs = now
      elapsedTotal += dt
      const t = elapsedTotal
      const curStage = stageRef.current

      heroGroup.position.y = Math.sin(t * 1.15) * 0.055
      particles.rotation.y = t * 0.04

      // Stage-specific 3D kinetic animations (0 alocaciones por frame)
      if (curStage === "CARIES") {
        scanRingMesh.position.y = 0.35 + Math.sin(t * 2.6) * 0.55
        scanRingMesh.material.color.lerp(colorCaries, 0.12)
        scanRingMesh.material.opacity = THREE.MathUtils.lerp(
          scanRingMesh.material.opacity,
          0.72,
          0.1,
        )
        crownCapMesh.position.y = THREE.MathUtils.lerp(crownCapMesh.position.y, 1.35, 0.08)
        crownCapMesh.material.opacity = THREE.MathUtils.lerp(crownCapMesh.material.opacity, 0.0, 0.12)
      } else if (curStage === "RESTAURACION") {
        scanRingMesh.position.y = 0.48 + Math.sin(t * 3.4) * 0.38
        scanRingMesh.material.color.lerp(colorRestauracion, 0.12)
        scanRingMesh.material.opacity = THREE.MathUtils.lerp(
          scanRingMesh.material.opacity,
          0.82,
          0.1,
        )
        crownCapMesh.position.y = THREE.MathUtils.lerp(crownCapMesh.position.y, 0.95, 0.08)
        crownCapMesh.material.opacity = THREE.MathUtils.lerp(crownCapMesh.material.opacity, 0.0, 0.12)
      } else {
        scanRingMesh.position.y = THREE.MathUtils.lerp(scanRingMesh.position.y, -0.05, 0.08)
        scanRingMesh.material.color.lerp(colorCorona, 0.12)
        scanRingMesh.material.opacity = THREE.MathUtils.lerp(
          scanRingMesh.material.opacity,
          0.35 + 0.15 * Math.sin(t * 2.2),
          0.1,
        )
        crownCapMesh.position.y = THREE.MathUtils.lerp(crownCapMesh.position.y, 0.0, 0.075)
        crownCapMesh.material.opacity = THREE.MathUtils.lerp(
          crownCapMesh.material.opacity,
          0.34,
          0.08,
        )
      }

      controls.update()
      renderer.render(scene, camera)
    }

    const syncLoop = () => {
      if (disposed) return
      if (isDocVisible && isInViewport) {
        if (rafId === 0) {
          lastTs = performance.now()
          rafId = requestAnimationFrame(animate)
        }
      } else if (rafId !== 0) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const onVisibilityChange = () => {
      isDocVisible = !document.hidden
      syncLoop()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                isInViewport = entry.isIntersecting
              }
              syncLoop()
            },
            { threshold: 0.02 },
          )
        : null
    intersectionObserver?.observe(container)

    syncLoop()

    return () => {
      disposed = true
      if (rafId !== 0) cancelAnimationFrame(rafId)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      intersectionObserver?.disconnect()
      resizeObserver.disconnect()
      controls.dispose()
      crownGeo.dispose()
      crownCapGeo.dispose()
      crownCapMat.dispose()
      scanRingGeo.dispose()
      scanRingMat.dispose()
      rootGeos.forEach((g) => g.dispose())
      enamelMat.dispose()
      if (sceneRefs.current) {
        Object.values(sceneRefs.current.textures).forEach((tx) => tx.dispose())
      }
      pedestalGeo.dispose()
      pedestalTopMat.dispose()
      pedestalSideMat.dispose()
      shadowPlane.geometry.dispose()
      ;(shadowPlane.material as THREE.Material).dispose()
      shadowTex.dispose()
      particleGeo.dispose()
      particleMat.dispose()
      envRT.dispose()
      pmrem.dispose()
      renderer.dispose()
      sceneRefs.current = null
    }
  }, [])

  // Update PBR textures & lighting whenever theme OR clinical stage changes
  useEffect(() => {
    const refs = sceneRefs.current
    if (!refs) return
    const cfg = THEME_3D_CONFIG[theme]

    const oldTex = refs.textures
    const nextTex = createStageTextures(cfg, stage)
    refs.textures = nextTex

    refs.enamelMat.map = nextTex.map
    refs.enamelMat.metalnessMap = nextTex.metalnessMap
    refs.enamelMat.roughnessMap = nextTex.roughnessMap
    refs.enamelMat.bumpMap = nextTex.bumpMap
    refs.enamelMat.emissiveMap = nextTex.emissiveMap
    refs.enamelMat.needsUpdate = true
    Object.values(oldTex).forEach((tx) => tx.dispose())

    refs.crownCapMesh.material.color.set(cfg.kintsugiCore)
    refs.pedestalTopMat.color.set(cfg.pedestalTop)
    refs.pedestalSideMat.color.set(cfg.pedestalSide)
    refs.keyLight.color.set(cfg.keyLight)
    refs.rimLight.color.set(cfg.rimLight)
    refs.backLight.color.set(cfg.warmBackLight)
    refs.particleMat.color.set(
      stage === "CARIES" ? "#f43f5e" : stage === "RESTAURACION" ? "#38bdf8" : cfg.kintsugiCore,
    )
  }, [theme, stage])

  return (
    <div className="relative w-full h-full cursor-grab active:cursor-grabbing">
      <div ref={mountRef} className="w-full h-full" />
    </div>
  )
}
