// BRL input is converted as a decimal string; avoid binary rounding before sending.
export function financeAmount(raw) {
  const text=String(raw).trim().replace(',', '.');
  if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(text))return null;
  const [whole,fraction='']=text.split('.');
  if(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'))<=0n)return null;
  return `${BigInt(whole)}.${fraction.padEnd(2,'0')}`;
}
