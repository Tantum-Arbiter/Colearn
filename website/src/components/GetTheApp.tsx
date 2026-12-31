'use client';

import { ReactNode, useEffect, useState } from 'react';
import { STORE_LINKS } from '@/utils/storeLinks';

export default function GetTheApp({
  className,
  children,
  onPick,
}: {
  className: string;
  children: ReactNode;
  onPick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [store, setStore] = useState<string | null>(null);

  useEffect(() => {
    const device = window.navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(device)) setStore(STORE_LINKS.appStore);
    else if (/Android/i.test(device)) setStore(STORE_LINKS.playStore);
  }, []);

  if (store) {
    return (
      <a href={store} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }

  return (
    <a href="/#hero" onClick={onPick} className={className}>
      {children}
    </a>
  );
}
