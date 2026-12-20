import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { PaymentStatus, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}
  listPlans() { return this.prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { priceMinor: 'asc' } }); }
  listAllPlans() { return this.prisma.subscriptionPlan.findMany({ orderBy: { createdAt: 'desc' } }); }
  createPlan(input: { code: string; name: string; description?: string; priceMinor: number; currency: string; interval: string }) {
    return this.prisma.subscriptionPlan.create({ data: input });
  }
  updatePlan(id: string, input: { code?: string; name?: string; description?: string; priceMinor?: number; currency?: string; interval?: string; isActive?: boolean }) {
    return this.prisma.subscriptionPlan.update({ where: { id }, data: input });
  }
  mySubscription(userId: string) {
    return this.prisma.subscription.findFirst({ where: { userId, status: SubscriptionStatus.ACTIVE, currentPeriodEnd: { gt: new Date() } }, include: { plan: true }, orderBy: { currentPeriodEnd: 'desc' } });
  }
  grantEntitlement(input: { userId: string; contentId?: string; feature: string; expiresAt?: Date; source: string }) {
    return this.prisma.entitlement.create({ data: input });
  }
  async revokeEntitlement(id: string) {
    const result = await this.prisma.entitlement.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!result.count) throw new NotFoundException('Active entitlement not found');
    return { success: true };
  }
  async checkout(userId: string, planId: string, idempotencyKey: string) {
    const plan = await this.prisma.subscriptionPlan.findFirst({ where: { id: planId, isActive: true } });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.userId !== userId || existing.planId !== planId) throw new UnauthorizedException('Idempotency key already used');
      return { paymentId: existing.id, status: existing.status, provider: existing.provider };
    }
    const provider = process.env.PAYMENT_PROVIDER;
    if (!provider || !process.env.PAYMENT_API_URL || !process.env.PAYMENT_API_KEY) throw new ServiceUnavailableException('Payment gateway is not configured');
    const payment = await this.prisma.payment.create({ data: { userId, planId, amountMinor: plan.priceMinor, currency: plan.currency, provider, idempotencyKey } });
    return { paymentId: payment.id, status: payment.status, provider, message: 'Connect the provider-specific checkout adapter to create a hosted checkout session.' };
  }
  async webhook(input: { paymentId: string; status: 'SUCCEEDED' | 'FAILED'; providerReference: string }, signature: string, rawBody?: Buffer) {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) throw new ServiceUnavailableException('Payment webhook secret is not configured');
    if (!rawBody) throw new ServiceUnavailableException('Raw webhook body is unavailable; signature verification cannot proceed');
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected); const b = Buffer.from(signature ?? '');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('Invalid webhook signature');
    const result = await this.prisma.$transaction(async tx => {
      const payment = await tx.payment.findUnique({ where: { id: input.paymentId } });
      if (!payment) throw new NotFoundException('Payment not found');
      const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: PaymentStatus.PENDING }, data: { status: input.status, providerReference: input.providerReference } });
      if (claimed.count !== 1) return { accepted: true, duplicate: true };
      if (input.status === 'SUCCEEDED' && payment.planId) {
        const plan = await tx.subscriptionPlan.findUnique({ where: { id: payment.planId } });
        if (!plan) throw new NotFoundException('Plan not found');
        const now = new Date();
        const periodEnd = new Date(now);
        if (plan.interval === 'year') periodEnd.setFullYear(periodEnd.getFullYear() + 1); else periodEnd.setMonth(periodEnd.getMonth() + 1);
        await tx.subscription.create({ data: { userId: payment.userId, planId: plan.id, status: SubscriptionStatus.ACTIVE, provider: payment.provider, providerReference: input.providerReference, currentPeriodStart: now, currentPeriodEnd: periodEnd } });
      }
      return { accepted: true, duplicate: false };
    });
    return result;
  }
}
