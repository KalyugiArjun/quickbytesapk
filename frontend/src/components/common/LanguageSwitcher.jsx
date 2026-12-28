import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const LanguageSwitcher = ({ compact = false }) => {
  const { lang, setLang, languages } = useLanguage();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const current = languages.find((l) => l.code === lang) || languages[0];

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, []);

  return (
    <div ref={wrapRef} style={{ position: 'relative', flexShrink: 0, zIndex: 80 }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Change language"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          height: compact ? '32px' : '34px',
          padding: compact ? '0 9px' : '0 11px',
          borderRadius: '999px',
          border: '1px solid #E5E0D5',
          background: '#FFFFFF',
          color: '#123524',
          fontSize: '11.5px',
          fontWeight: 800,
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(18, 53, 36, 0.06)',
          whiteSpace: 'nowrap'
        }}
      >
        <Globe size={13} />
        <span>{current.short}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            minWidth: '142px',
            background: '#FFFFFF',
            border: '1px solid #EAE5DA',
            borderRadius: '14px',
            padding: '5px',
            boxShadow: '0 14px 32px rgba(18, 53, 36, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            zIndex: 999
          }}
        >
          {languages.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                style={{
                  border: 'none',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  background: active ? '#EBF7EE' : 'transparent',
                  color: active ? '#123524' : '#374151',
                  fontSize: '12.5px',
                  fontWeight: active ? 800 : 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <span>{item.label}</span>
                {active && <Check size={14} color="#16A34A" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
