const photos = ['image/jpeg', 'image/png', 'image/webp']

export function validateMedia(file, kind) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Cada arquivo pode ter até 20 MB.')
  if (kind === 'photo' && !photos.includes(file.type)) throw new Error('Use fotos em JPEG, PNG ou WebP.')
  if (kind !== 'photo' && !file.name.toLowerCase().endsWith(`.${kind}`)) throw new Error(`Selecione um arquivo .${kind}.`)
}

export function dishFormData(record, { cover, gallery, glb, usdz }) {
  const form = new FormData()
  form.set('record', JSON.stringify(record))
  if (cover) form.set('cover', cover)
  for (const photo of gallery) form.append('gallery', photo)
  if (glb) form.set('glb', glb)
  if (usdz) form.set('usdz', usdz)
  return form
}
