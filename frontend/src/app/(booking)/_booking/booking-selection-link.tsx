'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';

export function BookingSelectionLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} scroll={false} />;
}
