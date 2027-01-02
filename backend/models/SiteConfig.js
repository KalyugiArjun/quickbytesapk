import mongoose from 'mongoose';

const siteConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true
    },
    announcementBanner: {
      type: String,
      default: ''
    },
    showHeroSpotlight: {
      type: Boolean,
      default: true
    },
    showCategoriesSection: {
      type: Boolean,
      default: true
    },
    showDealsSection: {
      type: Boolean,
      default: true
    },
    showVendorsSection: {
      type: Boolean,
      default: true
    },
    showDishesSection: {
      type: Boolean,
      default: true
    },
    maintenanceMode: {
      type: Boolean,
      default: false
    },
    maintenanceMessage: {
      type: String,
      default: 'TheQuickBites is upgrading! Back shortly.'
    },
    defaultCommissionRate: {
      type: Number,
      default: 10
    },
    // Optional self-hosted OSRM routing base URL (e.g. https://osrm.yourdomain.com)
    osrmBaseUrl: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

const SiteConfig = mongoose.model('SiteConfig', siteConfigSchema);
export default SiteConfig;
