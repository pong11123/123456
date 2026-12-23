import {
  Lightbulb,
  LampCeiling,
  Sparkles,
  Sun,
  Fan,
  Plug,
  Droplets,
  Gauge,
} from 'lucide-react';
import { IconType } from '../types';

export function PinIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: IconType;
  className?: string;
}) {
  switch (type) {
    case 'ceiling':
      return <LampCeiling className={className} />;
    case 'strip':
      return <Sparkles className={className} />;
    case 'outdoor':
      return <Sun className={className} />;
    case 'fan':
      return <Fan className={className} />;
    case 'socket':
      return <Plug className={className} />;
    case 'pump':
      return <Droplets className={className} />;
    case 'sensor':
      return <Gauge className={className} />;
    case 'bulb':
    default:
      return <Lightbulb className={className} />;
  }
}
