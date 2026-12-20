import { PrismaClient, UserRole } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const phoneNumber = process.env.ADMIN_PHONE_NUMBER;
  if (!phoneNumber) throw new Error('ADMIN_PHONE_NUMBER must be set to bootstrap an administrator');
  const countryCode = process.env.ADMIN_COUNTRY_CODE ?? 'BD';
  await prisma.user.upsert({
    where: { phoneNumber },
    update: { role: UserRole.ADMIN, status: 'ACTIVE' },
    create: { phoneNumber, countryCode, role: UserRole.ADMIN, profiles: { create: { name: 'Mayan Admin', isDefault: true } } },
  });
  console.log('Administrator role granted to configured phone number.');
}
main().finally(async () => prisma.$disconnect());
