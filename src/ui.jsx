import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImageOff, Leaf, Minus, Plus, X } from 'lucide-react'

export function Brand({ name = 'Oliva', to = '/', caption = 'TRATTORIA ITALIANA' }) {
  return <Link className="brand" to={to} aria-label={name}>
    <span className="brand-mark"><Leaf size={21} strokeWidth={1.5} /></span>
    <span>{name}<small>{caption}</small></span>
  </Link>
}

export function Photo({ dish, eager = false }) {
  const [failedUrl, setFailedUrl] = useState(null)
  if (!dish.photo_url || failedUrl === dish.photo_url) {
    return <div className="photo-placeholder" role="img" aria-label="Foto indisponível"><ImageOff /></div>
  }
  return <img src={dish.photo_url} alt={dish.name} loading={eager ? 'eager' : 'lazy'}
    onError={() => setFailedUrl(dish.photo_url)} />
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="dialog-inner">
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function Quantity({ dish, amount, change }) {
  return <div className="quantity">
    <button type="button" aria-label={`Remover uma unidade de ${dish.name}`} onClick={() => change(dish.id, -1)}><Minus size={15} /></button>
    <span aria-label={`Quantidade: ${amount}`}>{amount}</span>
    <button type="button" disabled={amount >= 99} aria-label={`Adicionar uma unidade de ${dish.name}`} onClick={() => change(dish.id, 1)}><Plus size={15} /></button>
  </div>
}
