import axios from 'axios';

// Detect baseURL: Uses VITE_API_URL environment variable if provided, otherwise defaults to '/api'
const getBaseURL = () => {
  if (import.meta.env.VITE_API_URL) {
    const raw = import.meta.env.VITE_API_URL.replace(/\/+$/, '');
    return raw.endsWith('/api') ? raw : `${raw}/api`;
  }
  return '/api';
};

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Fast in-memory GET cache + in-flight request deduplication for instant page switches
const getCache = new Map(); // key -> { data, ts }
const inFlight = new Map(); // key -> Promise

const getDefaultTtl = (url = '') => {
  if (url.includes('/categories') || url.includes('/site-config')) return 120000;
  if (url.includes('/coupons')) return 60000;
  if (url.includes('/restaurants') || url.includes('/menu') || url.includes('/reviews')) return 45000;
  if (url.includes('/orders') || url.includes('/analytics')) return 20000;
  return 30000;
};

const buildCacheKey = (url, params) => {
  if (!params || typeof params !== 'object') return url;
  const qs = Object.keys(params)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&');
  return qs ? `${url}?${qs}` : url;
};

export const getCachedData = (url, params) => {
  const entry = getCache.get(buildCacheKey(url, params));
  return entry ? entry.data : null;
};

export const clearApiCache = (prefix) => {
  if (!prefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.includes(prefix)) {
      getCache.delete(key);
    }
  }
};

const invalidateForMutation = (url = '') => {
  if (url.includes('/menu')) {
    clearApiCache('/menu');
    clearApiCache('/analytics');
  } else if (url.includes('/orders')) {
    clearApiCache('/orders');
    clearApiCache('/analytics');
  } else if (url.includes('/restaurants')) {
    clearApiCache('/restaurants');
    clearApiCache('/menu');
    clearApiCache('/coupons');
    clearApiCache('/reviews');
    clearApiCache('/analytics');
    clearApiCache('/admin/vendors-kyc');
    clearApiCache('/admin/users');
    clearApiCache('/admin/payouts');
  } else if (url.includes('/coupons')) {
    clearApiCache('/coupons');
  } else if (url.includes('/reviews')) {
    clearApiCache('/reviews');
    clearApiCache('/restaurants');
  } else if (url.includes('/admin/users')) {
    clearApiCache('/admin/users');
    clearApiCache('/admin/vendors-kyc');
    clearApiCache('/restaurants');
    clearApiCache('/menu');
    clearApiCache('/analytics');
  } else if (url.includes('/admin/payouts')) {
    clearApiCache('/admin/payouts');
    clearApiCache('/admin/ledger');
    clearApiCache('/analytics');
    clearApiCache('/restaurants');
  } else if (url.includes('/admin/vendors')) {
    clearApiCache('/admin/vendors-kyc');
    clearApiCache('/restaurants');
    clearApiCache('/analytics');
  } else if (url.includes('/auth/logout')) {
    clearApiCache();
  } else if (url.includes('/auth')) {
    clearApiCache('/auth/me');
  }
};

// Request interceptor: add JWT Bearer token if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('quickbite_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: graceful handle 401 + invalidate cache on mutations
api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || 'get').toLowerCase();
    if (method !== 'get' && response.data?.success !== false) {
      invalidateForMutation(response.config?.url || '');
    }
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      const isAuthRoute =
        error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('quickbite_token');
        localStorage.removeItem('quickbite_user');
        clearApiCache();
      }
    }
    return Promise.reject(error);
  }
);

// Wrap api.get with SWR in-memory cache + in-flight deduplication
const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const { cache = true, forceRefresh = false, ttl, params, ...rest } = config;
  if (!cache || url.includes('/auth/me')) {
    return rawGet(url, { params, ...rest });
  }

  const key = buildCacheKey(url, params);
  const now = Date.now();
  const maxAge = typeof ttl === 'number' ? ttl : getDefaultTtl(url);

  if (!forceRefresh) {
    const cached = getCache.get(key);
    if (cached && now - cached.ts < maxAge) {
      return Promise.resolve({
        data: cached.data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { url, params, method: 'get' },
        cached: true
      });
    }

    if (inFlight.has(key)) {
      return inFlight.get(key);
    }
  }

  const requestPromise = rawGet(url, { params, ...rest })
    .then((response) => {
      if (response.status >= 200 && response.status < 300) {
        getCache.set(key, { data: response.data, ts: Date.now() });
      }
      return response;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, requestPromise);
  return requestPromise;
};

api.getCached = getCachedData;
api.clearCache = clearApiCache;

export default api;
