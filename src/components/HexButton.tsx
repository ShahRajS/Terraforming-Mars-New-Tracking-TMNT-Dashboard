import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface HexButtonLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function HexButtonLink({
  href,
  children,
  className = "",
  onClick,
}: HexButtonLinkProps) {
  return (
    <Link href={href} onClick={onClick} className={`hex-btn-wrap ${className}`}>
      <span className="hex-btn-fill">{children}</span>
    </Link>
  );
}

interface HexButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function HexButton({
  children,
  className = "",
  type = "button",
  ...rest
}: HexButtonProps) {
  return (
    <button type={type} className={`hex-btn-wrap cursor-pointer ${className}`} {...rest}>
      <span className="hex-btn-fill">{children}</span>
    </button>
  );
}
