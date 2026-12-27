import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const SLIDES = [
  {
    titleLead: 'Street Food',
    titleAccent: 'Ab Aapke Mobile Par!',
    description:
      'Apne aas-paas ke thele aur redi wale ka authentic khana ab ek hi app par.',
    image:
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
    badge: 'LOCAL STALLS'
  },
  {
    titleLead: 'Har Mood',
    titleAccent: 'Ke Liye Khana!',
    description:
      'Maggi, Momos, Fulki, Chaat, Samosa, Chowmein aur bhi bahut kuch ek tap mein!',
    image:
      'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80',
    badge: 'FRESH & HOT'
  },
  {
    titleLead: 'Local Thele',
    titleAccent: 'Real Taste',
    description:
      'Seedhe thele se, bina extra charges ke. Fresh, hygienic aur dil se bana khana.',
    image:
      'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=800&q=80',
    badge: 'SUPPORT LOCAL VENDORS'
  }
];

const OnboardingPage = () => {
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);

  const handleFinish = () => {
    localStorage.setItem('quickbite_has_onboarded', 'true');
    navigate('/');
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
    <div className="tqb-onboarding">
      <header className="tqb-onboarding__top">
        <div className="tqb-onboarding__brand">
          <img
            src="/thequickbites-logo.png"
            alt="TheQuickBites"
            className="tqb-onboarding__brand-img"
          />
        </div>
        <button type="button" className="tqb-onboarding__skip" onClick={handleFinish}>
          Skip
        </button>
      </header>

      <main className="tqb-onboarding__main" key={currentSlide}>
        <h1 className="tqb-onboarding__title">
          <span>{slide.titleLead}</span>{' '}
          <span className="tqb-onboarding__title-accent">{slide.titleAccent}</span>
        </h1>

        <p className="tqb-onboarding__desc">{slide.description}</p>

        <div className="tqb-onboarding__visual">
          <img
            src={slide.image}
            alt={slide.titleAccent}
            className="tqb-onboarding__img"
          />
          <span className="tqb-onboarding__badge">{slide.badge}</span>
        </div>
      </main>

      <footer className="tqb-onboarding__footer">
        <div className="tqb-onboarding__dots">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`tqb-onboarding__dot ${idx === currentSlide ? 'tqb-onboarding__dot--active' : ''}`}
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>

        <button type="button" className="tqb-onboarding__cta" onClick={handleNext}>
          <span>{currentSlide === SLIDES.length - 1 ? 'Get Started' : 'Next'}</span>
          <ArrowRight size={18} />
        </button>
      </footer>
    </div>
  );
};

export default OnboardingPage;
