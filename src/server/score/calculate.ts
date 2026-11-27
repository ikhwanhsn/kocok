import { prisma } from "@/server/db/prisma";
import { ContributionStatus, GroupStatus } from "@prisma/client";

export type ScoreBreakdown = {
  overall: number;
  punctuality: number;
  consistency: number;
  completion: number;
  historyLength: number;
  totalRounds: number;
  completedContributions: number;
  missedContributions: number;
  participationRate: number;
};

/**
 * Deterministic Skor Arisan v1 (see docs/DATABASE.md).
 * Not a credit rating.
 */
export async function calculateUserScore(userId: string): Promise<ScoreBreakdown> {
  const memberships = await prisma.arisanMember.findMany({
    where: { userId, status: "ACTIVE" },
    include: {
      group: { include: { rounds: true } },
      contributions: true,
    },
  });

  let expected = 0;
  let confirmed = 0;
  let onTime = 0;
  const groupsJoined = memberships.length;
  let groupsCompleted = 0;

  for (const m of memberships) {
    const roundsCompleted = m.group.rounds.filter(
      (r) =>
        r.status === "COMPLETED" ||
        r.status === "PAYOUT_COMPLETED" ||
        r.status === "DRAW_SETTLED"
    ).length;

    const roundsExpected = Math.max(m.group.currentRound, roundsCompleted);
    expected += roundsExpected;

    const confirmedForMember = m.contributions.filter(
      (c) => c.status === ContributionStatus.CONFIRMED
    );
    confirmed += confirmedForMember.length;

    for (const c of confirmedForMember) {
      // Without due-date ledger yet, treat confirmed as on-time for v1
      onTime += 1;
      void c;
    }

    if (m.group.status === GroupStatus.COMPLETED) {
      groupsCompleted += 1;
    }
  }

  const missed = Math.max(0, expected - confirmed);
  const punctuality = expected === 0 ? 0 : Math.round((100 * onTime) / expected);
  const consistency =
    expected === 0 ? 0 : Math.round((100 * confirmed) / expected);
  const completion =
    groupsJoined === 0
      ? 0
      : Math.round((100 * groupsCompleted) / groupsJoined);

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const monthsActive = Math.max(
    0,
    (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24 * 30)
  );
  const historyLength = Math.min(100, Math.round(10 * monthsActive));

  const overall = Math.round(
    0.35 * punctuality +
      0.3 * consistency +
      0.2 * completion +
      0.15 * historyLength
  );

  const participationRate = expected === 0 ? 0 : confirmed / expected;

  return {
    overall,
    punctuality,
    consistency,
    completion,
    historyLength,
    totalRounds: expected,
    completedContributions: confirmed,
    missedContributions: missed,
    participationRate,
  };
}

export async function upsertUserScore(userId: string) {
  const breakdown = await calculateUserScore(userId);

  await prisma.scoreRecord.upsert({
    where: { userId_groupId: { userId, groupId: null as unknown as string } },
    create: {
      userId,
      groupId: null,
      totalRounds: breakdown.totalRounds,
      completedContributions: breakdown.completedContributions,
      missedContributions: breakdown.missedContributions,
      participationRate: breakdown.participationRate,
      punctuality: breakdown.punctuality,
      consistency: breakdown.consistency,
      completion: breakdown.completion,
      historyLength: breakdown.historyLength,
      score: breakdown.overall,
    },
    update: {
      totalRounds: breakdown.totalRounds,
      completedContributions: breakdown.completedContributions,
      missedContributions: breakdown.missedContributions,
      participationRate: breakdown.participationRate,
      punctuality: breakdown.punctuality,
      consistency: breakdown.consistency,
      completion: breakdown.completion,
      historyLength: breakdown.historyLength,
      score: breakdown.overall,
    },
  }).catch(async () => {
    // Prisma unique on nullable groupId can be awkward — fallback find+update
    const existing = await prisma.scoreRecord.findFirst({
      where: { userId, groupId: null },
    });
    if (existing) {
      await prisma.scoreRecord.update({
        where: { id: existing.id },
        data: {
          totalRounds: breakdown.totalRounds,
          completedContributions: breakdown.completedContributions,
          missedContributions: breakdown.missedContributions,
          participationRate: breakdown.participationRate,
          punctuality: breakdown.punctuality,
          consistency: breakdown.consistency,
          completion: breakdown.completion,
          historyLength: breakdown.historyLength,
          score: breakdown.overall,
        },
      });
    } else {
      await prisma.scoreRecord.create({
        data: {
          userId,
          groupId: null,
          totalRounds: breakdown.totalRounds,
          completedContributions: breakdown.completedContributions,
          missedContributions: breakdown.missedContributions,
          participationRate: breakdown.participationRate,
          punctuality: breakdown.punctuality,
          consistency: breakdown.consistency,
          completion: breakdown.completion,
          historyLength: breakdown.historyLength,
          score: breakdown.overall,
        },
      });
    }
  });

  await prisma.scoreHistory.create({
    data: {
      userId,
      score: breakdown.overall,
      breakdown: breakdown,
    },
  });

  return breakdown;
}
