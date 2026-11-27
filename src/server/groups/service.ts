import {
  Frequency,
  GroupStatus,
  MemberRole,
  MemberStatus,
  RoundStatus,
  type ArisanGroup,
  type User,
} from "@prisma/client";
import { PublicKey } from "@solana/web3.js";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import { writeAuditLog } from "@/server/audit/log";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "@/server/http/errors";
import { createNotification } from "@/server/notifications/service";
import {
  findGroupPda,
  findMemberPda,
  findVaultPda,
  groupSeedFromId,
} from "@/lib/solana/program";
import {
  buildInitializeGroupTransaction,
  serializeUnsignedTransaction,
} from "@/lib/solana/transactions";
import {
  explorerTxUrl,
  getConnection,
  getProgramId,
  getUsdcMint,
} from "@/server/solana/connection";
import { broadcastGroupUpdated } from "@/server/realtime/broadcast";
import {
  fetchConfirmedTransaction,
  verifyGroupStartedTransaction,
  verifyMemberJoinedTransaction,
  verifyRoundClosedTransaction,
} from "@/server/solana/verify-tx";
import { formatApproxIdr, formatUsdc, parseUsdc } from "@/lib/formatters/usdc";

const frequencyMap: Record<string, Frequency> = {
  mingguan: Frequency.MINGGUAN,
  "dua-mingguan": Frequency.DUA_MINGGUAN,
  bulanan: Frequency.BULANAN,
};

export type CreateGroupInput = {
  name: string;
  description: string;
  category: string;
  maxMembers: number;
  /** Human USDC decimal string, e.g. "25" or "25.5" — parsed to 6-decimal base units. */
  contributionAmountUsdc: string;
  frequency: string;
  totalPeriods: number;
  startDate: string;
  drawMethod: string;
  eligibilityNotes?: string;
  rules?: string[];
  location?: string;
};

function amountFields(baseUnits: bigint) {
  const amount = baseUnits.toString();
  return {
    amount,
    display: formatUsdc(baseUnits),
    approxIdr: formatApproxIdr(baseUnits),
  };
}

export type ConfirmOnChainGroupInput = {
  groupId: string;
  signature: string;
  groupPda: string;
};

/**
 * Create off-chain group + unsigned `initialize_group` tx, OR confirm a
 * signed initialize tx and sync on-chain addresses (chain account = source of truth).
 */
export async function createGroup(
  user: User,
  input: CreateGroupInput | ConfirmOnChainGroupInput
) {
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  if ("signature" in input && "groupPda" in input && "groupId" in input) {
    return confirmOnChainGroup(user, input);
  }

  const createInput = input as CreateGroupInput;
  // On-chain uses rotation (turn_order); "fixed" and "random" both map to that.
  if (createInput.maxMembers > 20) {
    throw badRequest("Maksimal 20 anggota on-chain (batas turn_order)");
  }

  const frequency = frequencyMap[createInput.frequency];
  if (!frequency) throw badRequest("Frekuensi tidak valid");

  let amount: bigint;
  try {
    amount = parseUsdc(createInput.contributionAmountUsdc);
  } catch {
    throw badRequest("Nominal iuran USDC tidak valid");
  }
  const collateralAmount = amount;
  const startDate = new Date(createInput.startDate);
  if (Number.isNaN(startDate.getTime())) {
    throw badRequest("Tanggal mulai tidak valid");
  }

  const env = getEnv();
  const rules =
    createInput.rules && createInput.rules.length > 0
      ? createInput.rules
      : [
          "Iuran dibayar sebelum jatuh tempo.",
          "Giliran pemenang mengikuti turn_order on-chain (rotasi).",
        ];

  const roundDurationSecs =
    createInput.frequency === "mingguan"
      ? 7 * 24 * 3600
      : createInput.frequency === "dua-mingguan"
        ? 14 * 24 * 3600
        : 30 * 24 * 3600;

  const group = await prisma.$transaction(async (tx) => {
    const created = await tx.arisanGroup.create({
      data: {
        name: createInput.name,
        description: createInput.description,
        category: createInput.category,
        location: createInput.location ?? user.location ?? "",
        organizerId: user.id,
        contributionAmount: amount,
        tokenMint: env.USDC_MINT,
        currency: "USDC",
        frequency,
        totalMembers: createInput.maxMembers,
        // total_rounds is set on-chain at start_group (= member_count)
        totalRounds: createInput.totalPeriods,
        currentRound: 0,
        startDate,
        nextDrawDate: startDate,
        status: GroupStatus.OPEN,
        isPublic: true,
        rules,
        image: createInput.name
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 3)
          .toUpperCase(),
      },
    });

    await tx.arisanMember.create({
      data: {
        groupId: created.id,
        userId: user.id,
        walletAddress: user.walletAddress!,
        role: MemberRole.ORGANIZER,
        status: MemberStatus.ACTIVE,
      },
    });

    return created;
  });

  await writeAuditLog({
    action: "GROUP_CREATED",
    actorId: user.id,
    groupId: group.id,
    metadata: { name: group.name },
  });

  const programId = getProgramId();
  if (!programId) {
    return {
      group,
      initializeTransaction: null as string | null,
      groupSeed: null as string | null,
      groupPda: null as string | null,
      vaultPda: null as string | null,
      note: "KOCOK_PROGRAM_ID unset — grup tersimpan off-chain saja.",
    };
  }

  const organizer = new PublicKey(user.walletAddress);
  const seed = groupSeedFromId(group.id);
  const [groupPda] = findGroupPda(organizer, seed, programId);
  const [vaultPda] = findVaultPda(groupPda, programId);

  const built = await buildInitializeGroupTransaction({
    connection: getConnection(),
    organizer,
    groupSeed: seed,
    contributionAmount: amount,
    collateralAmount,
    maxMembers: createInput.maxMembers,
    roundDurationSecs,
    tokenMint: getUsdcMint(),
    programId,
  });

  return {
    group,
    initializeTransaction: serializeUnsignedTransaction(built.transaction),
    groupSeed: Buffer.from(seed).toString("base64"),
    groupPda: groupPda.toBase58(),
    vaultPda: vaultPda.toBase58(),
    instruction: "initialize_group" as const,
  };
}

async function confirmOnChainGroup(
  user: User,
  input: ConfirmOnChainGroupInput
) {
  const group = await prisma.arisanGroup.findUnique({
    where: { id: input.groupId },
  });
  if (!group) throw notFound("Grup tidak ditemukan");
  if (group.organizerId !== user.id) {
    throw forbidden("Hanya organizer yang dapat mengonfirmasi initialize");
  }

  const programId = getProgramId();
  if (!programId) {
    throw badRequest("KOCOK_PROGRAM_ID belum dikonfigurasi");
  }

  const tx = await fetchConfirmedTransaction(input.signature);
  const organizer = new PublicKey(user.walletAddress!);
  const seed = groupSeedFromId(group.id);
  const [expectedGroup] = findGroupPda(organizer, seed, programId);
  if (expectedGroup.toBase58() !== input.groupPda) {
    throw badRequest("Group PDA tidak cocok dengan seed grup");
  }

  const connection = getConnection();
  const account = await connection.getAccountInfo(expectedGroup);
  if (!account) {
    throw badRequest("Akun group on-chain belum ada setelah konfirmasi");
  }
  if (!account.owner.equals(programId)) {
    throw badRequest("Akun group tidak dimiliki program KOCOK");
  }

  const [vaultPda] = findVaultPda(expectedGroup, programId);

  const updated = await prisma.arisanGroup.update({
    where: { id: group.id },
    data: {
      onChainGroupAddress: expectedGroup.toBase58(),
      onChainVaultAddress: vaultPda.toBase58(),
      createTxSignature: input.signature,
      status: GroupStatus.OPEN,
    },
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "GroupInitialized",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "GroupInitialized",
      slot: BigInt(tx.slot),
      payload: {
        groupPda: expectedGroup.toBase58(),
        vaultPda: vaultPda.toBase58(),
      },
    },
    update: { slot: BigInt(tx.slot) },
  });

  await writeAuditLog({
    action: "GROUP_INITIALIZED_ONCHAIN",
    actorId: user.id,
    groupId: group.id,
    metadata: {
      signature: input.signature,
      groupPda: expectedGroup.toBase58(),
      vaultPda: vaultPda.toBase58(),
      slot: tx.slot,
    },
  });

  return {
    group: updated,
    onChainGroupAddress: expectedGroup.toBase58(),
    onChainVaultAddress: vaultPda.toBase58(),
    signature: input.signature,
  };
}

export async function listGroups(query: {
  mine?: boolean;
  isPublic?: boolean;
  search?: string;
  category?: string;
  location?: string;
  userId?: string;
}) {
  return prisma.arisanGroup.findMany({
    where: {
      AND: [
        query.mine && query.userId
          ? { members: { some: { userId: query.userId, status: "ACTIVE" } } }
          : {},
        query.isPublic ? { isPublic: true, status: { in: ["OPEN", "ACTIVE"] } } : {},
        query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" } },
                { description: { contains: query.search, mode: "insensitive" } },
                { location: { contains: query.search, mode: "insensitive" } },
              ],
            }
          : {},
        query.category && query.category !== "Semua"
          ? { category: query.category }
          : {},
        query.location && query.location !== "Semua"
          ? { location: { contains: query.location, mode: "insensitive" } }
          : {},
      ],
    },
    include: {
      organizer: true,
      members: { include: { user: true } },
      contributions: true,
      rounds: { orderBy: { roundNumber: "asc" } },
      draws: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getGroupById(groupId: string) {
  const group = await prisma.arisanGroup.findUnique({
    where: { id: groupId },
    include: {
      organizer: true,
      members: { include: { user: true }, orderBy: { joinedAt: "asc" } },
      contributions: { include: { member: { include: { user: true } } } },
      rounds: { orderBy: { roundNumber: "asc" } },
      draws: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!group) throw notFound("Grup tidak ditemukan");
  return group;
}

export async function joinGroup(
  user: User,
  groupId: string,
  input?: { signature?: string }
) {
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  const group = await prisma.arisanGroup.findUnique({
    where: { id: groupId },
    include: { members: true },
  });
  if (!group) throw notFound("Grup tidak ditemukan");
  // Stay OPEN until start_group — matches on-chain GroupStatus::Open.
  if (group.status !== GroupStatus.OPEN) {
    throw badRequest("Grup tidak menerima anggota baru");
  }
  if (group.members.filter((m) => m.status === "ACTIVE").length >= group.totalMembers) {
    throw conflict("Kapasitas anggota penuh");
  }
  if (group.members.some((m) => m.userId === user.id)) {
    throw conflict("Anda sudah menjadi anggota grup ini");
  }
  if (group.members.some((m) => m.walletAddress === user.walletAddress)) {
    throw conflict("Dompet ini sudah terdaftar di grup");
  }

  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum diinisialisasi on-chain");
  }
  if (!input?.signature) {
    throw badRequest(
      "Signature join_group on-chain wajib. Kirim transaksi joinGroup lalu sertakan signature."
    );
  }

  const verified = await verifyMemberJoinedTransaction({
    signature: input.signature,
    memberWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
  });

  const programId = getProgramId();
  let memberPda: string | null = null;
  if (programId) {
    const [pda] = findMemberPda(
      new PublicKey(group.onChainGroupAddress),
      new PublicKey(user.walletAddress),
      programId
    );
    memberPda = pda.toBase58();
  }

  const existingBySig = await prisma.processedEvent.findUnique({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "MemberJoined",
      },
    },
  });
  if (existingBySig) {
    const existingMember = await prisma.arisanMember.findFirst({
      where: { groupId, userId: user.id },
    });
    if (existingMember) {
      return {
        member: existingMember,
        signature: input.signature,
        explorerUrl: explorerTxUrl(input.signature),
        idempotent: true as const,
      };
    }
  }

  const member = await prisma.arisanMember.create({
    data: {
      groupId,
      userId: user.id,
      walletAddress: user.walletAddress,
      role: MemberRole.MEMBER,
      status: MemberStatus.ACTIVE,
      onChainMemberPda: memberPda,
    },
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "MemberJoined",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "MemberJoined",
      slot: verified.slot,
      payload: verified.event,
    },
    update: { slot: verified.slot, payload: verified.event },
  });

  await writeAuditLog({
    action: "MEMBER_JOINED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      memberCount: verified.event.memberCount,
      slot: verified.slot.toString(),
    },
  });

  await createNotification({
    userId: group.organizerId,
    groupId,
    type: "GROUP_UPDATE",
    title: "Anggota baru bergabung",
    message: `${user.name} bergabung ke ${group.name}.`,
  });

  await createNotification({
    userId: user.id,
    groupId,
    type: "GROUP_UPDATE",
    title: "Berhasil bergabung",
    message: `Anda bergabung ke ${group.name}.`,
  });

  return {
    member,
    signature: input.signature,
    explorerUrl: explorerTxUrl(input.signature),
    idempotent: false as const,
  };
}

/**
 * Confirm on-chain start_group: verify GroupStarted, store turn_order + deadline,
 * create round 1, mark group ACTIVE.
 */
export async function startGroupOnChain(
  user: User,
  groupId: string,
  input: { signature: string }
) {
  await requireOrganizer(user.id, groupId);
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  const group = await getGroupById(groupId);
  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }
  if (group.status !== GroupStatus.OPEN) {
    throw badRequest("Grup sudah dimulai atau tidak dalam status Open");
  }

  const activeCount = group.members.filter((m) => m.status === "ACTIVE").length;
  if (activeCount < group.totalMembers) {
    throw badRequest(
      `Grup belum penuh (${activeCount}/${group.totalMembers})`
    );
  }

  const verified = await verifyGroupStartedTransaction({
    signature: input.signature,
    organizerWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
  });

  const deadlineMs = verified.roundDeadline * 1000;
  const nextDrawDate = Number.isFinite(deadlineMs)
    ? new Date(deadlineMs)
    : new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const existingRound = await tx.arisanRound.findUnique({
      where: {
        groupId_roundNumber: { groupId, roundNumber: 1 },
      },
    });
    if (!existingRound) {
      await tx.arisanRound.create({
        data: {
          groupId,
          roundNumber: 1,
          status: RoundStatus.COLLECTING,
        },
      });
    }

    return tx.arisanGroup.update({
      where: { id: groupId },
      data: {
        status: GroupStatus.ACTIVE,
        currentRound: 1,
        totalRounds: verified.totalRounds || group.totalMembers,
        nextDrawDate,
      },
    });
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "GroupStarted",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "GroupStarted",
      slot: verified.slot,
      payload: {
        turnOrder: verified.turnOrder,
        totalRounds: verified.totalRounds,
        roundDeadline: verified.roundDeadline,
      },
    },
    update: {
      slot: verified.slot,
      payload: {
        turnOrder: verified.turnOrder,
        totalRounds: verified.totalRounds,
        roundDeadline: verified.roundDeadline,
      },
    },
  });

  await writeAuditLog({
    action: "GROUP_STARTED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      turnOrder: verified.turnOrder,
      roundDeadline: verified.roundDeadline,
      totalRounds: verified.totalRounds,
      slot: verified.slot.toString(),
    },
  });

  for (const m of group.members.filter((x) => x.status === "ACTIVE")) {
    await createNotification({
      userId: m.userId,
      groupId,
      type: "GROUP_UPDATE",
      title: "Arisan dimulai",
      message: `${group.name} sudah dimulai. Bayar iuran putaran 1 sebelum jatuh tempo.`,
    });
  }

  await broadcastGroupUpdated(groupId);

  return {
    group: updated,
    turnOrder: verified.turnOrder,
    roundDeadline: verified.roundDeadline,
    signature: input.signature,
    explorerUrl: explorerTxUrl(input.signature),
  };
}

/**
 * Confirm on-chain close_round: verify RoundClosed, complete current round,
 * and create the next ArisanRound when the group continues.
 */
export async function closeRoundOnChain(
  user: User,
  groupId: string,
  input: { signature: string }
) {
  await requireOrganizer(user.id, groupId);
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  const group = await getGroupById(groupId);
  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }

  const currentRound = group.rounds.find(
    (r) => r.roundNumber === group.currentRound
  );
  if (!currentRound) {
    throw badRequest("Round aktif tidak ditemukan");
  }

  const verified = await verifyRoundClosedTransaction({
    signature: input.signature,
    organizerWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
  });

  const deadlineMs = verified.roundDeadline * 1000;
  const nextDrawDate = Number.isFinite(deadlineMs)
    ? new Date(deadlineMs)
    : null;

  const result = await prisma.$transaction(async (tx) => {
    await tx.arisanRound.update({
      where: { id: currentRound.id },
      data: {
        status: RoundStatus.COMPLETED,
        completedAt: currentRound.completedAt ?? new Date(),
      },
    });

    if (verified.completed) {
      return tx.arisanGroup.update({
        where: { id: groupId },
        data: {
          status: GroupStatus.COMPLETED,
          nextDrawDate: null,
        },
      });
    }

    const nextRoundNumber = verified.round;
    const existingNext = await tx.arisanRound.findUnique({
      where: {
        groupId_roundNumber: { groupId, roundNumber: nextRoundNumber },
      },
    });
    if (!existingNext) {
      await tx.arisanRound.create({
        data: {
          groupId,
          roundNumber: nextRoundNumber,
          status: RoundStatus.COLLECTING,
        },
      });
    }

    return tx.arisanGroup.update({
      where: { id: groupId },
      data: {
        currentRound: nextRoundNumber,
        nextDrawDate: nextDrawDate ?? undefined,
      },
    });
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "RoundClosed",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "RoundClosed",
      slot: verified.slot,
      payload: {
        round: verified.round,
        groupStatus: verified.groupStatus,
        roundDeadline: verified.roundDeadline,
        completed: verified.completed,
      },
    },
    update: {
      slot: verified.slot,
      payload: {
        round: verified.round,
        groupStatus: verified.groupStatus,
        roundDeadline: verified.roundDeadline,
        completed: verified.completed,
      },
    },
  });

  await writeAuditLog({
    action: "ROUND_CLOSED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      closedRound: group.currentRound,
      nextRound: verified.completed ? null : verified.round,
      completed: verified.completed,
      slot: verified.slot.toString(),
    },
  });

  for (const m of group.members.filter((x) => x.status === "ACTIVE")) {
    await createNotification({
      userId: m.userId,
      groupId,
      type: "ROUND_COMPLETED",
      title: verified.completed ? "Arisan selesai" : "Putaran berikutnya",
      message: verified.completed
        ? `${group.name} telah selesai seluruh putarannya.`
        : `Putaran ${verified.round} untuk ${group.name} sudah dibuka.`,
    });
  }

  await broadcastGroupUpdated(groupId);

  return {
    group: result,
    completed: verified.completed,
    nextRound: verified.completed ? null : verified.round,
    signature: input.signature,
    explorerUrl: explorerTxUrl(input.signature),
  };
}

export async function requireOrganizer(userId: string, groupId: string) {
  const member = await prisma.arisanMember.findFirst({
    where: {
      groupId,
      userId,
      role: MemberRole.ORGANIZER,
      status: MemberStatus.ACTIVE,
    },
  });
  if (!member) throw forbidden("Hanya organizer yang dapat melakukan aksi ini");
  return member;
}

export async function requireActiveMember(userId: string, groupId: string) {
  const member = await prisma.arisanMember.findFirst({
    where: { groupId, userId, status: MemberStatus.ACTIVE },
  });
  if (!member) throw forbidden("Anda bukan anggota aktif grup ini");
  return member;
}

export type GroupDetail = Awaited<ReturnType<typeof getGroupById>>;

export function mapGroupToUi(group: GroupDetail) {
  const activeMembers = group.members.filter((m) => m.status === "ACTIVE");
  const currentRound = group.currentRound;
  const paidThisRound = group.contributions.filter(
    (c) =>
      c.roundNumber === currentRound && c.status === "CONFIRMED"
  ).length;

  const totalCollectedBase = group.contributions
    .filter((c) => c.status === "CONFIRMED")
    .reduce((s, c) => s + c.amount, 0n);
  const poolPerDrawBase =
    group.contributionAmount * BigInt(activeMembers.length);
  const contribution = amountFields(group.contributionAmount);
  const totalCollected = amountFields(totalCollectedBase);

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    category: group.category ?? "Komunitas",
    location: group.location ?? "",
    avatar: group.image ?? "AR",
    status: mapStatus(group.status),
    organizerId: group.organizerId,
    organizerName: group.organizer.name,
    organizerVerified: Boolean(group.organizer.walletAddress),
    memberCount: activeMembers.length,
    maxMembers: group.totalMembers,
    contributionAmount: contribution.amount,
    frequency: mapFrequency(group.frequency),
    totalPeriods: group.totalRounds,
    currentPeriod: group.currentRound,
    startDate: group.startDate.toISOString().slice(0, 10),
    nextDrawDate: (group.nextDrawDate ?? group.startDate)
      .toISOString()
      .slice(0, 10),
    totalCollected: totalCollected.amount,
    paidMembersThisPeriod: paidThisRound,
    drawMethod: "random" as const,
    isPublic: group.isPublic,
    rules: group.rules,
    onChainGroupAddress: group.onChainGroupAddress,
    tokenMint: group.tokenMint,
    display: {
      contributionAmount: contribution.display,
      contributionAmountApproxIdr: contribution.approxIdr,
      totalCollected: totalCollected.display,
      totalCollectedApproxIdr: totalCollected.approxIdr,
      poolPerDraw: formatUsdc(poolPerDrawBase),
      poolPerDrawApproxIdr: formatApproxIdr(poolPerDrawBase),
    },
    members: activeMembers.map((m) => {
      const paidCount = group.contributions.filter(
        (c) => c.memberId === m.id && c.status === "CONFIRMED"
      ).length;
      const thisRound = group.contributions.find(
        (c) => c.memberId === m.id && c.roundNumber === currentRound
      );
      return {
        id: m.id,
        userId: m.userId,
        name: m.user.name,
        avatar: m.user.avatar ?? m.user.name.slice(0, 2).toUpperCase(),
        role: m.role === "ORGANIZER" ? "organizer" : "member",
        paymentStatus: mapPaymentStatus(thisRound?.status),
        contributionsPaid: paidCount,
        totalDue: group.currentRound,
        eligible: !m.hasWon && thisRound?.status === "CONFIRMED",
        joinedAt: m.joinedAt.toISOString().slice(0, 10),
        hasWon: m.hasWon,
        wonPeriod: m.wonRound ?? undefined,
        walletAddress: m.walletAddress,
      };
    }),
    contributions: group.contributions.map((c) => {
      const amt = amountFields(c.amount);
      return {
        id: c.id,
        arisanId: group.id,
        memberId: c.memberId,
        memberName: c.member.user.name,
        period: c.roundNumber,
        amount: amt.amount,
        date: (c.paidAt ?? c.createdAt).toISOString().slice(0, 10),
        status: mapPaymentStatus(c.status),
        reference: c.transactionSignature ?? "",
        display: amt.display,
        approxIdr: amt.approxIdr,
      };
    }),
    drawHistory: group.draws.map((d) => {
      const winnerMember = group.members.find(
        (m) => m.walletAddress === d.winnerWalletAddress
      );
      const drawAmt = amountFields(poolPerDrawBase);
      return {
        id: d.id,
        arisanId: group.id,
        period: group.rounds.find((r) => r.id === d.roundId)?.roundNumber ?? 0,
        winnerId: winnerMember?.id ?? "",
        winnerName: winnerMember?.user.name ?? d.winnerWalletAddress ?? "—",
        winnerAvatar:
          winnerMember?.user.avatar ??
          (winnerMember?.user.name.slice(0, 2).toUpperCase() ?? "??"),
        amount: drawAmt.amount,
        date: d.createdAt.toISOString(),
        method: "random" as const,
        verified: d.status === "SETTLED",
        requestId: d.randomnessRequestId ?? "",
        txSignature: d.transactionSignature ?? "",
        isDemo: false as const,
        display: drawAmt.display,
        approxIdr: drawAmt.approxIdr,
      };
    }),
    activities: [],
  };
}

function mapStatus(status: GroupStatus) {
  switch (status) {
    case "COMPLETED":
      return "completed" as const;
    case "DRAFT":
      return "draft" as const;
    case "OPEN":
      return "pending" as const;
    case "CANCELLED":
      return "completed" as const;
    default:
      return "active" as const;
  }
}

function mapFrequency(f: Frequency) {
  switch (f) {
    case "MINGGUAN":
      return "mingguan" as const;
    case "DUA_MINGGUAN":
      return "dua-mingguan" as const;
    default:
      return "bulanan" as const;
  }
}

function mapPaymentStatus(status?: string) {
  switch (status) {
    case "CONFIRMED":
      return "paid" as const;
    case "FAILED":
      return "overdue" as const;
    default:
      return "pending" as const;
  }
}

export function mapExplore(group: ArisanGroup & { organizer: User; members: { status: string }[] }) {
  const count = group.members.filter((m) => m.status === "ACTIVE").length;
  const contribution = amountFields(group.contributionAmount);
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    category: group.category ?? "Komunitas",
    location: group.location ?? "",
    avatar: group.image ?? "AR",
    memberCount: count,
    maxMembers: group.totalMembers,
    contributionAmount: contribution.amount,
    frequency: mapFrequency(group.frequency),
    organizerName: group.organizer.name,
    organizerVerified: Boolean(group.organizer.walletAddress),
    spotsLeft: Math.max(0, group.totalMembers - count),
    display: {
      contributionAmount: contribution.display,
      contributionAmountApproxIdr: contribution.approxIdr,
    },
  };
}
