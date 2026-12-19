import React from 'react';

interface MarkItLogoProps {
  className?: string;
}

export const MarkItLogo: React.FC<MarkItLogoProps> = ({
  className = 'h-9 w-auto',
}) => {
  return (
    <svg
      className={className}
      viewBox="0 0 310 100"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="MarkIt Storage Vault"
    >
      <defs>
        <linearGradient id="markitVaultGreen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <g transform="translate(6, 6)">
        <path
          d="M 44 6 L 82 22 L 44 38 L 6 22 Z"
          fill="#334155"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 6 22 L 44 38 L 44 84 L 6 68 Z"
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 16 35 L 16 64 M 26 39 L 26 68 M 35 43 L 35 72"
          stroke="#475569"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M 44 38 L 82 22 L 82 68 L 44 84 Z"
          fill="url(#markitVaultGreen)"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 50 42 L 76 31 L 76 63 L 50 74 Z"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <text
          x="55"
          y="61"
          fill="#ffffff"
          fontSize="21"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          transform="skewY(-22)"
        >
          it
        </text>
      </g>
      <g transform="translate(102, 18)">
        <text
          x="2"
          y="13"
          className="fill-success"
          fontSize="12"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
          letterSpacing="2.5"
        >
          STORAGE VAULT
        </text>
        <text
          x="0"
          y="53"
          fill="currentColor"
          fontSize="40"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="-1"
        >
          MARK
        </text>
        <rect
          x="124"
          y="20"
          width="44"
          height="38"
          rx="9"
          fill="url(#markitVaultGreen)"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <text
          x="137"
          y="46"
          fill="#ffffff"
          fontSize="25"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          it
        </text>
      </g>
    </svg>
  );
};
