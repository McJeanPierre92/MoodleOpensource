'use client';
import { cn } from '@/lib/utils';
import { type HTMLAttributes, type ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> { children: ReactNode; }

export function Card({ className, children, ...props }: CardProps) {
  return <div className={cn('bg-bg-base rounded-lg shadow-card border border-border overflow-hidden transition-all duration-200', className)} {...props}>{children}</div>;
}

export function CardHeader({ className, children, ...props }: CardProps) {
  return <div className={cn('p-5 sm:p-6 pb-0', className)} {...props}>{children}</div>;
}

export function CardContent({ className, children, ...props }: CardProps) {
  return <div className={cn('p-5 sm:p-6', className)} {...props}>{children}</div>;
}

export function CardFooter({ className, children, ...props }: CardProps) {
  return <div className={cn('p-5 sm:p-6 pt-0 border-t border-border mt-auto', className)} {...props}>{children}</div>;
}

export function CardTitle({ className, children, ...props }: CardProps) {
  return <h3 className={cn('text-lg font-semibold text-text-primary tracking-tight', className)} {...props}>{children}</h3>;
}

export function CardDescription({ className, children, ...props }: CardProps) {
  return <p className={cn('text-sm text-text-muted mt-1', className)} {...props}>{children}</p>;
}