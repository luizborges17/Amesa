import React, { useEffect, useRef, useState } from 'react'
import '@google/model-viewer'
import { Box, Ruler } from 'lucide-react'
import { Photo } from './ui'

export default function PlateAR({ dish }) {
  const viewer = useRef(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [supported, setSupported] = useState(false)
  const modes = [dish.glb_url && 'scene-viewer', dish.usdz_url && 'quick-look'].filter(Boolean).join(' ')

  useEffect(() => {
    const element = viewer.current
    const check = () => {
      setSupported(element.canActivateAR)
      setReady(true)
    }
    const onStatus = event => {
      if (event.detail.status === 'failed') setFailed(true)
      if (event.detail.status === 'not-presenting') check()
    }
    const onError = () => {
      if (element.canActivateAR && dish.usdz_url) check()
      else setFailed(true)
    }
    element.addEventListener('ar-status', onStatus)
    element.addEventListener('error', onError)
    element.addEventListener('load', check)
    if (element.loaded || !dish.glb_url) check()
    const timer = window.setTimeout(check, 3500)
    return () => {
      window.clearTimeout(timer)
      element.removeEventListener('ar-status', onStatus)
      element.removeEventListener('error', onError)
      element.removeEventListener('load', check)
    }
  }, [dish.glb_url, dish.usdz_url])

  return <div className="ar-panel">
    <div className="ar-photo"><Photo dish={dish} eager /></div>
    <p className="ar-diameter"><Ruler size={18} /> Diâmetro do prato <strong>{Number(dish.diameter_cm).toLocaleString('pt-BR')} cm</strong></p>
    {dish.illustrative_model && <p>Modelo 3D ilustrativo. A apresentação do prato pode variar.</p>}
    <model-viewer class="ar-launcher" ref={viewer} src={dish.glb_url || undefined} ios-src={dish.usdz_url || undefined}
      alt={`Modelo 3D de ${dish.name}`} ar={true} ar-modes={modes} ar-scale="fixed" ar-placement="floor" loading="eager">
      <span slot="ar-button" hidden />
    </model-viewer>
    {supported && !failed ? <button className="button primary" type="button" onClick={async () => {
      try { await viewer.current.activateAR() } catch { setFailed(true) }
    }}><Box size={18} /> Abrir câmera em RA</button> :
      <p role="status">{failed ? 'Não foi possível abrir a realidade aumentada. Use a foto e o diâmetro como referência.' :
        ready ? 'Realidade aumentada indisponível neste dispositivo ou navegador. Use a foto e o diâmetro como referência.' :
          'Verificando compatibilidade com realidade aumentada…'}</p>}
  </div>
}
