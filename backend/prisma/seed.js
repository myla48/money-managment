import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', color: '#16a34a', icon: 'briefcase' },
  { name: 'Freelance', color: '#0d9488', icon: 'laptop' },
  { name: 'Business', color: '#2563eb', icon: 'store' },
  { name: 'Gift', color: '#9333ea', icon: 'gift' },
  { name: 'Other Income', color: '#64748b', icon: 'plus-circle' },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food & Groceries', color: '#ea580c', icon: 'utensils' },
  { name: 'Transport', color: '#0284c7', icon: 'bus' },
  { name: 'Rent & Housing', color: '#dc2626', icon: 'home' },
  { name: 'Utilities & Telecom', color: '#ca8a04', icon: 'zap' },
  { name: 'Healthcare', color: '#e11d48', icon: 'heart-pulse' },
  { name: 'Education', color: '#4f46e5', icon: 'book-open' },
  { name: 'Entertainment', color: '#c026d3', icon: 'film' },
  { name: 'Clothing', color: '#7c3aed', icon: 'shirt' },
  { name: 'Asrat Bekurat', color: '#0f766e', icon: 'heart-handshake' },
  { name: 'Other Expense', color: '#64748b', icon: 'tag' },
];

async function main() {
  const demoEmail = 'demo@myfinance.local';

  // Phase 3 will replace placeholder hashes with real password hashing on registration
  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      name: 'Demo User',
      passwordHash: 'PHASE2_SEED_PLACEHOLDER_NOT_FOR_LOGIN',
      currency: 'ETB',
      timezone: 'Africa/Addis_Ababa',
    },
  });

  // Seed default categories idempotently
  for (const cat of DEFAULT_INCOME_CATEGORIES) {
    await prisma.category.upsert({
      where: {
        userId_name_type: {
          userId: user.id,
          name: cat.name,
          type: 'INCOME',
        },
      },
      update: { color: cat.color, icon: cat.icon, isDefault: true },
      create: {
        userId: user.id,
        name: cat.name,
        type: 'INCOME',
        color: cat.color,
        icon: cat.icon,
        isDefault: true,
      },
    });
  }

  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    await prisma.category.upsert({
      where: {
        userId_name_type: {
          userId: user.id,
          name: cat.name,
          type: 'EXPENSE',
        },
      },
      update: { color: cat.color, icon: cat.icon, isDefault: true },
      create: {
        userId: user.id,
        name: cat.name,
        type: 'EXPENSE',
        color: cat.color,
        icon: cat.icon,
        isDefault: true,
      },
    });
  }

  // Seed starter accounts idempotently
  const accounts = [
    { name: 'Cash Wallet', type: 'CASH', initialBalance: '2500.00' },
    { name: 'CBE Bank', type: 'BANK', initialBalance: '18500.00' },
    { name: 'Telebirr', type: 'MOBILE_MONEY', initialBalance: '4200.00' },
  ];

  for (const acc of accounts) {
    const existingAcc = await prisma.account.findFirst({
      where: {
        userId: user.id,
        bankId: null,
        name: acc.name,
      },
      select: { id: true },
    });
    if (!existingAcc) {
      await prisma.account.create({
        data: {
          userId: user.id,
          name: acc.name,
          type: acc.type,
          initialBalance: acc.initialBalance,
          currency: 'ETB',
        },
      });
    }
  }

  // Seed a starter savings goal idempotently
  await prisma.savingsGoal.upsert({
    where: {
      userId_name: {
        userId: user.id,
        name: 'Emergency Fund',
      },
    },
    update: {},
    create: {
      userId: user.id,
      name: 'Emergency Fund',
      targetAmount: '50000.00',
      currentAmount: '10000.00',
      status: 'ACTIVE',
      notes: '3-month essential expenses buffer in ETB',
    },
  });

  console.log(`Seeded MyFinance database for ${user.email} (${user.id})`);
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
