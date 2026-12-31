import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LegacyPage from './pages/LegacyPage';
import BookAppointmentPage from './pages/BookAppointmentPage';

function FloatingContactActions() {
  const [isOpen, setIsOpen] = useState(false);
  const contactRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !contactRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('click', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <div className={`floating-contact${isOpen ? ' is-open' : ''}`} ref={contactRef}>
      <div
        className="floating-contact-options"
        id="globalFloatingContactOptions"
        aria-hidden={!isOpen}
      >
        <a className="floating-contact-option" href="tel:+919028346900">
          <span aria-hidden="true">
            <svg viewBox="0 0 16 16" focusable="false">
              <path
                fill="currentColor"
                d="M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.48.48-.668 1.17-.5 1.813.33 1.273 1.154 3.19 3.44 5.476 2.286 2.286 4.203 3.11 5.476 3.44.643.168 1.333-.02 1.813-.5l1.035-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.73a.678.678 0 0 0-.58-.116l-2.19.547a1.745 1.745 0 0 1-1.657-.457L4.877 7.529a1.745 1.745 0 0 1-.457-1.657l.547-2.19a.678.678 0 0 0-.116-.58z"
              />
            </svg>
          </span>
          Call Now
        </a>
        <a
          className="floating-contact-option"
          href="https://wa.me/919028346900"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span aria-hidden="true">
            <svg viewBox="0 0 16 16" focusable="false">
              <path
                fill="currentColor"
                d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.36 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"
              />
            </svg>
          </span>
          WhatsApp
        </a>
      </div>
      <button
        type="button"
        className="floating-contact-toggle"
        id="globalFloatingContactToggle"
        aria-label={isOpen ? 'Close contact options' : 'Open contact options'}
        aria-expanded={isOpen}
        aria-controls="globalFloatingContactOptions"
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="floating-contact-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" focusable="false">
            <path
              fill="currentColor"
              d="M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.48.48-.668 1.17-.5 1.813.33 1.273 1.154 3.19 3.44 5.476 2.286 2.286 4.203 3.11 5.476 3.44.643.168 1.333-.02 1.813-.5l1.035-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.73a.678.678 0 0 0-.58-.116l-2.19.547a1.745 1.745 0 0 1-1.657-.457L4.877 7.529a1.745 1.745 0 0 1-.457-1.657l.547-2.19a.678.678 0 0 0-.116-.58z"
            />
          </svg>
          <span className="floating-contact-label">Contact</span>
        </span>
      </button>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <FloatingContactActions />
      <Routes>
        <Route path="/" element={<LegacyPage />} />
        <Route path="/about-us" element={<LegacyPage />} />
        <Route path="/application" element={<LegacyPage />} />
        <Route path="/book-appointment" element={<BookAppointmentPage />} />
        <Route path="/contact" element={<LegacyPage />} />
        <Route path="/data-deletion" element={<LegacyPage />} />
        <Route path="/documents-upload" element={<LegacyPage />} />
        <Route path="/emi-calculator" element={<LegacyPage />} />
        <Route path="/join-us" element={<LegacyPage />} />
        <Route path="/privacy-policy" element={<LegacyPage />} />
        <Route path="/refer-and-earn" element={<LegacyPage />} />
        <Route path="/terms-of-services" element={<LegacyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
