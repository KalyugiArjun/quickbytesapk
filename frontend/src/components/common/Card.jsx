import React from 'react';

const Card = ({
  children,
  className = '',
  hoverable = false,
  onClick = null
}) => {
  const classes = [
    'qb-card',
    hoverable ? 'qb-card-hoverable' : '',
    onClick ? 'qb-card-clickable' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div onClick={onClick} className={classes}>
      {children}
    </div>
  );
};

export default Card;
