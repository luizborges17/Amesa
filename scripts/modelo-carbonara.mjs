import { writeFile } from 'node:fs/promises'
import {
  Box3, BoxGeometry, CatmullRomCurve3, LatheGeometry, Mesh, MeshStandardMaterial,
  Scene, TubeGeometry, Vector2, Vector3,
} from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Adaptador do FileReader usado pelo exportador GLB ao executar no Node.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}

const scene = new Scene()
const material = (color, roughness = 0.62) => new MeshStandardMaterial({ color, roughness })
const plateProfile = [
  [0, 0.007], [0.053, 0.007], [0.075, 0.009], [0.094, 0.016],
  [0.116, 0.025], [0.127, 0.027], [0.130, 0.025], [0.130, 0.022],
  [0.126, 0.020], [0.108, 0.016], [0.086, 0.007], [0.060, 0.004],
  [0.058, 0], [0.050, 0], [0.049, 0.003], [0, 0.003],
]
const plateGeometry = new LatheGeometry(plateProfile.reverse().map(([r, y]) => new Vector2(r, y)), 96)
plateGeometry.normalizeNormals()
const plate = new Mesh(plateGeometry, material('#f2e9d7', 0.29))
plate.name = 'Prato de 26 cm'
scene.add(plate)

let seed = 8317
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

const pastaBatches = [[], [], []]
for (let strand = 0; strand < 66; strand += 1) {
  const phase = random() * Math.PI * 2
  const radius = 0.014 + random() * 0.053
  const points = Array.from({ length: 24 }, (_, index) => {
    const theta = phase + index * 0.27
    const r = radius + Math.sin(theta * 3 + phase) * 0.010
    const y = 0.015 + (0.069 - radius) * 0.42 + random() * 0.009 + Math.sin(theta * 1.4) * 0.006
    return new Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r)
  })
  pastaBatches[strand % 3].push(new TubeGeometry(new CatmullRomCurve3(points), 28, 0.00175, 5))
}
for (const [index, color] of ['#e6a83e', '#eabc58', '#f3cc71'].entries()) {
  scene.add(new Mesh(mergeGeometries(pastaBatches[index]), material(color, 0.46)))
}

const guanciale = []
for (let piece = 0; piece < 19; piece += 1) {
  const theta = random() * Math.PI * 2
  const radius = random() * 0.064
  guanciale.push(new BoxGeometry(0.007 + random() * 0.006, 0.005, 0.006 + random() * 0.004)
    .rotateY(theta).rotateZ(random() / 3)
    .translate(Math.cos(theta) * radius, 0.026 + (0.064 - radius) * 0.36, Math.sin(theta) * radius))
}
scene.add(new Mesh(mergeGeometries(guanciale), material('#a35331')))

const dimensions = new Box3().setFromObject(scene).getSize(new Vector3())
if (Math.abs(dimensions.x - 0.26) > 0.0001 || Math.abs(dimensions.z - 0.26) > 0.0001) {
  throw new Error('O modelo deve medir 0,26 m de diâmetro nos dois eixos horizontais.')
}

const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
const usdz = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true })
await Promise.all([
  writeFile(new URL('../public/modelos/carbonara.glb', import.meta.url), new Uint8Array(glb)),
  writeFile(new URL('../public/modelos/carbonara.usdz', import.meta.url), new Uint8Array(usdz)),
])
