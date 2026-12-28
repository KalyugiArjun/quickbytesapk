import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ShieldCheck, FileText, Lock, RefreshCw, Mail } from 'lucide-react';

const TABS = [
  { id: 'terms', label: 'Terms of Service', icon: FileText },
  { id: 'privacy', label: 'Privacy Policy', icon: Lock },
  { id: 'refunds', label: 'Refunds & Hygiene', icon: RefreshCw }
];

const TERMS_SECTIONS = [
  {
    title: '1. Platform Overview & Acceptance',
    body: 'TheQuickBites is a digital ordering platform connecting customers directly with independent local street-food vendors, stalls, and food corners across India. By creating an account, browsing stalls, or placing an order on our web app or Android APK, you agree to these Terms of Service.'
  },
  {
    title: '2. Account Security & OTP Verification',
    body: 'You must provide accurate name, email address, and mobile number during registration. Login OTP codes are valid for 5 minutes and must never be shared with anyone. You are responsible for all orders and activities performed using your account.'
  },
  {
    title: '3. Pricing & Zero Hidden Charges Policy',
    body: 'All dish prices are set by the respective stall vendor and validated securely on our server when you place an order. TheQuickBites follows a transparent Zero Hidden Charges policy — no surprise platform, packaging, or delivery fee is silently added at checkout. Applicable discounts and promo codes are validated before confirmation.'
  },
  {
    title: '4. Order Confirmation & Availability',
    body: 'Orders are subject to real-time dish availability and stall opening status. Vendors may reject an order if an item sells out unexpectedly or the stall pauses new orders during peak rush. Once a vendor marks an order as accepted or preparing, preparation begins immediately.'
  },
  {
    title: '5. Self Pickup & Direct Stall Fulfillment',
    body: 'Customers may choose either delivery (where supported by the stall) or Self Pickup directly from the food stall at ₹0 extra charge. Please carry your Order Number (e.g., #QB-12345) when picking up a packed order and verify items at the counter.'
  },
  {
    title: '6. Vendor Responsibilities & Commission',
    body: 'Registered street-food partners agree to maintain clean cooking practices, serve fresh food matching menu descriptions and prices, fulfill accepted orders promptly, and accept our transparent 10% platform commission on completed orders. Vendor payout requests are verified before settlement.'
  },
  {
    title: '7. Reviews & Acceptable Conduct',
    body: 'Customers are encouraged to post honest ratings and feedback about food quality and hygiene. Abusive language, fake reviews, spam, coupon abuse, price tampering attempts, or fraudulent orders will result in permanent account suspension.'
  },
  {
    title: '8. Liability & Governing Law',
    body: 'Food preparation, ingredients, allergens, and local FSSAI compliance are the responsibility of each independent vendor stall. These terms are governed by the laws of India, and any dispute shall be resolved under applicable Indian jurisdiction.'
  }
];

const PRIVACY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect only the details necessary to run your orders reliably: your name, email address, phone number, optional profile photo, saved delivery addresses, order history, and wishlist preferences.'
  },
  {
    title: '2. Location & GPS Usage',
    body: 'GPS coordinates are requested only to calculate live distance to nearby stalls and pre-fill your delivery address accurately. You may deny GPS permission at any time and enter or choose your area manually.'
  },
  {
    title: '3. Notifications, Email & WhatsApp Alerts',
    body: 'Your email and mobile number are used strictly for login OTP verification, order confirmation receipts, live status updates, refund alerts, and vendor new-order notifications. We do not send unauthorized third-party spam.'
  },
  {
    title: '4. Data Sharing & Vendor Privacy',
    body: 'We never sell your personal data. Only the fulfillment details required to prepare and deliver your order (name, phone number, delivery address, and order notes) are shared with the specific stall preparing your food.'
  },
  {
    title: '5. Security & Local Storage',
    body: 'Passwords are encrypted using secure hashing, API requests use HTTPS encryption, and KYC/FSSAI vendor documents are hidden from public APIs. Local browser storage is used solely for keeping you signed in, caching language preference, cart items, and faster page loads.'
  },
  {
    title: '6. Your Rights & Account Requests',
    body: 'You can update your profile, addresses, or clear recent search history anytime from Your Account. To request account or data deletion, contact support@thequickbites.in from your registered email address.'
  }
];

const REFUNDS_SECTIONS = [
  {
    title: '1. Order Cancellation Policy',
    body: 'Customers can cancel an order while it is in "Placed" or "Confirmed" status directly from the Order Tracking page. Once the vendor starts preparing the food, cancellation is disabled to prevent fresh food waste.'
  },
  {
    title: '2. Automatic Wallet Refunds',
    body: 'If a wallet-paid order is cancelled by you within the allowed window or rejected by the vendor, the full order amount is refunded automatically back to your TheQuickBites Wallet with a clear transaction entry.'
  },
  {
    title: '3. Cash on Delivery (COD) Orders',
    body: 'For COD orders cancelled prior to delivery, no money is owed. Please pay only the verified order total shown on your order receipt upon delivery or pickup.'
  },
  {
    title: '4. Food Quality & Hygiene Standards',
    body: 'Partner stalls are expected to use clean utensils, potable water, fresh ingredients, and food-grade packaging. If you receive stale, damaged, missing, or wrong items, please report the issue immediately with your Order Number.'
  },
  {
    title: '5. Support & Dispute Resolution',
    body: 'Our support team reviews every food quality, missing item, or refund dispute fairly using order timestamps and vendor status logs. Reach us daily from 8:00 AM to 11:30 PM at support@thequickbites.in.'
  }
];

const TermsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'terms'
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (TABS.some((tab) => tab.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId }, { replace: true });
  };

  const sections =
    activeTab === 'privacy'
      ? PRIVACY_SECTIONS
      : activeTab === 'refunds'
      ? REFUNDS_SECTIONS
      : TERMS_SECTIONS;

  const ActiveIcon = TABS.find((t) => t.id === activeTab)?.icon || FileText;

  return (
    <div className="zsubpage zsub-fade-enter">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate(-1)}
          aria-label="Go back"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          Terms &amp; <span className="zprof-title-accent">Policies</span>
        </h1>
        <span className="zsubpage-count-pill">v1.0</span>
      </div>

      <div className="container zsubpage-container zvd-stack" style={{ maxWidth: '780px' }}>
        {/* Forest-Green Header Card */}
        <section className="zsub-banner zsub-banner--pop">
          <div className="zsub-banner__row">
            <span className="zsub-banner__icon">
              <ActiveIcon size={17} />
            </span>
            <div className="zsub-banner__text">
              <strong>TheQuickBites Legal &amp; Safety Policies</strong>
              <span>Last updated: December 2026 • Simple, transparent rules for customers &amp; vendors</span>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="zsubpage-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`zsubpage-tab ${activeTab === tab.id ? 'zsubpage-tab--active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Policy Sections */}
        <div className="zvd-stack">
          {sections.map((sec, idx) => (
            <section key={idx} className="zvendor-section-card" style={{ gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#123524' }}>
                {sec.title}
              </h3>
              <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: '#4A504C' }}>
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        {/* Contact & Safety Card */}
        <section
          className="zvendor-section-card"
          style={{
            background: '#EDF5F0',
            borderColor: '#D4E6DA',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#123524' }}>
            <ShieldCheck size={18} />
            <strong style={{ fontSize: '14px' }}>Questions or Support?</strong>
          </div>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: '#2F483B' }}>
            If you have any questions about these policies, an order refund, or vendor verification,
            please reach out to our team.
          </p>
          <a
            href="mailto:support@thequickbites.in"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              alignSelf: 'flex-start',
              marginTop: '4px',
              padding: '8px 14px',
              borderRadius: '10px',
              background: '#123524',
              color: '#FFFFFF',
              fontSize: '12.5px',
              fontWeight: 600,
              textDecoration: 'none'
            }}
          >
            <Mail size={14} /> support@thequickbites.in
          </a>
        </section>
      </div>
    </div>
  );
};

export default TermsPage;
