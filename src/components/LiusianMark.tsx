import React from "react";

interface LiusianMarkProps {
  className?: string;
  size?: number;
}

export const LiusianMark: React.FC<LiusianMarkProps> = ({
  className = "",
  size = 24,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="8"
        className="stroke-current"
        strokeWidth="1.75"
      />
      <path
        d="M11 9.5V22.5H21.5"
        className="stroke-current"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20.5" cy="11.5" r="2.25" className="fill-teal-600 dark:fill-teal-400" />
    </svg>
  );
};
