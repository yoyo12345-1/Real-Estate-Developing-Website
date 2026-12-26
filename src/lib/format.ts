export function formatPrice(price: number, status?: string): string {
  const formatted = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(price);
  if (status === 'For Rent' || status === 'Rented') {
    return `${formatted} / mo`;
  }
  return formatted;
}

export function formatArea(areaSqm: number): string {
  return `${new Intl.NumberFormat('en-GB').format(areaSqm)} m²`;
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getStatusTextClass(status: string): string {
  switch (status) {
    case 'For Sale':
      return 'text-[#314E52]';
    case 'For Rent':
      return 'text-[#8B531B]';
    case 'Sold':
      return 'text-[#7A2E2E]';
    case 'Rented':
      return 'text-[#526568]';
    case 'New':
      return 'text-[#9B5715]';
    case 'In Review':
      return 'text-[#314E52]';
    case 'Scheduled':
      return 'text-[#1F6A45]';
    case 'Closed':
      return 'text-[#526568]';
    case 'Unread':
      return 'text-[#9B5715]';
    case 'Replied':
      return 'text-[#1F6A45]';
    default:
      return 'text-[#526568]';
  }
}
