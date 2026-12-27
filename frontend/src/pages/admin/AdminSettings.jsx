import React, { useState, useEffect } from 'react';
import {
  Megaphone,
  CheckCircle2,
  ShieldAlert,
  LayoutGrid,
  Send
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminSettings = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [showHeroSpotlight, setShowHeroSpotlight] = useState(true);
  const [showCategoriesSection, setShowCategoriesSection] = useState(true);
  const [showDealsSection, setShowDealsSection] = useState(true);
  const [showVendorsSection, setShowVendorsSection] = useState(true);
  const [showDishesSection, setShowDishesSection] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [defaultCommissionRate, setDefaultCommissionRate] = useState(10);

  // Broadcast Notification State
  const [broadcastRole, setBroadcastRole] = useState('all');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  useEffect(() => {
    api
      .get('/admin/site-config')
      .then((res) => {
        if (res.data?.success && res.data.config) {
          const c = res.data.config;
          setAnnouncementBanner(c.announcementBanner || '');
          setShowHeroSpotlight(c.showHeroSpotlight !== false);
          setShowCategoriesSection(c.showCategoriesSection !== false);
          setShowDealsSection(c.showDealsSection !== false);
          setShowVendorsSection(c.showVendorsSection !== false);
          setShowDishesSection(c.showDishesSection !== false);
          setMaintenanceMode(Boolean(c.maintenanceMode));
          setMaintenanceMessage(c.maintenanceMessage || '');
          setDefaultCommissionRate(c.defaultCommissionRate ?? 10);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/admin/site-config', {
        announcementBanner: announcementBanner.trim(),
        showHeroSpotlight,
        showCategoriesSection,
        showDealsSection,
        showVendorsSection,
        showDishesSection,
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim(),
        defaultCommissionRate: Math.max(0, Number(defaultCommissionRate) || 10)
      });
      if (res.data?.success) {
        showToast('Master Site Controls saved & live!', 'success');
      }
    } catch {
      showToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    setSendingBroadcast(true);
    try {
      const res = await api.post('/admin/broadcast', {
        targetRole: broadcastRole,
        title: broadcastTitle.trim(),
        message: broadcastMsg.trim()
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Broadcast delivered!', 'success');
        setBroadcastTitle('');
        setBroadcastMsg('');
      }
    } catch {
      showToast('Failed to send broadcast', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  if (loading) {
    return (
      <div className="zadmin-wrap">
        <Skeleton height="360px" borderRadius="18px" />
      </div>
    );
  }

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Master Site Control &amp; HomePage Layout</h1>
          <p>
            Customer HomePage ka har section, top banner aur platform maintenance mode apni marzi se
            ON/OFF karein.
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveConfig} className="zadmin-settings-grid">
        <section className="zadmin-panel">
          <div className="zvendor-head-title">
            <Megaphone size={18} color="#FF8A00" />
            <h3>Global HomePage Announcement Banner</h3>
          </div>
          <div className="qb-field">
            <label className="qb-field__label">
              Top Announcement Strip (Empty chhodne par hide rahega)
            </label>
            <input
              type="text"
              value={announcementBanner}
              onChange={(e) => setAnnouncementBanner(e.target.value)}
              placeholder="e.g. Weekend Street Food Festival — Use QUICKBITE50 for 50% OFF!"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field" style={{ maxWidth: '240px' }}>
            <label className="qb-field__label">Default Platform Commission (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={defaultCommissionRate}
              onChange={(e) => setDefaultCommissionRate(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
        </section>

        <section className="zadmin-panel">
          <div className="zvendor-head-title">
            <LayoutGrid size={18} color="#123524" />
            <h3>HomePage Sections Master Switches</h3>
          </div>

          <div className="zvendor-switch-list">
            {[
              {
                label: 'Hero Spotlight Carousel',
                sub: 'Top featured vendor spotlight slider on HomePage',
                val: showHeroSpotlight,
                set: setShowHeroSpotlight
              },
              {
                label: 'Food Categories Circle Strip',
                sub: 'Maggi, Momos, Fulki, Samosa horizontal category icons',
                val: showCategoriesSection,
                set: setShowCategoriesSection
              },
              {
                label: 'Deals & Coupons Strip',
                sub: 'Active promo deals banner row on HomePage',
                val: showDealsSection,
                set: setShowDealsSection
              },
              {
                label: 'Local Vendors Grid',
                sub: 'Vendors Near You section (sorted by your Priority Order)',
                val: showVendorsSection,
                set: setShowVendorsSection
              },
              {
                label: 'Popular Street Food Dishes Grid',
                sub: 'Dishes section (only dishes marked Show on HomePage)',
                val: showDishesSection,
                set: setShowDishesSection
              }
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className="zprof-setting-row"
                onClick={() => item.set(!item.val)}
              >
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.sub}</small>
                </div>
                <span className={`zprof-switch ${item.val ? 'zprof-switch--on' : ''}`}>
                  <span className="zprof-switch__thumb" />
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="zadmin-panel">
          <div className="zvendor-head-title">
            <ShieldAlert size={18} color="#C82A37" />
            <h3>Emergency Maintenance Mode</h3>
          </div>

          <button
            type="button"
            className="zprof-setting-row"
            onClick={() => setMaintenanceMode(!maintenanceMode)}
          >
            <div>
              <strong>Storefront Maintenance Lock</strong>
              <small>ON karne par Customer HomePage par maintenance notice dikhega</small>
            </div>
            <span className={`zprof-switch ${maintenanceMode ? 'zprof-switch--on' : ''}`}>
              <span className="zprof-switch__thumb" />
            </span>
          </button>

          {maintenanceMode && (
            <div className="qb-field">
              <label className="qb-field__label">Maintenance Message</label>
              <input
                type="text"
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          )}

          <Button variant="primary" size="lg" type="submit" loading={saving} icon={CheckCircle2}>
            Save All Master Controls
          </Button>
        </section>
      </form>

      {/* Broadcast Push Notification to Customers & Vendors */}
      <form onSubmit={handleSendBroadcast} className="zadmin-panel" style={{ marginTop: '16px' }}>
        <div className="zvendor-head-title">
          <Send size={18} color="#FF8A00" />
          <h3>Broadcast Announcement Notification</h3>
        </div>
        <div className="zpartner-row-2">
          <div className="qb-field">
            <label className="qb-field__label">Target Audience</label>
            <select
              value={broadcastRole}
              onChange={(e) => setBroadcastRole(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            >
              <option value="all">All Customers &amp; Vendors</option>
              <option value="customer">Customers Only</option>
              <option value="vendor">Vendors Only</option>
            </select>
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Notification Title *</label>
            <input
              type="text"
              required
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="e.g. Tonight's Special Offer!"
              className="qb-field__input qb-field__input--plain"
            />
          </div>
        </div>
        <div className="qb-field">
          <label className="qb-field__label">Message *</label>
          <input
            type="text"
            required
            value={broadcastMsg}
            onChange={(e) => setBroadcastMsg(e.target.value)}
            placeholder="Write message to deliver to all selected accounts..."
            className="qb-field__input qb-field__input--plain"
          />
        </div>
        <Button
          variant="primary"
          size="md"
          type="submit"
          loading={sendingBroadcast}
          icon={Send}
          style={{ alignSelf: 'flex-start' }}
        >
          Send Broadcast Now
        </Button>
      </form>
    </div>
  );
};

export default AdminSettings;
