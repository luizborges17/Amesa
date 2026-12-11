import { supabase } from './data'

const photos = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const models = {
  glb: 'model/gltf-binary',
  usdz: 'model/vnd.usdz+zip',
}

export function validateMedia(file, kind) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Cada arquivo pode ter até 20 MB.')
  if (kind === 'photo' && !Object.hasOwn(photos, file.type)) throw new Error('Use fotos em JPEG, PNG ou WebP.')
  if (kind !== 'photo' && !file.name.toLowerCase().endsWith(`.${kind}`)) throw new Error(`Selecione um arquivo .${kind}.`)
}

export async function uploadDishMedia(restaurantId, record, files) {
  const bucket = supabase.storage.from('menu-media')
  const uploaded = []
  async function upload(file, kind) {
    const extension = kind === 'photo' ? photos[file.type] : kind
    const path = `${restaurantId}/${crypto.randomUUID()}.${extension}`
    const { error } = await bucket.upload(path, file, { contentType: kind === 'photo' ? file.type : models[kind] })
    if (error) throw new Error(`Não foi possível enviar ${file.name}.`)
    uploaded.push(path)
    return bucket.getPublicUrl(path).data.publicUrl
  }
  try {
    if (files.cover) record.photo_url = await upload(files.cover, 'photo')
    for (const file of files.gallery) record.photo_urls.push(await upload(file, 'photo'))
    if (files.glb) record.glb_url = await upload(files.glb, 'glb')
    if (files.usdz) record.usdz_url = await upload(files.usdz, 'usdz')
  } catch (error) {
    if (uploaded.length) await bucket.remove(uploaded)
    throw error
  }
  return uploaded
}
