const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitWords(value: number): string {
  if (value < 20) return ONES[value];
  const remainder = value % 10;
  return `${TENS[Math.floor(value / 10)]}${remainder ? ` ${ONES[remainder]}` : ''}`;
}

function belowThousandWords(value: number): string {
  const parts: string[] = [];
  if (value >= 100) {
    parts.push(`${ONES[Math.floor(value / 100)]} Hundred`);
    value %= 100;
  }
  if (value) parts.push(twoDigitWords(value));
  return parts.join(' ');
}

export function amountToWords(value: string | number): string {
  const numeric = typeof value === 'string'
    ? Number(value.replace(/[₹,\s]/g, ''))
    : value;

  if (!Number.isFinite(numeric) || numeric <= 0) return '';
  if (!Number.isInteger(numeric)) return '';

  let remaining = Math.round(numeric);
  if (remaining > 99_99_99_99_999) return '';

  const groups: Array<[number, string]> = [
    [10000000, 'Crore'],
    [100000, 'Lakh'],
    [1000, 'Thousand'],
  ];
  const parts: string[] = [];

  for (const [size, label] of groups) {
    if (remaining >= size) {
      const count = Math.floor(remaining / size);
      parts.push(`${belowThousandWords(count)} ${label}`);
      remaining %= size;
    }
  }
  if (remaining) parts.push(belowThousandWords(remaining));

  return `${parts.join(' ')} Rupees`;
}
