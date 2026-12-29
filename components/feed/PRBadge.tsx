// The one highlighted element in a workout post.
import Badge from '@/components/ui/Badge';
import React from 'react';

export default function PRBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <Badge icon="trophy" label={count === 1 ? 'New PR' : `${count} new PRs`} />;
}
