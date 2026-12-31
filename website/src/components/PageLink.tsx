'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ComponentProps, MouseEvent, useEffect } from 'react';
import { crossTo, pageArrived } from '@/utils/pageCross';

export function PageArrival() {
  const pathname = usePathname();

  useEffect(() => {
    pageArrived();
  }, [pathname]);

  return null;
}

export default function PageLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const pathname = usePathname();

  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (new URL(href, window.location.href).pathname === pathname) return;
    if (crossTo(href, (target) => router.push(target))) event.preventDefault();
  };

  return <Link href={href} onClick={open} {...rest} />;
}
