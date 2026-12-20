import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import './Modal.css';

// Built on the native <dialog>, which traps focus, closes on Esc and restores focus.
export default function Modal({ open, onClose, title, wide, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`modal ${wide ? 'modal--wide' : ''}`} onClose={onClose} aria-label={title}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div className="modal__inner">
          <div className="modal__head">
            <h2>{title}</h2>
            <button className="modal__close" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
