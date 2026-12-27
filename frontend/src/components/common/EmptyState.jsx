import React from 'react';
import { UtensilsCrossed } from 'lucide-react';
import Button from './Button';

const EmptyState = ({
  icon: Icon = UtensilsCrossed,
  title = 'No items found',
  message = 'Try searching with different keywords or check back later.',
  actionText = null,
  onAction = null
}) => {
  return (
    <div className="qb-empty-state">
      <div className="qb-empty-state__icon">
        <Icon size={28} />
      </div>

      <h3 className="qb-empty-state__title">{title}</h3>
      <p className="qb-empty-state__message">{message}</p>

      {actionText && onAction && (
        <div className="qb-empty-state__action">
          <Button variant="primary" onClick={onAction}>
            {actionText}
          </Button>
        </div>
      )}
    </div>
  );
};

export default EmptyState;
