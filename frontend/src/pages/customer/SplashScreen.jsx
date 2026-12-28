import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './SplashOnboarding.css';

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
    }, 580);
  };

  useEffect(() => {
    const timer = setTimeout(handleFinish, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`qb-vsplash ${zooming ? 'qb-vsplash--zoom' : ''}`}
      onClick={handleFinish}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleFinish();
      }}
      aria-label="Skip splash screen"
    >
      {/* Subtle plated street food peeking cleanly from corners */}
      <img
        src="https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="qb-vsplash__dish qb-vsplash__dish--tr"
      />
      <img
        src="https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="qb-vsplash__dish qb-vsplash__dish--bl"
      />
      <img
        src="https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=400&q=80"
        alt=""
        className="qb-vsplash__dish qb-vsplash__dish--br"
      />

      <div className="qb-vsplash__center">
        <img
          src="/thequickbites-logo.png"
          alt="TheQuickBites"
          className="qb-vsplash__logo"
        />
        <p className="qb-vsplash__tagline">Good Food • Good Mood</p>
      </div>
    </div>
  );
};

export default SplashScreen;
