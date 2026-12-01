import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { demo } from './config';
import { forbidden } from './http';

export const outcome = z.enum(['PAID','FAILED','EXPIRED']);
const notification = z.strictObject({
  eventId:z.uuid(), requestId:z.uuid(), transactionId:z.uuid(), contractId:z.uuid(),
  amount:z.int().positive(), currency:z.string().length(3), outcome
});
export type Notice = z.infer<typeof notification>;
const ephemeralKey = randomBytes(32);
export function signature(n:Notice) {
  const payload = JSON.stringify([n.eventId,n.requestId,n.transactionId,n.contractId,n.amount,n.currency,n.outcome]);
  return createHmac('sha256',process.env.OFFLINE_SIGNING_KEY || ephemeralKey).update(payload).digest('hex');
}
export function verify(raw:unknown, header:unknown) {
  if (!demo()) return forbidden();
  const notice = notification.parse(raw);
  if (typeof header !== 'string' || !/^[0-9a-f]{64}$/.test(header) ||
      !timingSafeEqual(Buffer.from(header,'hex'),Buffer.from(signature(notice),'hex'))) return forbidden();
  return notice;
}
