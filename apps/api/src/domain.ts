const OFFSET = 7 * 60 * 60_000;
export const heldStatuses = ['BOOKED', 'AWAITING_MEMBER_CONFIRMATION'] as const;
export const localTime = (date: Date) => new Date(date.getTime() + OFFSET);
export function expiry(start: Date, months: number) {
  const end = localTime(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, last));
  return new Date(end.getTime() - OFFSET);
}
export const dayPassExpiry=(start:Date)=>new Date(start.getTime()+24*60*60_000);
export function effectiveStatus(contract: {status: string; endsAt: Date | null}, now = new Date()) {
  return contract.status === 'ACTIVE' && contract.endsAt && contract.endsAt <= now ? 'EXPIRED' : contract.status;
}
export function trainerFee(rate: number) {
  if (!Number.isSafeInteger(rate) || rate < 0) throw new Error('Đơn giá VND không hợp lệ.');
  return rate;
}
export const DEFAULT_PT_RATE = 150000;
