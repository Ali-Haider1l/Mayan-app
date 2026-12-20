import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BillingService } from './billing.service';

describe('BillingService webhook verification', () => {
  const original = process.env.PAYMENT_WEBHOOK_SECRET;
  afterEach(() => { if (original === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET; else process.env.PAYMENT_WEBHOOK_SECRET = original; });
  it('rejects a webhook with an invalid signature before changing payment state', async () => {
    process.env.PAYMENT_WEBHOOK_SECRET = 'test-secret';
    const prisma = { payment: { findUnique: jest.fn() } } as unknown as PrismaService;
    const service = new BillingService(prisma);
    await expect(service.webhook({ paymentId: '11111111-1111-4111-8111-111111111111', status: 'SUCCEEDED', providerReference: 'ref-1' }, 'bad-signature', Buffer.from('{"paymentId":"11111111-1111-4111-8111-111111111111","status":"SUCCEEDED","providerReference":"ref-1"}'))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.payment.findUnique).not.toHaveBeenCalled();
  });
});
