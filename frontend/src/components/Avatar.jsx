import React, { useState } from 'react';
import { BACKEND_ORIGIN } from '../config';

/**
 * Shared avatar component used across sidebar, dashboard, and settings.
 * - Renders <img> when a valid avatar filename exists and loads successfully.
 * - Falls back to initials circle on missing/empty avatar or load error.
 * - Locally uses relative URL (CRA proxy forwards to backend).
 * - In production uses the full backend URL.
 */
export default function Avatar({ avatar, name, size = 34, className = '', imgClassName = '' }) {
  const [failed, setFailed] = useState(false);

  const hasAvatar = avatar && avatar.length > 0 && !failed;

  const src = hasAvatar ? `${BACKEND_ORIGIN}/uploads/avatars/${avatar}` : null;

  const initials = name?.[0]?.toUpperCase() || '?';

  const circleStyle = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
  };

  if (hasAvatar && src) {
    return (
      <img
        src={src}
        alt=""
        className={imgClassName || className}
        style={{ ...circleStyle, objectFit: 'cover' }}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={className}
      style={{
        ...circleStyle,
        background: '#4f46e5',
        color: '#fff',
        fontWeight: 700,
        fontSize: size * 0.42,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {initials}
    </div>
  );
}
