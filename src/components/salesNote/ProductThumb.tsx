import { useState } from 'react';
import { Package } from 'lucide-react';

export function ProductThumb({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <Package className="w-4 h-4 text-[#6B6B6B]/60" />;
  }
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain p-0.5"
    />
  );
}
