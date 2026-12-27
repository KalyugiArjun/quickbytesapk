import React from 'react';
import { CheckCircle2, Clock, ChefHat, ShoppingBag, Bike, PackageCheck, XCircle } from 'lucide-react';

const OrderStatusStepper = ({ currentStatus = 'placed' }) => {
  const steps = [
    { key: 'placed', label: 'Placed', icon: Clock },
    { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
    { key: 'preparing', label: 'Preparing', icon: ChefHat },
    { key: 'ready', label: 'Ready', icon: ShoppingBag },
    { key: 'out_for_delivery', label: 'On the way', icon: Bike },
    { key: 'delivered', label: 'Delivered', icon: PackageCheck }
  ];

  if (currentStatus === 'cancelled') {
    return (
      <div className="ztrack-cancelled-box">
        <XCircle size={26} />
        <div>
          <h4>Order Cancelled</h4>
          <p>This order has been cancelled and any wallet payment has been refunded.</p>
        </div>
      </div>
    );
  }

  const currentIndex = Math.max(0, steps.findIndex((s) => s.key === currentStatus));
  const progressWidth = `${(currentIndex / (steps.length - 1)) * 84}%`;

  return (
    <div className="ztrack-stepper">
      <div className="ztrack-stepper__row">
        <div className="ztrack-stepper__track" />
        <div className="ztrack-stepper__fill" style={{ width: progressWidth }} />

        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const stateClass = isCompleted
            ? 'ztrack-step--done'
            : isCurrent
            ? 'ztrack-step--current'
            : 'ztrack-step--pending';

          return (
            <div key={step.key} className={`ztrack-step ${stateClass}`}>
              <div className="ztrack-step__dot">
                <StepIcon size={17} />
              </div>
              <span className="ztrack-step__label">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OrderStatusStepper;
