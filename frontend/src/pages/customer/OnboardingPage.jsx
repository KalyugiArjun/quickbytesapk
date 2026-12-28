import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './SplashOnboarding.css';

const SLIDES = [
  {
    titleLead: 'Street Food Ab Aapke',
    titleAccent: 'Mobile par',
    description:
      'Apne aas-pass ke thele aur redi wale ka authentic khana ab ek hi app par.',
    image: '/onboarding-1.jpg'
  },
  {
    titleLead: 'Har Mood Ke Liye',
    titleAccent: 'Khana!',
    description:
      'Chaat, burger, momos, paratha, chole aur bahut kuch ek hi jagah.',
    image: '/onboarding-2.jpg'
  },
  {
    titleLead: 'Local Thele',
    titleAccent: 'Real Taste',
    description:
      'Seedhe thele se, bina extra charges ke. Fresh, Hygienic aur dil se bana Khana.',
    image: '/onboarding-3.jpg'
  }
];

const OnboardingPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [currentSlide, setCurrentSlide] = useState(0);

  const handleFinish = () => {
    localStorage.setItem('quickbite_has_onboarded', 'true');
    navigate(isAuthenticated ? '/' : '/login', { replace: true });
  };

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const slide = SLIDES[currentSlide];

  return (
    <div className="qb-vonb">
      <header className="qb-vonb__top">
        <button type="button" className="qb-vonb__skip" onClick={handleFinish}>
          Skip
        </button>
      </header>

      <main className="qb-vonb__main" key={currentSlide}>
        <h1 className="qb-vonb__title">
          {slide.titleLead}
          <span className="qb-vonb__title-accent">{slide.titleAccent}</span>
        </h1>

        <p className="qb-vonb__desc">{slide.description}</p>

        <div className="qb-vonb__visual">
          <img
            src={slide.image}
            alt={slide.titleAccent}
            className="qb-vonb__img"
          />
        </div>
      </main>

      <footer className="qb-vonb__footer">
        <div className="qb-vonb__dots">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`qb-vonb__dot ${
                idx === currentSlide ? 'qb-vonb__dot--active' : ''
              }`}
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>

        <button type="button" className="qb-vonb__cta" onClick={handleNext}>
          {currentSlide === SLIDES.length - 1 ? 'Get Started' : 'Next'}
        </button>
      </footer>
    </div>
  );
};

export default OnboardingPage;
