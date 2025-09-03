import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M14.5 16.5c-1.5 1.5-3.5 2.5-5.5 2.5s-4-1-5.5-2.5" />
      <path d="M12 2a10 10 0 1 0 10 10" />
      <path d="m16 10-3.5 3.5" />
      <path d="m12.5 13.5-3-3" />
    </svg>
  );
}
