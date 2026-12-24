import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useCallback,
} from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  ALL_TEETH,
  CONDITIONS_MAP,
  FACE_LABELS,
  LOWER_ARCH,
  TOOTH_METADATA_MAP,
  UPPER_ARCH,
  type FaceCode,
  type ToothFindingEntry,
  type ToothKind,
  type ToothMetadata,
} from './odontogramMetadata'

export type CameraPreset = 'FRONTAL' | 'OCLUSAL_SUP' | 'OCLUSAL_INF' | 'LATERAL_DER' | 'LATERAL_IZQ'

export interface Odontogram3DHandle {
  captureSnapshot: () => string | null
  focusTooth: (piece: number) => void
  setCameraPreset: (preset: CameraPreset) => void
}

interface Odontogram3DCanvasProps {
  findingsMap: Map<string, ToothFindingEntry>
  selectedTooth: number | null
  selectedFace: FaceCode | null
  activeCondition: string
  isReadOnly: boolean
  onSelectTooth: (piece: number, face: FaceCode) => void
  onPaintFace: (piece: number, face: FaceCode) => void
}

interface ToothSceneNode {
  piece: number
  meta: ToothMetadata
  group: THREE.Group
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
  halo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  baseColors: Float32Array
  vertexFaces: FaceCode[]
  vertexIsCrown: Uint8Array
  basePosition: THREE.Vector3
  archSign: number // +1 upper, -1 lower
}

/**
 * Builds a high-craft parametric 3D anatomical tooth geometry differentiated by FDI class
 * (Central/Lateral Incisor, Canine, Premolar, Molar), with sculpted crown, cervical neck,
 * occlusal cusps/fossa, and smooth tapered root.
 *
 * Local coordinate system (before arch mirroring):
 * - y in [0, crownHeight]: crown (y=0 cervical neck, y=crownHeight occlusal/incisal tip)
 * - y in [-rootHeight, 0]: root (y=-rootHeight apex)
 * - +z: Vestibular (labial/buccal outward face)
 * - -z: Lingual / Palatal inward face
 * - +x / -x: Mesial / Distal (resolved per quadrant side)
 */
function buildAnatomicalToothGeometry(meta: ToothMetadata): {
  geometry: THREE.BufferGeometry
  baseColors: Float32Array
  vertexFaces: FaceCode[]
  vertexIsCrown: Uint8Array
} {
  const radialSegs = 28
  const heightSegs = 26
  const { kind, width, crownHeight, rootHeight, depth, side } = meta

  const rxBase = width * 0.5
  const rzBase = depth * 0.5

  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const vertexFaces: FaceCode[] = []
  const vertexIsCrown: number[] = []
  const indices: number[] = []

  const enamelColor = new THREE.Color('#f7fafc')
  const enamelShade = new THREE.Color('#e9f0f4')
  const rootColor = new THREE.Color('#dfe7ec')
  const cervicalColor = new THREE.Color('#eef3f6')

  // v goes from 0 (root apex) to 1 (occlusal/incisal cap)
  // tNeck = 0.44 separates root from crown
  const tNeck = 0.44

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs
    const isCrown = v >= tNeck
    let y: number
    let profileR: number
    let zShift = 0

    if (!isCrown) {
      // Root portion: v in [0, tNeck]
      const rt = v / tNeck // 0 at apex, 1 at cervical neck
      y = -rootHeight * (1 - rt)
      // Smooth bullet-like tapered root
      profileR = Math.pow(Math.sin(rt * Math.PI * 0.5), 0.62) * 0.84
      if (iy === 0) profileR = 0.001
    } else {
      // Crown portion: v in [tNeck, 1]
      const ct = (v - tNeck) / (1 - tNeck) // 0 at neck, 1 at occlusal tip
      y = crownHeight * ct
      // Subtle anatomical bulge at cervical-middle third, gently rounding into occlusal table
      const bulge = 0.84 + 0.22 * Math.sin(ct * Math.PI * 0.88)
      const capTaper = ct > 0.82 ? Math.cos(((ct - 0.82) / 0.18) * Math.PI * 0.5) : 1.0
      profileR = bulge * Math.max(0.001, capTaper)
      if (iy === heightSegs) profileR = 0.001

      // Slight labial inclination for incisors
      if (kind === 'INCISOR_CENTRAL' || kind === 'INCISOR_LATERAL') {
        zShift = 0.03 * Math.sin(ct * Math.PI)
      }
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs
      const theta = u * Math.PI * 2
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta) // +1 = vestibular (+z), -1 = lingual (-z)

      let rx = rxBase * profileR
      let rz = rzBase * profileR
      let yMod = y

      if (isCrown) {
        const ct = (v - tNeck) / (1 - tNeck)
        // Superellipse-like squaring for realistic tooth cross-section
        const sq = kind === 'MOLAR' ? 0.14 : kind === 'PREMOLAR' ? 0.1 : 0.07
        const shapeFactor = 1 + sq * Math.cos(4 * theta)
        rx *= shapeFactor
        rz *= shapeFactor

        if (kind === 'INCISOR_CENTRAL' || kind === 'INCISOR_LATERAL') {
          // Chisel-like thinning toward the incisal edge
          rz *= 1 - 0.58 * Math.pow(ct, 1.45)
          // Subtle lingual fossa concavity
          if (sinT < 0) {
            rz *= 1 - 0.14 * Math.sin(ct * Math.PI) * Math.abs(sinT)
          }
          // Gentle incisal edge flatness
          if (ct > 0.86) {
            yMod += 0.015 * Math.cos(2 * theta)
          }
        } else if (kind === 'CANINE') {
          // Prominent pointed cusp & labial ridge
          rz *= 1 - 0.36 * Math.pow(ct, 1.4)
          if (ct > 0.65) {
            const tipBoost = ((ct - 0.65) / 0.35) * 0.095 * (1 - 0.45 * Math.abs(cosT))
            yMod += tipBoost
          }
        } else if (kind === 'PREMOLAR') {
          // Bicuspid: buccal & lingual cusps with central mesiodistal groove
          if (ct > 0.72) {
            const cFactor = (ct - 0.72) / 0.28
            const cusps = 0.055 * Math.abs(sinT) - 0.04 * (1 - Math.abs(sinT))
            yMod += cFactor * cusps
          }
        } else if (kind === 'MOLAR') {
          // Quad-cusp occlusal table with central fossa
          if (ct > 0.72) {
            const cFactor = (ct - 0.72) / 0.28
            const quadCusps = 0.052 * Math.abs(Math.sin(2 * theta)) - 0.045 * (1 - profileR)
            yMod += cFactor * quadCusps
          }
        }
      } else {
        // Subtle molar root furcation groove
        const rt = v / tNeck
        if (kind === 'MOLAR' && rt < 0.72) {
          const groove = 1 - 0.16 * Math.pow(Math.cos(theta), 2) * (1 - rt)
          rz *= groove
        }
      }

      const px = cosT * rx
      const pz = sinT * rz + zShift
      positions.push(px, yMod, pz)
      uvs.push(u, v)

      // Base pearl-enamel / root vertex color
      const c = new THREE.Color()
      if (!isCrown) {
        const rt = v / tNeck
        c.copy(rootColor).lerp(cervicalColor, rt)
      } else {
        const ct = (v - tNeck) / (1 - tNeck)
        c.copy(cervicalColor).lerp(enamelColor, Math.min(1, ct * 1.45))
        // Subtle depth shading on lingual side and occlusal fossa
        if (sinT < -0.3) c.lerp(enamelShade, 0.28)
      }
      colors.push(c.r, c.g, c.b)

      // Classify vertex face for 5-face clinical precision painting
      let vFace: FaceCode = 'VESTIBULAR'
      if (isCrown) {
        const ct = (v - tNeck) / (1 - tNeck)
        if (ct >= 0.72) {
          vFace = 'OCLUSAL'
        } else if (Math.abs(sinT) >= Math.abs(cosT) * 0.85) {
          vFace = sinT >= 0 ? 'VESTIBULAR' : 'LINGUAL'
        } else {
          // Mesial is toward midline (x=0):
          // For RIGHT side (quadrants 1 & 4), tooth is on -X side of arch, so +x local is MESIAL
          // For LEFT side (quadrants 2 & 3), tooth is on +X side of arch, so -x local is MESIAL
          const isMesial = side === 'RIGHT' ? cosT > 0 : cosT < 0
          vFace = isMesial ? 'MESIAL' : 'DISTAL'
        }
      } else {
        vFace = 'GENERAL'
      }

      vertexFaces.push(vFace)
      vertexIsCrown.push(isCrown ? 1 : 0)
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

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  return {
    geometry,
    baseColors: new Float32Array(colors),
    vertexFaces,
    vertexIsCrown: new Uint8Array(vertexIsCrown),
  }
}

/**
 * Computes anatomical parabolic dental arch coordinates for each FDI tooth.
 * Matches a graceful natural dental horseshoe curve with realistic inter-tooth spacing.
 */
function computeArchPlacement(meta: ToothMetadata): {
  position: THREE.Vector3
  rotationY: number
} {
  const archList = meta.arch === 'UPPER' ? UPPER_ARCH : LOWER_ARCH
  const idx = archList.indexOf(meta.piece as never)
  // Normalized t from -1 (right 3rd molar) to +1 (left 3rd molar), 0 at midline
  const t = (idx - 7.5) / 7.5

  // Natural catenary-parabolic arch curve
  const archWidth = meta.arch === 'UPPER' ? 2.52 : 2.38
  const archDepth = meta.arch === 'UPPER' ? 2.18 : 2.04

  // Slightly non-linear angle distribution so anterior teeth sit closer & molars sweep back
  const angle = t * (Math.PI * 0.49)
  const x = Math.sin(angle) * archWidth
  const z = Math.cos(angle) * archDepth - archDepth * 0.42

  // Base vertical cervical plane (upper teeth point downward, lower teeth point upward)
  const y = meta.arch === 'UPPER' ? 0.62 : -0.62

  // Face outward along the arch normal
  const rotationY = Math.atan2(x, Math.cos(angle) * archDepth * 1.15)

  return {
    position: new THREE.Vector3(x, y, z),
    rotationY,
  }
}

function createGingivaArc(isUpper: boolean): THREE.Mesh {
  const points: THREE.Vector3[] = []
  const archWidth = isUpper ? 2.55 : 2.40
  const archDepth = isUpper ? 2.18 : 2.04
  const yBase = isUpper ? 0.78 : -0.78

  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * 2 - 1
    const angle = t * (Math.PI * 0.50)
    const x = Math.sin(angle) * archWidth
    const z = Math.cos(angle) * archDepth - archDepth * 0.42
    points.push(new THREE.Vector3(x, yBase, z))
  }

  const curve = new THREE.CatmullRomCurve3(points)
  const geometry = new THREE.TubeGeometry(curve, 48, 0.30, 14, false)
  // Flatten tube slightly vertically so it hugs the cervical gumline gracefully
  geometry.scale(1, 0.85, 1)

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f7d8de'),
    roughness: 0.35,
    metalness: 0.0,
    transmission: 0.25,
    transparent: true,
    opacity: 0.32,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    depthWrite: false,
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 2
  return mesh
}

function inferClickedFace(localPoint: THREE.Vector3, meta: ToothMetadata): FaceCode {
  // For upper teeth, the mesh is rotated 180° around Z (or X), so we read local geometry coords directly!
  const yNorm = localPoint.y / Math.max(0.01, meta.crownHeight)
  if (yNorm >= 0.66) return 'OCLUSAL'
  if (yNorm < -0.05) return 'GENERAL'

  const absZ = Math.abs(localPoint.z)
  const absX = Math.abs(localPoint.x)
  if (absZ >= absX * 0.85) {
    return localPoint.z >= 0 ? 'VESTIBULAR' : 'LINGUAL'
  }
  const isMesial = meta.side === 'RIGHT' ? localPoint.x > 0 : localPoint.x < 0
  return isMesial ? 'MESIAL' : 'DISTAL'
}

const Odontogram3DCanvas = forwardRef<Odontogram3DHandle, Odontogram3DCanvasProps>(
  function Odontogram3DCanvas(
    {
      findingsMap,
      selectedTooth,
      selectedFace,
      activeCondition,
      isReadOnly,
      onSelectTooth,
      onPaintFace,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null)
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
    const controlsRef = useRef<OrbitControls | null>(null)
    const teethNodesRef = useRef<Map<number, ToothSceneNode>>(new Map())
    const gingivaRef = useRef<THREE.Group | null>(null)
    const cameraTargetAnimRef = useRef<{
      pos: THREE.Vector3
      target: THREE.Vector3
      active: boolean
    }>({
      pos: new THREE.Vector3(0, 0.35, 6.9),
      target: new THREE.Vector3(0, 0, 0.35),
      active: false,
    })

    // Interactive UI states
    const [jawOpen, setJawOpen] = useState<number>(28) // 0 = closed occlusion, 100 = wide open
    const [showGingiva, setShowGingiva] = useState<boolean>(false)
    const [autoRotate, setAutoRotate] = useState<boolean>(false)
    const [interactionMode, setInteractionMode] = useState<'INSPECT' | 'PAINT'>('INSPECT')
    const [activePreset, setActivePreset] = useState<CameraPreset>('FRONTAL')
    const [hoverInfo, setHoverInfo] = useState<{
      piece: number
      face: FaceCode
      x: number
      y: number
    } | null>(null)
    const [webglFailed, setWebglFailed] = useState(false)

    // Keep latest callbacks/props in refs for event listeners inside Three.js effect
    const interactionModeRef = useRef(interactionMode)
    interactionModeRef.current = interactionMode
    const isReadOnlyRef = useRef(isReadOnly)
    isReadOnlyRef.current = isReadOnly
    const onSelectToothRef = useRef(onSelectTooth)
    onSelectToothRef.current = onSelectTooth
    const onPaintFaceRef = useRef(onPaintFace)
    onPaintFaceRef.current = onPaintFace
    const selectedToothRef = useRef(selectedTooth)
    selectedToothRef.current = selectedTooth
    const autoRotateRef = useRef(autoRotate)
    autoRotateRef.current = autoRotate
    const jawOpenRef = useRef(jawOpen)
    jawOpenRef.current = jawOpen
    const wakeRenderLoopRef = useRef<((frames?: number) => void) | null>(null)

    const animateCameraTo = useCallback((pos: THREE.Vector3, target: THREE.Vector3) => {
      cameraTargetAnimRef.current = {
        pos: pos.clone(),
        target: target.clone(),
        active: true,
      }
      wakeRenderLoopRef.current?.(90)
    }, [])

    const setCameraPreset = useCallback(
      (preset: CameraPreset) => {
        setActivePreset(preset)
        setAutoRotate(false)
        switch (preset) {
          case 'FRONTAL':
            animateCameraTo(new THREE.Vector3(0, 0.25, 6.8), new THREE.Vector3(0, 0, 0.35))
            break
          case 'OCLUSAL_SUP':
            setJawOpen(82)
            animateCameraTo(new THREE.Vector3(0, -4.8, 3.2), new THREE.Vector3(0, 0.75, 0.35))
            break
          case 'OCLUSAL_INF':
            setJawOpen(82)
            animateCameraTo(new THREE.Vector3(0, 5.0, 3.2), new THREE.Vector3(0, -0.75, 0.35))
            break
          case 'LATERAL_DER':
            animateCameraTo(new THREE.Vector3(-6.2, 0.35, 2.2), new THREE.Vector3(0, 0, 0.35))
            break
          case 'LATERAL_IZQ':
            animateCameraTo(new THREE.Vector3(6.2, 0.35, 2.2), new THREE.Vector3(0, 0, 0.35))
            break
        }
      },
      [animateCameraTo]
    )

    const focusTooth = useCallback(
      (piece: number) => {
        const node = teethNodesRef.current.get(piece)
        if (!node) return
        setAutoRotate(false)
        const worldPos = new THREE.Vector3()
        node.group.getWorldPosition(worldPos)
        // Compute camera offset looking at the tooth from outside the arch
        const outward = new THREE.Vector3(worldPos.x, 0, worldPos.z + 1.1).normalize()
        const camPos = worldPos
          .clone()
          .addScaledVector(outward, 3.3)
          .add(new THREE.Vector3(0, node.archSign * -0.45, 0))
        animateCameraTo(camPos, worldPos)
      },
      [animateCameraTo]
    )

    const handleZoom = useCallback((direction: 'IN' | 'OUT') => {
      const camera = cameraRef.current
      const controls = controlsRef.current
      if (!camera || !controls) return
      const offset = camera.position.clone().sub(controls.target)
      const factor = direction === 'IN' ? 0.82 : 1.22
      const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 2.8, 12.0)
      offset.setLength(nextLen)
      animateCameraTo(controls.target.clone().add(offset), controls.target.clone())
    }, [animateCameraTo])

    useImperativeHandle(
      ref,
      () => ({
        captureSnapshot: () => {
          const renderer = rendererRef.current
          if (!renderer) return null
          try {
            return renderer.domElement.toDataURL('image/png', 1.0)
          } catch {
            return null
          }
        },
        focusTooth,
        setCameraPreset,
      }),
      [focusTooth, setCameraPreset]
    )

    // Initialize Three.js WebGL Scene once
    useEffect(() => {
      const container = mountRef.current
      if (!container) return

      let renderer: THREE.WebGLRenderer
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        })
      } catch {
        setWebglFailed(true)
        return
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(container.clientWidth || 720, container.clientHeight || 420)
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.08
      renderer.outputColorSpace = THREE.SRGBColorSpace
      container.innerHTML = ''
      container.appendChild(renderer.domElement)
      rendererRef.current = renderer

      const scene = new THREE.Scene()

      // Soft studio reflection environment (creates crisp medical-grade enamel highlights)
      const pmrem = new THREE.PMREMGenerator(renderer)
      const roomEnv = new RoomEnvironment()
      const envRT = pmrem.fromScene(roomEnv, 0.04)
      scene.environment = envRT.texture
      roomEnv.dispose()

      const camera = new THREE.PerspectiveCamera(
        34,
        (container.clientWidth || 720) / (container.clientHeight || 420),
        0.1,
        100
      )
      camera.position.set(0, 0.25, 6.8)
      cameraRef.current = camera

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.075
      controls.rotateSpeed = 0.85
      controls.zoomSpeed = 0.9
      controls.minDistance = 2.8
      controls.maxDistance = 12.0
      controls.target.set(0, 0, 0.35)
      controls.enablePan = false
      controlsRef.current = controls

      // Cancel camera preset animation if user grabs the 3D scene manually
      let isUserDragging = false
      const stopAnimOnUserDrag = () => {
        cameraTargetAnimRef.current.active = false
        isUserDragging = true
        wakeRenderLoopRef.current?.(90)
      }
      const onControlEnd = () => {
        isUserDragging = false
        wakeRenderLoopRef.current?.(45)
      }
      const onControlChange = () => {
        wakeRenderLoopRef.current?.(20)
      }
      controls.addEventListener('start', stopAnimOnUserDrag)
      controls.addEventListener('end', onControlEnd)
      controls.addEventListener('change', onControlChange)

      // 3-Point Clinical Studio Lighting
      const ambient = new THREE.HemisphereLight('#ffffff', '#d8ebe3', 0.95)
      scene.add(ambient)

      const keyLight = new THREE.DirectionalLight('#ffffff', 1.35)
      keyLight.position.set(4.5, 6.5, 7.5)
      scene.add(keyLight)

      const fillLight = new THREE.DirectionalLight('#e6f7f1', 0.72)
      fillLight.position.set(-5.5, 2.0, 4.5)
      scene.add(fillLight)

      const rimLight = new THREE.DirectionalLight('#c7f9e2', 0.55)
      rimLight.position.set(0, -3.5, -6.5)
      scene.add(rimLight)

      // Build Gingiva group (toggleable)
      const gingivaGroup = new THREE.Group()
      gingivaGroup.add(createGingivaArc(true))
      gingivaGroup.add(createGingivaArc(false))
      gingivaGroup.visible = false
      scene.add(gingivaGroup)
      gingivaRef.current = gingivaGroup

      // Build all 32 FDI teeth
      const archRoot = new THREE.Group()
      scene.add(archRoot)
      const nodesMap = new Map<number, ToothSceneNode>()
      const clickableMeshes: THREE.Mesh[] = []

      for (const piece of ALL_TEETH) {
        const meta = TOOTH_METADATA_MAP[piece]
        const { geometry, baseColors, vertexFaces, vertexIsCrown } = buildAnatomicalToothGeometry(meta)

        const material = new THREE.MeshPhysicalMaterial({
          vertexColors: true,
          roughness: 0.16,
          metalness: 0.02,
          clearcoat: 1.0,
          clearcoatRoughness: 0.09,
          reflectivity: 0.85,
          sheen: 0.25,
          sheenColor: new THREE.Color('#eefaf5'),
          envMapIntensity: 1.05,
          transparent: true,
          opacity: 1.0,
        })

        const mesh = new THREE.Mesh(geometry, material)
        mesh.userData = { piece }

        // Upper teeth point downwards (crown toward y=0, root upward)
        if (meta.arch === 'UPPER') {
          mesh.rotation.x = Math.PI
          // Flipping around X inverts Z (vestibular -> -z), so also rotate Y by PI to restore +Z vestibular!
          mesh.rotation.y = Math.PI
        }

        // Selection halo ring at cervical neck
        const haloGeo = new THREE.RingGeometry(meta.width * 0.56, meta.width * 0.68, 32)
        const haloMat = new THREE.MeshBasicMaterial({
          color: '#10b981',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
        })
        const halo = new THREE.Mesh(haloGeo, haloMat)
        halo.rotation.x = Math.PI / 2
        halo.position.y = meta.arch === 'UPPER' ? -meta.crownHeight * 0.35 : meta.crownHeight * 0.35

        const group = new THREE.Group()
        const { position, rotationY } = computeArchPlacement(meta)
        group.position.copy(position)
        group.rotation.y = rotationY
        group.add(mesh)
        group.add(halo)

        archRoot.add(group)
        clickableMeshes.push(mesh)

        nodesMap.set(piece, {
          piece,
          meta,
          group,
          mesh,
          halo,
          baseColors,
          vertexFaces,
          vertexIsCrown,
          basePosition: position.clone(),
          archSign: meta.arch === 'UPPER' ? 1 : -1,
        })
      }
      teethNodesRef.current = nodesMap

      // Raycasting for hover & click (distinguishing drag from click)
      const raycaster = new THREE.Raycaster()
      const pointer = new THREE.Vector2()
      let downX = 0
      let downY = 0
      let hoveredPiece: number | null = null

      const getHit = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const hits = raycaster.intersectObjects(clickableMeshes, false)
        if (hits.length === 0) return null
        const hit = hits[0]
        const hitMesh = hit.object as THREE.Mesh
        const piece = hitMesh.userData.piece as number
        const meta = TOOTH_METADATA_MAP[piece]
        const localPoint = hitMesh.worldToLocal(hit.point.clone())
        const face = inferClickedFace(localPoint, meta)
        return { piece, face, x: clientX - rect.left, y: clientY - rect.top }
      }

      const handlePointerDown = (e: PointerEvent) => {
        downX = e.clientX
        downY = e.clientY
      }

      let lastHoverReported: { piece: number; face: FaceCode; x: number; y: number } | null = null

      const handlePointerMove = (e: PointerEvent) => {
        if (e.buttons !== 0) {
          if (lastHoverReported !== null) {
            lastHoverReported = null
            setHoverInfo(null)
          }
          return
        }
        const hit = getHit(e.clientX, e.clientY)
        if (hit) {
          if (hoveredPiece !== hit.piece) {
            hoveredPiece = hit.piece
            wakeRenderLoopRef.current?.(30)
          }
          renderer.domElement.style.cursor = 'pointer'
          if (
            !lastHoverReported ||
            lastHoverReported.piece !== hit.piece ||
            lastHoverReported.face !== hit.face ||
            Math.hypot(hit.x - lastHoverReported.x, hit.y - lastHoverReported.y) >= 8
          ) {
            lastHoverReported = hit
            setHoverInfo({ piece: hit.piece, face: hit.face, x: hit.x, y: hit.y })
          }
        } else {
          if (hoveredPiece !== null) {
            hoveredPiece = null
            wakeRenderLoopRef.current?.(30)
          }
          renderer.domElement.style.cursor = 'grab'
          if (lastHoverReported !== null) {
            lastHoverReported = null
            setHoverInfo(null)
          }
        }
      }

      const handlePointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY)
        if (dist > 6) return // User was rotating the camera
        const hit = getHit(e.clientX, e.clientY)
        if (!hit) return

        if (interactionModeRef.current === 'PAINT' && !isReadOnlyRef.current) {
          onPaintFaceRef.current(hit.piece, hit.face)
        } else {
          onSelectToothRef.current(hit.piece, hit.face)
        }
      }

      const handlePointerLeave = () => {
        if (hoveredPiece !== null) {
          hoveredPiece = null
          wakeRenderLoopRef.current?.(30)
        }
        if (lastHoverReported !== null) {
          lastHoverReported = null
          setHoverInfo(null)
        }
      }

      renderer.domElement.addEventListener('pointerdown', handlePointerDown)
      renderer.domElement.addEventListener('pointermove', handlePointerMove)
      renderer.domElement.addEventListener('pointerup', handlePointerUp)
      renderer.domElement.addEventListener('pointerleave', handlePointerLeave)

      // Responsive ResizeObserver
      const resizeObserver = new ResizeObserver(entries => {
        for (const entry of entries) {
          const w = Math.max(300, entry.contentRect.width)
          const h = Math.max(320, entry.contentRect.height)
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h)
        }
        wakeRenderLoopRef.current?.(10)
      })
      resizeObserver.observe(container)

      // Animation Loop con pausa automática fuera de pantalla / pestaña oculta / escena en reposo
      let rafId = 0
      let disposed = false
      let isDocVisible = typeof document === 'undefined' ? true : !document.hidden
      let isInViewport = true
      let keepAliveFrames = 60
      let elapsedTotal = 0
      let lastTs = performance.now()
      const tmpScaleVec = new THREE.Vector3()

      const animate = (now: number) => {
        if (disposed || !isDocVisible || !isInViewport) {
          rafId = 0
          return
        }

        const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000))
        lastTs = now
        elapsedTotal += dt

        // Smooth camera preset / tooth focus transition
        if (cameraTargetAnimRef.current.active) {
          camera.position.lerp(cameraTargetAnimRef.current.pos, 0.085)
          controls.target.lerp(cameraTargetAnimRef.current.target, 0.085)
          if (
            camera.position.distanceTo(cameraTargetAnimRef.current.pos) < 0.03 &&
            controls.target.distanceTo(cameraTargetAnimRef.current.target) < 0.03
          ) {
            cameraTargetAnimRef.current.active = false
          }
        }

        controls.autoRotate = autoRotateRef.current
        controls.autoRotateSpeed = 1.6
        const controlsMoved = controls.update()

        // Smooth jaw separation & subtle hover/selection lift
        const jawSpread = (jawOpenRef.current / 100) * 0.62
        let stillAnimatingTransforms = false
        if (gingivaRef.current) {
          const [upperG, lowerG] = gingivaRef.current.children
          if (upperG) {
            upperG.position.y = THREE.MathUtils.lerp(upperG.position.y, jawSpread, 0.12)
            if (Math.abs(upperG.position.y - jawSpread) > 0.001) stillAnimatingTransforms = true
          }
          if (lowerG) {
            lowerG.position.y = THREE.MathUtils.lerp(lowerG.position.y, -jawSpread, 0.12)
          }
        }

        const sel = selectedToothRef.current
        nodesMap.forEach(node => {
          const isSelected = sel === node.piece
          const isHovered = hoveredPiece === node.piece
          const extraLift = isSelected ? -0.09 * node.archSign : isHovered ? -0.04 * node.archSign : 0
          const targetY = node.basePosition.y + node.archSign * jawSpread + extraLift
          node.group.position.y = THREE.MathUtils.lerp(node.group.position.y, targetY, 0.14)
          if (Math.abs(node.group.position.y - targetY) > 0.001) stillAnimatingTransforms = true

          const targetScale = isSelected ? 1.07 : isHovered ? 1.03 : 1.0
          tmpScaleVec.set(targetScale, targetScale, targetScale)
          node.mesh.scale.lerp(tmpScaleVec, 0.16)
          if (Math.abs(node.mesh.scale.x - targetScale) > 0.001) stillAnimatingTransforms = true

          const haloOpacity = isSelected ? 0.68 + 0.22 * Math.sin(elapsedTotal * 4.0) : isHovered ? 0.32 : 0.0
          node.halo.material.opacity = THREE.MathUtils.lerp(node.halo.material.opacity, haloOpacity, 0.18)
        })

        renderer.render(scene, camera)

        if (keepAliveFrames > 0) keepAliveFrames -= 1
        const shouldKeepRunning =
          keepAliveFrames > 0 ||
          isUserDragging ||
          controlsMoved ||
          autoRotateRef.current ||
          cameraTargetAnimRef.current.active ||
          stillAnimatingTransforms ||
          sel !== null

        if (shouldKeepRunning) {
          rafId = requestAnimationFrame(animate)
        } else {
          rafId = 0
        }
      }

      const wakeLoop = (frames = 45) => {
        if (disposed) return
        keepAliveFrames = Math.max(keepAliveFrames, frames)
        if (isDocVisible && isInViewport && rafId === 0) {
          lastTs = performance.now()
          rafId = requestAnimationFrame(animate)
        }
      }
      wakeRenderLoopRef.current = wakeLoop

      const onVisibilityChange = () => {
        isDocVisible = !document.hidden
        if (isDocVisible) {
          wakeLoop(30)
        } else if (rafId !== 0) {
          cancelAnimationFrame(rafId)
          rafId = 0
        }
      }
      document.addEventListener('visibilitychange', onVisibilityChange)

      const intersectionObserver =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              entries => {
                for (const entry of entries) {
                  isInViewport = entry.isIntersecting
                }
                if (isInViewport) {
                  wakeLoop(30)
                } else if (rafId !== 0) {
                  cancelAnimationFrame(rafId)
                  rafId = 0
                }
              },
              { threshold: 0.02 }
            )
          : null
      intersectionObserver?.observe(container)

      wakeLoop(60)

      return () => {
        disposed = true
        wakeRenderLoopRef.current = null
        if (rafId !== 0) cancelAnimationFrame(rafId)
        document.removeEventListener('visibilitychange', onVisibilityChange)
        intersectionObserver?.disconnect()
        resizeObserver.disconnect()
        controls.removeEventListener('start', stopAnimOnUserDrag)
        controls.removeEventListener('end', onControlEnd)
        controls.removeEventListener('change', onControlChange)
        controls.dispose()
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
        renderer.domElement.removeEventListener('pointermove', handlePointerMove)
        renderer.domElement.removeEventListener('pointerup', handlePointerUp)
        renderer.domElement.removeEventListener('pointerleave', handlePointerLeave)
        nodesMap.forEach(node => {
          node.mesh.geometry.dispose()
          node.mesh.material.dispose()
          node.halo.geometry.dispose()
          node.halo.material.dispose()
        })
        gingivaGroup.children.forEach(child => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose()
            ;(child.material as THREE.Material).dispose()
          }
        })
        envRT.dispose()
        pmrem.dispose()
        renderer.dispose()
        rendererRef.current = null
      }
    }, [])

    // Sync gingiva visibility & wake render loop on interactive state changes
    useEffect(() => {
      if (gingivaRef.current) {
        gingivaRef.current.visible = showGingiva
      }
      wakeRenderLoopRef.current?.(35)
    }, [showGingiva, jawOpen, autoRotate, selectedTooth])

    // Repaint 3D tooth vertex colors & materials whenever findingsMap or selectedFace changes
    useEffect(() => {
      const nodes = teethNodesRef.current
      if (nodes.size === 0) return

      const tmpColor = new THREE.Color()
      const paintColor = new THREE.Color()

      nodes.forEach(node => {
        const { piece, mesh, baseColors, vertexFaces, vertexIsCrown } = node
        const colorAttr = mesh.geometry.getAttribute('color') as THREE.BufferAttribute
        const arr = colorAttr.array as Float32Array
        arr.set(baseColors)

        const generalCond = findingsMap.get(`${piece}:GENERAL`)?.condition
        const mat = mesh.material

        // Reset material physical properties to enamel defaults
        mat.opacity = 1.0
        mat.metalness = 0.02
        mat.roughness = 0.16
        mat.clearcoat = 1.0
        mat.wireframe = false

        if (generalCond === 'EXTRAIDO') {
          // Frosted translucent ghost silhouette for extracted tooth
          mat.opacity = 0.18
          mat.roughness = 0.65
          mat.clearcoat = 0.1
          for (let i = 0; i < vertexFaces.length; i++) {
            arr[i * 3] = 0.62
            arr[i * 3 + 1] = 0.67
            arr[i * 3 + 2] = 0.74
          }
        } else if (generalCond && generalCond !== 'SANO') {
          const condInfo = CONDITIONS_MAP[generalCond]
          paintColor.set(condInfo?.meshColor || '#10b981')

          if (generalCond === 'CORONA') {
            mat.metalness = 0.48
            mat.roughness = 0.22
          } else if (generalCond === 'IMPLANTE') {
            mat.metalness = 0.35
            mat.roughness = 0.2
          }

          for (let i = 0; i < vertexFaces.length; i++) {
            if (vertexIsCrown[i]) {
              tmpColor.setRGB(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2])
              tmpColor.lerp(paintColor, generalCond === 'CORONA' ? 0.78 : 0.68)
              arr[i * 3] = tmpColor.r
              arr[i * 3 + 1] = tmpColor.g
              arr[i * 3 + 2] = tmpColor.b
            } else if (generalCond === 'IMPLANTE') {
              // Metallic titanium root for implants
              arr[i * 3] = 0.44
              arr[i * 3 + 1] = 0.50
              arr[i * 3 + 2] = 0.58
            } else if (generalCond === 'ENDODONCIA') {
              // Subtle violet root-canal glow
              tmpColor.setRGB(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2])
              tmpColor.lerp(new THREE.Color('#7c3aed'), 0.55)
              arr[i * 3] = tmpColor.r
              arr[i * 3 + 1] = tmpColor.g
              arr[i * 3 + 2] = tmpColor.b
            }
          }
        } else {
          // Per-face 5-surface clinical precision painting
          const faceConditions: Partial<Record<FaceCode, string>> = {}
          for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as FaceCode[]) {
            const entry = findingsMap.get(`${piece}:${f}`)
            if (entry && entry.condition !== 'SANO') {
              faceConditions[f] = entry.condition
            }
          }

          if (Object.keys(faceConditions).length > 0) {
            for (let i = 0; i < vertexFaces.length; i++) {
              if (!vertexIsCrown[i]) continue
              const vFace = vertexFaces[i]
              const cond = faceConditions[vFace]
              if (cond) {
                const condInfo = CONDITIONS_MAP[cond]
                paintColor.set(condInfo?.meshColor || '#e11d48')
                tmpColor.setRGB(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2])
                tmpColor.lerp(paintColor, 0.76)
                arr[i * 3] = tmpColor.r
                arr[i * 3 + 1] = tmpColor.g
                arr[i * 3 + 2] = tmpColor.b
              }
            }
          }
        }

        // Subtle highlight on the actively selected face of the selected tooth
        if (selectedTooth === piece && selectedFace && selectedFace !== 'GENERAL' && generalCond !== 'EXTRAIDO') {
          const focusMint = new THREE.Color('#34d399')
          for (let i = 0; i < vertexFaces.length; i++) {
            if (vertexIsCrown[i] && vertexFaces[i] === selectedFace) {
              tmpColor.setRGB(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2])
              tmpColor.lerp(focusMint, 0.25)
              arr[i * 3] = tmpColor.r
              arr[i * 3 + 1] = tmpColor.g
              arr[i * 3 + 2] = tmpColor.b
            }
          }
        }

        colorAttr.needsUpdate = true
        mat.needsUpdate = true
      })
      wakeRenderLoopRef.current?.(15)
    }, [findingsMap, selectedTooth, selectedFace])

    if (webglFailed) {
      return (
        <div className="h-[430px] flex flex-col items-center justify-center rounded-3xl bg-white/80 border border-emerald-950/10 p-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Tu navegador no tiene aceleración WebGL activa en este momento.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Puedes usar la pestaña <strong>Carta 2D Clínica</strong> para registrar los hallazgos con precisión de 5 caras.
          </p>
        </div>
      )
    }

    const activeCondInfo = CONDITIONS_MAP[activeCondition] || CONDITIONS_MAP.CARIES

    return (
      <div className="relative w-full h-[430px] sm:h-[470px] select-none overflow-hidden rounded-[28px]">
        {/* Three.js WebGL Mount */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Left Vertical Jaw-Opening Slider + Zoom Controls (ORISYNC Dribbble Signature) */}
        <div className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 z-10">
          <div className="flex flex-col items-center gap-2 bg-white/85 backdrop-blur-md border border-emerald-950/[0.07] rounded-full py-3 px-2 shadow-sm">
            <span
              className="text-[9px] font-bold uppercase tracking-wider text-slate-400"
              title="Apertura interoclusal"
            >
              Abrir
            </span>
            <div className="relative h-28 flex items-center justify-center">
              <input
                type="range"
                min={0}
                max={100}
                value={jawOpen}
                onChange={e => setJawOpen(Number(e.target.value))}
                aria-label="Apertura de mordida 3D"
                className="w-24 -rotate-90 accent-[#0B3D3A] cursor-pointer"
              />
            </div>
            <span className="text-[9px] font-mono font-semibold text-slate-400">{jawOpen}%</span>
          </div>

          <div className="flex flex-col bg-white/90 backdrop-blur-md border border-emerald-950/[0.07] rounded-full shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => handleZoom('IN')}
              title="Acercar zoom"
              className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-[#B8F2C2]/60 hover:text-[#0D3B2E] font-semibold text-base transition-colors"
            >
              +
            </button>
            <div className="h-px bg-slate-100 mx-2" />
            <button
              type="button"
              onClick={() => handleZoom('OUT')}
              title="Alejar zoom"
              className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-[#B8F2C2]/60 hover:text-[#0D3B2E] font-semibold text-base transition-colors"
            >
              −
            </button>
          </div>
        </div>

        {/* Top-Right Compact 3D Controls (Interaction Mode, Gingiva, 360° Auto) */}
        <div className="absolute right-3 sm:right-5 top-3 flex flex-wrap items-center justify-end gap-1.5 z-10">
          {!isReadOnly && (
            <div className="flex items-center bg-white/90 backdrop-blur-md border border-emerald-950/[0.08] rounded-full p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setInteractionMode('INSPECT')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                  interactionMode === 'INSPECT'
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inspeccionar
              </button>
              <button
                type="button"
                onClick={() => setInteractionMode('PAINT')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                  interactionMode === 'PAINT'
                    ? 'bg-[#B8F2C2] text-[#0D3B2E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeCondInfo.dotColor }}
                />
                Pintar 3D
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGingiva(v => !v)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold backdrop-blur-md border transition-all shadow-xs ${
              showGingiva
                ? 'bg-rose-50/95 text-rose-700 border-rose-200'
                : 'bg-white/85 text-slate-600 border-emerald-950/[0.08] hover:bg-white'
            }`}
            title="Mostrar u ocultar encía translúcida"
          >
            Encía
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate(v => !v)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold backdrop-blur-md border transition-all shadow-xs ${
              autoRotate
                ? 'bg-[#B8F2C2] text-[#0D3B2E] border-emerald-300'
                : 'bg-white/85 text-slate-600 border-emerald-950/[0.08] hover:bg-white'
            }`}
            title="Rotación continua 360°"
          >
            360° Auto
          </button>
        </div>

        {/* Floating Hover Tooltip */}
        {hoverInfo && (
          <div
            className="pointer-events-none absolute z-20 px-3 py-1.5 rounded-2xl bg-[#0F172A]/92 text-white text-[11px] shadow-lg backdrop-blur-md transition-opacity"
            style={{
              left: Math.min(hoverInfo.x + 14, 520),
              top: Math.max(12, hoverInfo.y - 44),
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              <span className="font-mono text-[#B8F2C2]">#{hoverInfo.piece}</span>
              <span>{TOOTH_METADATA_MAP[hoverInfo.piece]?.shortName}</span>
            </div>
            <div className="text-[10px] text-slate-300">
              Cara: {FACE_LABELS[hoverInfo.face]}
              {!isReadOnly && interactionMode === 'PAINT'
                ? ` · Clic aplica ${activeCondInfo.label}`
                : ' · Clic selecciona'}
            </div>
          </div>
        )}

        {/* Bottom Floating Camera Presets Pill */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-white/88 backdrop-blur-md border border-emerald-950/[0.08] rounded-full px-1.5 py-1 shadow-sm max-w-[92%] overflow-x-auto">
          {(
            [
              { id: 'FRONTAL', label: 'Frontal' },
              { id: 'OCLUSAL_SUP', label: 'Oclusal Sup.' },
              { id: 'OCLUSAL_INF', label: 'Oclusal Inf.' },
              { id: 'LATERAL_DER', label: 'Der.' },
              { id: 'LATERAL_IZQ', label: 'Izq.' },
            ] as Array<{ id: CameraPreset; label: string }>
          ).map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setCameraPreset(p.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all ${
                activePreset === p.id && !autoRotate
                  ? 'bg-[#111827] text-white'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-[#0B3D3A]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    )
  }
)

export default Odontogram3DCanvas
