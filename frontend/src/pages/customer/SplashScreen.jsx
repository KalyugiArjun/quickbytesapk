import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const SplashScreen = ({ onComplete }) => {
  const navigate = useNavigate();
  const [zooming, setZooming] = useState(false);

  const handleFinish = () => {
    if (zooming) return;
    sessionStorage.setItem('tqb_splash_seen', 'true');
    setZooming(true);
    setTimeout(() => {
      if (onComplete) {
        onComplete();
      } else {
        const hasOnboarded = localStorage.getItem('quickbite_has_onboarded');
        navigate(hasOnboarded ? '/' : '/onboarding', { replace: true });
      }
    }, 620);
  };

  useEffect(() => {
    const timer = setTimeout(handleFinish, 1850);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`tqb-splash ${zooming ? 'tqb-splash--zoom' : ''}`}
      onClick={handleFinish}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleFinish();
      }}
      aria-label="Skip splash screen"
    >
      {/* Decorative corner street-food accents */}
      <img
        src="https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="tqb-splash__corner tqb-splash__corner--tl"
      />
      <img
        src="https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="tqb-splash__corner tqb-splash__corner--tr"
      />
      <img
        src="https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="tqb-splash__corner tqb-splash__corner--bl"
      />
      <img
        src="https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="tqb-splash__corner tqb-splash__corner--br"
      />

      <div className="tqb-splash__center">
        <div className="tqb-splash__aura" />
        <div className="tqb-splash__logo-card">
          <img
            src="/thequickbites-logo.png"
            alt="TheQuickBites"
            className="tqb-splash__logo-img"
          />
        </div>

        <p className="tqb-splash__tagline">
          STREET FOOD • LOCAL STALLS • INSTANT HAPPINESS
        </p>

        <div className="tqb-splash__mood">
          <span>Good Food,</span>
          <span className="tqb-splash__mood-accent">Good Mood</span>
        </div>
      </div>

      <div className="tqb-splash__footer">
        <div className="tqb-splash__progress-track">
          <div className="tqb-splash__progress-fill" />
        </div>
        <span className="tqb-splash__hint">Fresh from nearby local stalls • Tap to continue</span>
      </div>
    </div>
  );
};

export default SplashScreen;
