import "server-only";

import { prisma } from "@/lib/prisma";

export async function getAdminMetrics() {
  const [totalRevenue, activeSubscriptions, activeTrials] = await Promise.all([
    prisma.paymentTransaction.aggregate({
      where: {
        status: "PAID",
      },
      _sum: {
        amount: true,
      },
    }),
    prisma.organization.count({
      where: {
        status: "ACTIVE",
        plan: {
          not: "FREE",
        },
      },
    }),
    prisma.organization.count({
      where: {
        status: "ACTIVE",
        plan: "FREE",
        trialEndsAt: {
          gte: new Date(),
        },
      },
    }),
  ]);

  return {
    totalRevenue: Number(totalRevenue._sum.amount ?? 0),
    activeSubscriptions,
    activeTrials,
    conversionRate: activeTrials > 0 ? activeSubscriptions / (activeSubscriptions + activeTrials) : 0,
  };
}

export async function getRecentOrders() {
  const orders = await prisma.subscriptionOrder.findMany({
    orderBy: {
      createdAt: "desc",
    },
    take: 50,
    include: {
      organization: {
        select: {
          name: true,
        },
      },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    organizationName: order.organization.name,
    amount: Number(order.amount),
    currency: order.currency,
    status: order.status,
    createdAt: order.createdAt.toISOString().split("T")[0],
  }));
}
