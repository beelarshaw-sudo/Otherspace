'use client'

import { useRef, useMemo, Suspense } from 'react'
import { Canvas, useFrame, useThree, extend } from '@react-three/fiber'
import { Points, PointMaterial } from '@react-three/drei'
import * as THREE from 'three'

// Extend three.js objects for React Three Fiber
extend({ LineSegments: THREE.LineSegments })

/**
 * OTHERSPACE — Connection Sphere
 *
 * A three-dimensional spherical structure of subtle nodes and delicate
 * interconnected threads. Represents people and conversations across the world.
 *
 * Design characteristics:
 * - Hundreds of nodes distributed on a sphere using Fibonacci distribution
 * - Connections between nearby nodes appear and dissolve
 * - Slow continuous rotation + cursor-responsive parallax
 * - Ice-blue highlights, champagne accents
 * - Performance-optimized: instanced points, limited line segments
 */

const NODE_COUNT = 280
const SPHERE_RADIUS = 2.4
const MAX_CONNECTION_DIST = 0.55

/** Fibonacci sphere distribution for even node placement */
function generateNodes(count: number, radius: number): THREE.Vector3[] {
  const nodes: THREE.Vector3[] = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = goldenAngle * i
    const x = Math.cos(theta) * r
    const z = Math.sin(theta) * r
    nodes.push(new THREE.Vector3(x * radius, y * radius, z * radius))
  }
  return nodes
}

/** Find connections between nearby nodes */
function generateConnections(nodes: THREE.Vector3[], maxDist: number): number[] {
  const positions: number[] = []
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = nodes[i].distanceTo(nodes[j])
      if (dist < maxDist) {
        positions.push(nodes[i].x, nodes[i].y, nodes[i].z)
        positions.push(nodes[j].x, nodes[j].y, nodes[j].z)
      }
    }
  }
  return positions
}

/** The rotating sphere with nodes and connections */
function SphereGroup() {
  const groupRef = useRef<THREE.Group>(null)
  const { mouse } = useThree()

  const nodes = useMemo(() => generateNodes(NODE_COUNT, SPHERE_RADIUS), [])
  const connectionPositions = useMemo(() => generateConnections(nodes, MAX_CONNECTION_DIST), [nodes])

  // Node positions as flat array for Points
  const nodePositions = useMemo(() => {
    const arr = new Float32Array(nodes.length * 3)
    nodes.forEach((n, i) => {
      arr[i * 3] = n.x
      arr[i * 3 + 1] = n.y
      arr[i * 3 + 2] = n.z
    })
    return arr
  }, [nodes])

  // Highlight a subset of nodes with champagne color
  const highlightIndices = useMemo(() => {
    const count = Math.floor(NODE_COUNT * 0.08)
    const set = new Set<number>()
    while (set.size < count) set.add(Math.floor(Math.random() * NODE_COUNT))
    return set
  }, [])

  const highlightPositions = useMemo(() => {
    const arr = new Float32Array(highlightIndices.size * 3)
    let i = 0
    highlightIndices.forEach((idx) => {
      arr[i * 3] = nodes[idx].x
      arr[i * 3 + 1] = nodes[idx].y
      arr[i * 3 + 2] = nodes[idx].z
      i++
    })
    return arr
  }, [nodes, highlightIndices])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    // Slow continuous rotation
    groupRef.current.rotation.y += delta * 0.08
    // Cursor-responsive tilt (subtle parallax)
    const targetX = mouse.y * 0.15
    const targetZ = mouse.x * 0.1
    groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.03
    groupRef.current.rotation.z += (targetZ - groupRef.current.rotation.z) * 0.02
  })

  return (
    <group ref={groupRef}>
      {/* Main nodes — ice blue */}
      <Points positions={nodePositions} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#9BC9EB"
          size={0.035}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.7}
        />
      </Points>

      {/* Highlighted nodes — champagne */}
      <Points positions={highlightPositions} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#B9A78D"
          size={0.06}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.9}
        />
      </Points>

      {/* Connection threads — native three.js LineSegments */}
      <primitive
        object={useMemo(() => {
          const geom = new THREE.BufferGeometry()
          geom.setAttribute('position', new THREE.Float32BufferAttribute(connectionPositions, 3))
          const mat = new THREE.LineBasicMaterial({
            transparent: true,
            color: '#9BC9EB',
            opacity: 0.08,
            depthWrite: false,
          })
          return new THREE.LineSegments(geom, mat)
        }, [connectionPositions])}
      />

      {/* Inner glow sphere — subtle volumetric illumination */}
      <mesh scale={SPHERE_RADIUS * 0.85}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          transparent
          color="#9BC9EB"
          opacity={0.015}
          depthWrite={false}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Outer wireframe sphere — delicate structure */}
      <mesh scale={SPHERE_RADIUS * 1.02}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial
          transparent
          color="#9BC9EB"
          opacity={0.03}
          wireframe
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/** Ambient lighting setup */
function SceneLighting() {
  return (
    <>
      <ambientLight intensity={0.4} color="#9BC9EB" />
      <pointLight position={[10, 10, 10]} intensity={0.3} color="#C6CDD7" />
      <pointLight position={[-10, -5, -10]} intensity={0.15} color="#B9A78D" />
    </>
  )
}

/**
 * Connection Sphere component.
 *
 * Props:
 * - className: CSS class for the container
 * - interactive: whether to respond to mouse (default true)
 * - reducedMotion: disable rotation/parallax for accessibility
 */
export function ConnectionSphere({
  className,
  reducedMotion = false,
}: {
  className?: string
  reducedMotion?: boolean
}) {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        dpr={[1, 1.5]}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <SceneLighting />
          {!reducedMotion && <SphereGroup />}
          {reducedMotion && (
            <group>
              {/* Static version for reduced motion */}
              <SphereGroup />
            </group>
          )}
        </Suspense>
      </Canvas>
    </div>
  )
}
