import { memo, useMemo, useState } from 'react';

import TrendingOptions from '@/components/home/TrendingOptions';
import TrendingStocks from '@/components/home/TrendingStocks';

// Phones share one card. The title menu swaps Future and Option in place.
function TrendingSwitcher() {
  const [kind, setKind] = useState('future');
  const kindMenu = useMemo(() => ({ kind, onChange: setKind }), [kind]);

  if (kind === 'option') return <TrendingOptions kindMenu={kindMenu} />;
  return <TrendingStocks kindMenu={kindMenu} />;
}

export default memo(TrendingSwitcher);
