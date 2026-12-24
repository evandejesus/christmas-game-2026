import * as THREE from 'three'
import { config } from './config.ts'

/**
 * Draws a material wrapped around a moon that always has `center` at its top. Game logic and
 * shadows keep using flat positions. Meshes using it need frustumCulled = false, because
 * culling goes by the flat position too.
 */
export function wrapAroundMoon<T extends THREE.Material>(material: T, center: THREE.Vector3): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.moonCenter = { value: center }
    shader.uniforms.moonRadius = { value: config.world.moonRadius }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 moonCenter;
        uniform float moonRadius;
        vec3 tilt(vec3 v, vec3 axis, float angle) {
          return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle));
        }`)
      .replace('#include <project_vertex>', `
        vec3 flatPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec2 away = flatPosition.xz - moonCenter.xz;
        float arc = length(away);
        float angle = min(arc / moonRadius, 2.0);
        vec3 axis = arc > 0.0 ? vec3(away.y, 0.0, -away.x) / arc : vec3(1.0, 0.0, 0.0);
        vec3 bent = vec3(moonCenter.x, -moonRadius, moonCenter.z)
          + tilt(vec3(0.0, moonRadius + flatPosition.y, 0.0), axis, angle);
        vNormal = normalize(mat3(viewMatrix) * tilt(inverseTransformDirection(vNormal, viewMatrix), axis, angle));
        vec4 mvPosition = viewMatrix * vec4(bent, 1.0);
        gl_Position = projectionMatrix * mvPosition;`)
  }
  return material
}

const axis = new THREE.Vector3()

/** Moves a flat position to where wrapAroundMoon draws it. Must match the shader above. */
export function bendAroundMoon(position: THREE.Vector3, center: THREE.Vector3) {
  const { moonRadius } = config.world
  const x = position.x - center.x
  const z = position.z - center.z
  const arc = Math.hypot(x, z)
  if (arc > 0) axis.set(z / arc, 0, -x / arc)
  else axis.set(1, 0, 0)
  position.set(0, moonRadius + position.y, 0).applyAxisAngle(axis, Math.min(arc / moonRadius, 2))
  position.x += center.x
  position.y -= moonRadius
  position.z += center.z
}

const ray = new THREE.Ray()
const moon = new THREE.Sphere()
const hit = new THREE.Vector3()

/** Whether the moon blocks the view of an already bent position. */
export function isBehindMoon(position: THREE.Vector3, eye: THREE.Vector3, center: THREE.Vector3): boolean {
  moon.center.set(center.x, -config.world.moonRadius, center.z)
  moon.radius = config.world.moonRadius
  ray.origin.copy(eye)
  ray.direction.copy(position).sub(eye).normalize()
  return ray.intersectSphere(moon, hit) !== null && hit.distanceTo(eye) < position.distanceTo(eye)
}
