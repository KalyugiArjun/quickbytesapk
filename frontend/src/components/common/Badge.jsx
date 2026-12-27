import React from 'react';

const Badge = ({ variant = 'default', children, style = {} }) => {
  const getBadgeStyle = () => {
    switch (variant) {
      case 'placed':
        return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
      case 'confirmed':
        return { bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE' };
      case 'preparing':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      case 'ready':
        return { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' };
      case 'out_for_delivery':
        return { bg: '#E0F2FE', text: '#0369A1', border: '#BAE6FD' };
      case 'delivered':
      case 'success':
        return { bg: '#EBF7EE', text: '#1B873F', border: '#BBF7D0' };
      case 'cancelled':
      case 'danger':
      case 'primary':
      case 'admin':
        return { bg: '#FDF0F1', text: '#E23744', border: '#FBCFD3' };
      case 'vendor':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      case 'customer':
        return { bg: '#F3F4F6', text: '#1C1C1C', border: '#E5E7EB' };
      case 'warning':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      default:
        return { bg: '#F3F4F6', text: '#666666', border: '#E5E7EB' };
    }
  };

  const { bg, text, border } = getBadgeStyle();

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: '6px',
        fontSize: '11px',
        fontWeight: 600,
        letterSpacing: '0.02em',
        backgroundColor: bg,
        color: text,
        border: `1px solid ${border}`,
        textTransform: 'capitalize',
        ...style
      }}
    >
      {children}
    </span>
  );
};

export const DietaryBadge = ({ isVeg }) => {
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '16px',
        height: '16px',
        border: `1.5px solid ${isVeg ? '#1B873F' : '#E23744'}`,
        borderRadius: '4px',
        backgroundColor: '#FFFFFF',
        padding: '2px',
        flexShrink: 0
      }}
    >
      <span
        style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          backgroundColor: isVeg ? '#1B873F' : '#E23744'
        }}
      />
    </span>
  );
};

export default Badge;
