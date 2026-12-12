import { useEffect, useRef } from 'react';
import { mountSignatureReview } from './signature-review';

export default function SignatureReviewPage() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (root.current) return mountSignatureReview(root.current);
  }, []);
  return <main className="signature-review" ref={root} style={{ paddingTop: 76 }} />;
}
