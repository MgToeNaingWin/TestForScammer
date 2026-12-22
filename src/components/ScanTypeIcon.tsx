import { Image as ImageIcon, Link2, MessageSquareText } from 'lucide-react';
import type { ScanType } from '../types';

export const SCAN_TYPE_STYLES: Record<ScanType, string> = {
  message: 'border-blue-100 bg-blue-50 text-blue-600',
  url: 'border-indigo-100 bg-indigo-50 text-indigo-600',
  image: 'border-sky-100 bg-sky-50 text-sky-600',
};

export function ScanTypeIcon({ type, className = 'h-4 w-4' }: { type: ScanType; className?: string }) {
  if (type === 'message') return <MessageSquareText className={className} />;
  if (type === 'url') return <Link2 className={className} />;
  return <ImageIcon className={className} />;
}
