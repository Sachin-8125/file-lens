import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function IconBase({ size = 18, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function LensMark({
  size = 40,
  sweep = true,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number; sweep?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="13.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="7" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="1.5 3" />
      {sweep ? (
        <path
          d="M24 3 A21 21 0 0 1 45 24"
          stroke="var(--signal)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : null}
      <circle cx="24" cy="24" r="2.8" fill="var(--signal)" />
      <path
        d="M24 0.5v5M24 42.5v5M0.5 24h5M42.5 24h5"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LensField(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 560 560" fill="none" aria-hidden="true" focusable="false" {...props}>
      <circle cx="280" cy="280" r="270" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="280" cy="280" r="212" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 9" />
      <circle cx="280" cy="280" r="148" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="280" cy="280" r="82" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
      <path d="M280 0v92M280 468v92M0 280h92M468 280h92" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1" />
      <path
        d="M280 10 A270 270 0 0 1 550 280"
        stroke="var(--signal)"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="280" cy="280" r="5" fill="var(--signal)" fillOpacity="0.55" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </IconBase>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </IconBase>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 17 17 7" />
      <path d="M8.5 7H17v8.5" />
    </IconBase>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" />
    </IconBase>
  );
}

export function FileIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 2.75h7.5L18.5 7.8V20a1.25 1.25 0 0 1-1.25 1.25h-11.5A1.25 1.25 0 0 1 4.5 20V4A1.25 1.25 0 0 1 5.75 2.75Z" />
      <path d="M13.25 2.9V8h5.1" />
      <path d="M8 12.5h7M8 16h4.5" />
    </IconBase>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5.5 5.5 13 13M18.5 5.5l-13 13" />
    </IconBase>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </IconBase>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5 22 20H2L12 3.5Z" />
      <path d="M12 9.5v5" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function RetryIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 11a8 8 0 1 0-2.3 6.2" />
      <path d="M20 4.5V11h-6.2" />
    </IconBase>
  );
}
